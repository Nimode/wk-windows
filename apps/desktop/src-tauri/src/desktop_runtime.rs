//! State the tray, the close prompt and the sidecar launcher share.

use std::collections::hash_map::RandomState;
use std::hash::{BuildHasher, Hasher};
use std::path::PathBuf;
use std::sync::atomic::AtomicBool;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};

use tauri::menu::CheckMenuItem;
use tauri::Wry;

use crate::auto_type_requests::PendingTargets;
use crate::desktop_settings::{self, CloseAction, DesktopSettings};

pub struct TrayCheckItems {
    pub autostart: CheckMenuItem<Wry>,
    pub close_to_tray: CheckMenuItem<Wry>,
    pub task_reminders: CheckMenuItem<Wry>,
}

pub struct DesktopRuntime {
    pub data_dir: PathBuf,
    /// Per-launch secret for the sidecar's internal tray routes.
    pub token: String,
    pub port: Mutex<Option<u16>>,
    pub settings: Mutex<DesktopSettings>,
    pub close_prompt_open: AtomicBool,
    pub tray_items: Mutex<Option<TrayCheckItems>>,
    /// Windows the auto-type hotkey was pressed in, by request id.
    pub auto_type_targets: Mutex<PendingTargets>,
}

impl DesktopRuntime {
    pub fn new(data_dir: PathBuf) -> Self {
        let settings = desktop_settings::load(&data_dir);
        Self {
            data_dir,
            token: random_token(),
            port: Mutex::new(None),
            settings: Mutex::new(settings),
            close_prompt_open: AtomicBool::new(false),
            tray_items: Mutex::new(None),
            auto_type_targets: Mutex::new(PendingTargets::default()),
        }
    }

    pub fn port(&self) -> Option<u16> {
        self.port.lock().ok().and_then(|port| *port)
    }

    pub fn close_action(&self) -> CloseAction {
        self.settings
            .lock()
            .map(|settings| settings.close_action)
            .unwrap_or_default()
    }

    /// Saves the choice and keeps the tray's check mark in step with it.
    pub fn set_close_action(&self, action: CloseAction) {
        if let Ok(mut settings) = self.settings.lock() {
            settings.close_action = action;
            let _ = desktop_settings::save(&self.data_dir, &settings);
        }
        // set_checked blocks on the main thread; release the lock first so a
        // call from the dialog thread cannot deadlock with a tray menu click.
        let item = self
            .tray_items
            .lock()
            .ok()
            .and_then(|items| items.as_ref().map(|items| items.close_to_tray.clone()));
        if let Some(item) = item {
            let _ = item.set_checked(action != CloseAction::Exit);
        }
    }

    pub fn task_reminders_enabled(&self) -> bool {
        self.settings
            .lock()
            .map(|settings| settings.task_reminders)
            .unwrap_or(true)
    }

    /// Saves the tray switch for Windows task reminder notifications.
    pub fn set_task_reminders(&self, enabled: bool) {
        if let Ok(mut settings) = self.settings.lock() {
            settings.task_reminders = enabled;
            let _ = desktop_settings::save(&self.data_dir, &settings);
        }
    }
}

/// 256 bits from the OS-seeded hasher keys. Only another local process could
/// use the token, and it already reaches the sidecar's port anyway.
pub fn random_token() -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|elapsed| elapsed.as_nanos())
        .unwrap_or_default();
    (0..4u8)
        .map(|round| {
            let mut hasher = RandomState::new().build_hasher();
            hasher.write_u128(nanos);
            hasher.write_u32(std::process::id());
            hasher.write_u8(round);
            format!("{:016x}", hasher.finish())
        })
        .collect()
}
