//! Task reminders for Windows notifications: the sidecar's answer
//! `{"items":[{"id":"…","title":"任务已逾期","body":"…"}],"total":1,"cursor":"…"}`
//! and what one poll shows. Pure, so it is tested without Tauri.

use serde::Deserialize;

/// At most this many reminders get a notification of their own per poll.
pub const MAX_TOASTS_PER_POLL: usize = 5;
/// Used when the sidecar sends a reminder without a title.
const FALLBACK_TITLE: &str = "WK 任务提醒";
const REMINDERS_PATH: &str = "/api/standalone/desktop/reminders";

#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
pub struct Reminder {
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub body: String,
}

#[derive(Debug, Deserialize)]
pub struct ReminderBatch {
    #[serde(default)]
    pub items: Vec<Reminder>,
    /// Every new reminder after the cursor, also those not in `items`.
    #[serde(default)]
    pub total: u64,
    /// Past every reminder counted in `total`.
    pub cursor: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Toast {
    pub title: String,
    pub body: String,
}

/// Parses the response body. Only the outermost `{...}` is read, so the
/// chunk-size lines of a chunked body around it do not matter.
pub fn parse_reminders(body: &str) -> Option<ReminderBatch> {
    let start = body.find('{')?;
    let end = body.rfind('}')?;
    if end < start {
        return None;
    }
    let batch: ReminderBatch = serde_json::from_str(&body[start..=end]).ok()?;
    if batch.cursor.is_empty() {
        return None;
    }
    Some(batch)
}

/// The request path: without a cursor the sidecar only says where the
/// reminders end now.
pub fn reminders_path(cursor: Option<&str>) -> String {
    match cursor {
        Some(cursor) => format!("{}?after={}", REMINDERS_PATH, encode_query_value(cursor)),
        None => REMINDERS_PATH.to_string(),
    }
}

fn encode_query_value(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    for byte in value.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' | b':' => {
                out.push(byte as char)
            }
            _ => out.push_str(&format!("%{:02X}", byte)),
        }
    }
    out
}

/// One poll's notifications: the first few reminders, then one summary for
/// the rest. Nothing while the tray switch is off.
pub fn plan_toasts(batch: &ReminderBatch, enabled: bool) -> Vec<Toast> {
    if !enabled {
        return Vec::new();
    }
    let mut toasts: Vec<Toast> = batch
        .items
        .iter()
        .take(MAX_TOASTS_PER_POLL)
        .map(|reminder| Toast {
            title: if reminder.title.trim().is_empty() {
                FALLBACK_TITLE.to_string()
            } else {
                reminder.title.clone()
            },
            body: reminder.body.clone(),
        })
        .collect();
    let all = batch.total.max(batch.items.len() as u64);
    let rest = all.saturating_sub(toasts.len() as u64);
    if rest > 0 {
        toasts.push(Toast {
            title: FALLBACK_TITLE.to_string(),
            body: format!("还有 {} 条任务提醒", rest),
        });
    }
    toasts
}

