//! Minimal HTTP/1.1 client for the sidecar on 127.0.0.1. Requests are tiny
//! and local, so a raw socket avoids pulling in an HTTP crate.

use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};
use std::time::Duration;

use crate::mail_unread::{parse_mail_unread, MailUnread};
use crate::reminders::{parse_reminders, reminders_path, ReminderBatch};

const MAX_RESPONSE: usize = 64 * 1024;
const TOKEN_HEADER: &str = "X-WK-Desktop-Token";

struct LocalResponse {
    status: u16,
    body: String,
}

fn send(
    port: u16,
    method: &str,
    path: &str,
    token: Option<&str>,
    timeout: Duration,
) -> Option<LocalResponse> {
    let addr: SocketAddr = format!("127.0.0.1:{}", port).parse().ok()?;
    let mut stream = TcpStream::connect_timeout(&addr, Duration::from_millis(250)).ok()?;
    let _ = stream.set_read_timeout(Some(timeout));
    let _ = stream.set_write_timeout(Some(timeout));

    let mut request = format!(
        "{} {} HTTP/1.1\r\nHost: 127.0.0.1:{}\r\nConnection: close\r\nContent-Length: 0\r\n",
        method, path, port
    );
    if let Some(token) = token {
        request.push_str(&format!("{}: {}\r\n", TOKEN_HEADER, token));
    }
    request.push_str("\r\n");
    stream.write_all(request.as_bytes()).ok()?;

    // Headers and body may arrive in separate reads.
    let mut raw = Vec::new();
    let mut buf = [0u8; 4096];
    while raw.len() < MAX_RESPONSE {
        match stream.read(&mut buf) {
            Ok(0) => break,
            Ok(n) => raw.extend_from_slice(&buf[..n]),
            Err(_) => break,
        }
    }

    let text = String::from_utf8_lossy(&raw);
    let status = text
        .strip_prefix("HTTP/1.1 ")
        .or_else(|| text.strip_prefix("HTTP/1.0 "))?
        .get(..3)?
        .parse()
        .ok()?;
    let body = text
        .split_once("\r\n\r\n")
        .map(|(_, body)| body.to_string())
        .unwrap_or_default();
    Some(LocalResponse { status, body })
}

/// True when a WK sidecar answers on `port` (not just any HTTP server).
pub fn is_wk_sidecar(port: u16) -> bool {
    send(port, "GET", "/api/standalone/info", None, Duration::from_millis(400))
        .map(|response| response.status == 200 && response.body.contains("\"standalone\":true"))
        .unwrap_or(false)
}

/// Unread local mail per mailbox, or None when the sidecar is not answering.
pub fn unread_mail(port: u16, token: &str) -> Option<MailUnread> {
    let response = send(
        port,
        "GET",
        "/api/standalone/desktop/mail-unread",
        Some(token),
        Duration::from_secs(3),
    )?;
    if response.status != 200 {
        return None;
    }
    parse_mail_unread(&response.body)
}

/// Starts a sync of every enabled mail account; it runs in the background.
pub fn start_mail_sync(port: u16, token: &str) -> bool {
    send(
        port,
        "POST",
        "/api/standalone/desktop/mail-sync",
        Some(token),
        Duration::from_secs(3),
    )
    .map(|response| response.status == 202)
    .unwrap_or(false)
}

/// Task reminders after cursor, or where they end now without one. None
/// when the sidecar is not answering.
pub fn task_reminders(port: u16, token: &str, cursor: Option<&str>) -> Option<ReminderBatch> {
    let response = send(
        port,
        "GET",
        &reminders_path(cursor),
        Some(token),
        Duration::from_secs(5),
    )?;
    if response.status != 200 {
        return None;
    }
    parse_reminders(&response.body)
}
