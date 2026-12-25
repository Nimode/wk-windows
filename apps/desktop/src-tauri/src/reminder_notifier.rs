//! Windows notifications for task due-date and overdue reminders. A thread
//! asks the sidecar for new reminders once a minute. The cursor lives only in
//! memory: each launch starts from the reminders that exist then, so old ones
//! are never shown again. Clicking a notification does nothing in particular.

use std::time::Duration;

use tauri::{AppHandle, Manager};
use tauri_plugin_notification::NotificationExt;

use crate::desktop_runtime::DesktopRuntime;
use crate::local_api;
use crate::reminders::{self, Toast};

const POLL_INTERVAL: Duration = Duration::from_secs(60);

fn show(app: &AppHandle, toast: &Toast) {
    let _ = app
        .notification()
        .builder()
        .title(toast.title.as_str())
        .body(toast.body.as_str())
        .show();
}

/// Starts polling once the sidecar is up. With the tray switch off the
/// cursor still advances, so turning it on later does not replay a backlog.
pub fn start_reminder_notifications(app: AppHandle) {
    std::thread::spawn(move || {
        let mut cursor: Option<String> = None;
        loop {
            let runtime = app.state::<DesktopRuntime>();
            if let Some(port) = runtime.port() {
                if let Some(batch) =
                    local_api::task_reminders(port, &runtime.token, cursor.as_deref())
                {
                    let enabled = runtime.task_reminders_enabled();
                    let (next, toasts) = reminders::advance(cursor.as_deref(), &batch, enabled);
                    for toast in &toasts {
                        show(&app, toast);
                    }
                    cursor = Some(next);
                }
            }
            std::thread::sleep(POLL_INTERVAL);
        }
    });
}
