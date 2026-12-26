//! Auto-type: Ctrl+Alt+K in another window records that window and shows
//! WK's picker; after the user confirms an entry, `auto_type` brings the
//! window back and types username, Tab, password (and Enter if asked).
//! Nothing is typed unless the recorded window is verified to be in front.

use std::time::Instant;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

use crate::desktop_runtime::{random_token, DesktopRuntime};
use crate::input_plan::{plan_key, plan_text, wipe, VK_RETURN, VK_TAB};

pub const AUTO_TYPE_EVENT: &str = "wk://auto-type-request";
const FOCUS_SETTLE_MS: u64 = 150;
const BETWEEN_FIELDS_MS: u64 = 40;

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct AutoTypeRequest {
    request_id: String,
    title: String,
}

/// Registers Ctrl+Alt+K. If another program already holds it, WK keeps
/// running without the hotkey; the vault settings say so.
pub fn register_hotkey(app: &AppHandle) {
    let shortcut = Shortcut::new(Some(Modifiers::CONTROL | Modifiers::ALT), Code::KeyK);
    let result = app
        .global_shortcut()
        .on_shortcut(shortcut, |app, _shortcut, event| {
            if event.state == ShortcutState::Pressed {
                on_hotkey(app);
            }
        });
    if let Err(err) = result {
        eprintln!("WK: 无法注册自动输入快捷键 Ctrl+Alt+K：{err}");
    }
}

#[cfg(windows)]
fn on_hotkey(app: &AppHandle) {
    let Some(target) = crate::win_input::foreground_window() else {
        return;
    };
    // Pressed inside WK itself: there is nothing to type into.
    if target.process_id == std::process::id() {
        return;
    }
    let request_id = random_token();
    {
        let runtime = app.state::<DesktopRuntime>();
        let Ok(mut pending) = runtime.auto_type_targets.lock() else {
            return;
        };
        pending.insert(request_id.clone(), target.hwnd, Instant::now());
    }
    crate::show_main_window(app);
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.emit(
            AUTO_TYPE_EVENT,
            AutoTypeRequest {
                request_id,
                title: target.title,
            },
        );
    }
}

#[cfg(not(windows))]
fn on_hotkey(_app: &AppHandle) {}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AutoTypePayload {
    request_id: String,
    username: String,
    password: String,
    submit: bool,
}

fn wipe_string(value: &mut String) {
    // SAFETY: zero bytes are valid UTF-8, and the string is cleared right after.
    unsafe { value.as_bytes_mut().fill(0) };
    value.clear();
}

impl Drop for AutoTypePayload {
    fn drop(&mut self) {
        wipe_string(&mut self.username);
        wipe_string(&mut self.password);
    }
}

#[tauri::command]
pub async fn auto_type(app: AppHandle, payload: AutoTypePayload) -> Result<(), String> {
    let target = {
        let runtime = app.state::<DesktopRuntime>();
        let mut pending = runtime
            .auto_type_targets
            .lock()
            .map_err(|_| "自动输入暂时不可用。".to_string())?;
        pending.take(&payload.request_id, Instant::now())
    };
    let Some(hwnd) = target else {
        return Err("自动输入请求已过期，请回到目标窗口重新按 Ctrl+Alt+K。".to_string());
    };
    tauri::async_runtime::spawn_blocking(move || type_into(hwnd, &payload))
        .await
        .unwrap_or_else(|_| Err("自动输入意外中断。".to_string()))
}

#[tauri::command]
pub fn cancel_auto_type(app: AppHandle, request_id: String) {
    let runtime = app.state::<DesktopRuntime>();
    if let Ok(mut pending) = runtime.auto_type_targets.lock() {
        pending.cancel(&request_id);
    };
}

#[cfg(windows)]
fn type_into(hwnd: isize, payload: &AutoTypePayload) -> Result<(), String> {
    use crate::win_input::{bring_to_foreground, is_foreground, is_window, pause, send_strokes};

    if !is_window(hwnd) {
        return Err("目标窗口已关闭。".to_string());
    }
    bring_to_foreground(hwnd);
    pause(FOCUS_SETTLE_MS);

    // Checked before every field: if anything else came to the front, stop
    // rather than type a secret into the wrong window.
    let ensure_target = || {
        if is_foreground(hwnd) {
            Ok(())
        } else {
            Err("无法切换到目标窗口，已取消输入。请先点击目标窗口再按 Ctrl+Alt+K。".to_string())
        }
    };
    let send = |mut strokes: Vec<crate::input_plan::KeyStroke>| {
        let result = ensure_target().and_then(|()| send_strokes(&strokes));
        wipe(&mut strokes);
        pause(BETWEEN_FIELDS_MS);
        result
    };

    if !payload.username.is_empty() {
        send(plan_text(&payload.username))?;
        send(plan_key(VK_TAB))?;
    }
    send(plan_text(&payload.password))?;
    if payload.submit {
        send(plan_key(VK_RETURN))?;
    }
    Ok(())
}

#[cfg(not(windows))]
fn type_into(_hwnd: isize, _payload: &AutoTypePayload) -> Result<(), String> {
    Err("自动输入仅支持 Windows。".to_string())
}