/// The cursor after a poll and what to show. The first successful poll only
/// learns where the reminders end, so starting WK never replays old ones.
pub fn advance(
    cursor: Option<&str>,
    batch: &ReminderBatch,
    enabled: bool,
) -> (String, Vec<Toast>) {
    let toasts = if cursor.is_some() {
        plan_toasts(batch, enabled)
    } else {
        Vec::new()
    };
    (batch.cursor.clone(), toasts)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn batch(count: usize, total: u64) -> ReminderBatch {
        ReminderBatch {
            items: (1..=count)
                .map(|n| Reminder {
                    title: "任务已逾期".into(),
                    body: format!("任务 {} 已超过截止日期", n),
                })
                .collect(),
            total,
            cursor: "2026-03-01T08:00:00.000000Z~n9".into(),
        }
    }

    #[test]
    fn parses_a_batch() {
        let body = r#"{"items":[{"id":"n1","createdAt":"2026-03-01T08:00:01.000Z","title":"任务即将到期","body":"写周报 将在 1 小时 后到期"}],"total":1,"cursor":"2026-03-01T08:00:01.000000Z~n1"}"#;
        let parsed = parse_reminders(body).expect("valid body");
        assert_eq!(
            parsed.items,
            vec![Reminder { title: "任务即将到期".into(), body: "写周报 将在 1 小时 后到期".into() }]
        );
        assert_eq!(parsed.total, 1);
        assert_eq!(parsed.cursor, "2026-03-01T08:00:01.000000Z~n1");
    }

    #[test]
    fn reads_a_chunked_body() {
        let body = "40\r\n{\"items\":[],\"total\":0,\"cursor\":\"2026-03-01T08:00:00Z~\"}\r\n0\r\n\r\n";
        let parsed = parse_reminders(body).expect("chunked body");
        assert!(parsed.items.is_empty());
        assert_eq!(parsed.cursor, "2026-03-01T08:00:00Z~");
    }

    #[test]
    fn rejects_bodies_without_a_cursor() {
        assert!(parse_reminders("").is_none());
        assert!(parse_reminders("{\"message\":\"Forbidden\"}").is_none());
        assert!(parse_reminders("{\"items\":[],\"cursor\":\"\"}").is_none());
        assert!(parse_reminders("} not json {").is_none());
    }

    #[test]
    fn builds_the_request_path() {
        assert_eq!(reminders_path(None), "/api/standalone/desktop/reminders");
        assert_eq!(
            reminders_path(Some("2026-03-01T08:00:00.123456Z~a_b-1")),
            "/api/standalone/desktop/reminders?after=2026-03-01T08:00:00.123456Z~a_b-1"
        );
        assert_eq!(
            reminders_path(Some("a b&c")),
            "/api/standalone/desktop/reminders?after=a%20b%26c"
        );
    }

    #[test]
    fn shows_each_reminder_up_to_the_limit() {
        let toasts = plan_toasts(&batch(3, 3), true);
        assert_eq!(toasts.len(), 3);
        assert_eq!(
            toasts[0],
            Toast { title: "任务已逾期".into(), body: "任务 1 已超过截止日期".into() }
        );
    }

    #[test]
    fn sums_up_the_rest_in_one_notification() {
        let toasts = plan_toasts(&batch(20, 23), true);
        assert_eq!(toasts.len(), MAX_TOASTS_PER_POLL + 1);
        assert_eq!(
            toasts.last(),
            Some(&Toast { title: "WK 任务提醒".into(), body: "还有 18 条任务提醒".into() })
        );
    }

    #[test]
    fn no_summary_for_exactly_the_limit() {
        assert_eq!(plan_toasts(&batch(5, 5), true).len(), 5);
    }

    #[test]
    fn falls_back_to_a_title() {
        let mut one = batch(1, 1);
        one.items[0].title = "  ".into();
        assert_eq!(plan_toasts(&one, true)[0].title, "WK 任务提醒");
    }

    #[test]
    fn shows_nothing_when_switched_off() {
        assert!(plan_toasts(&batch(3, 3), false).is_empty());
    }

    #[test]
    fn first_poll_only_learns_the_cursor() {
        let (cursor, toasts) = advance(None, &batch(3, 3), true);
        assert_eq!(cursor, "2026-03-01T08:00:00.000000Z~n9");
        assert!(toasts.is_empty());
    }

    #[test]
    fn later_polls_show_and_advance() {
        let (cursor, toasts) = advance(Some("old"), &batch(2, 2), true);
        assert_eq!(cursor, "2026-03-01T08:00:00.000000Z~n9");
        assert_eq!(toasts.len(), 2);
    }

    #[test]
    fn switched_off_still_advances() {
        let (cursor, toasts) = advance(Some("old"), &batch(2, 2), false);
        assert_eq!(cursor, "2026-03-01T08:00:00.000000Z~n9");
        assert!(toasts.is_empty());
    }
}
