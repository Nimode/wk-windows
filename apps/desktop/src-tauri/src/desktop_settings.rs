//! Shell preferences in `%APPDATA%\WK\desktop-settings.json`. They live
//! outside the web app's localStorage so they never depend on the port.

use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum CloseAction {
    /// Not decided yet: the first close asks.
    #[default]
    Ask,
    /// Hide the window and keep running in the tray.
    Tray,
    /// Quit WK.
    Exit,
}

// Fields missing from an older settings file take the values of `default()`.
#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct DesktopSettings {
    pub close_action: CloseAction,
    /// Windows notifications for task due-date and overdue reminders.
    pub task_reminders: bool,
}

impl Default for DesktopSettings {
    fn default() -> Self {
        Self {
            close_action: CloseAction::default(),
            task_reminders: true,
        }
    }
}

fn settings_path(data_dir: &Path) -> PathBuf {
    data_dir.join("desktop-settings.json")
}

/// Missing or unreadable settings fall back to the defaults.
pub fn load(data_dir: &Path) -> DesktopSettings {
    std::fs::read_to_string(settings_path(data_dir))
        .ok()
        .and_then(|text| serde_json::from_str(&text).ok())
        .unwrap_or_default()
}

/// Writes a temporary file first so a crash never leaves half a file.
pub fn save(data_dir: &Path, settings: &DesktopSettings) -> std::io::Result<()> {
    let path = settings_path(data_dir);
    let temp = path.with_extension("json.tmp");
    let text = serde_json::to_string_pretty(settings)
        .map_err(|err| std::io::Error::new(std::io::ErrorKind::Other, err))?;
    std::fs::write(&temp, text)?;
    std::fs::rename(&temp, &path)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn parse(text: &str) -> DesktopSettings {
        serde_json::from_str(text).expect("settings")
    }

    #[test]
    fn older_files_turn_reminders_on() {
        let settings = parse(r#"{"closeAction":"tray"}"#);
        assert_eq!(settings.close_action, CloseAction::Tray);
        assert!(settings.task_reminders);
        assert!(parse("{}").task_reminders);
    }

    #[test]
    fn keeps_reminders_off_once_chosen() {
        let settings = parse(r#"{"closeAction":"exit","taskReminders":false}"#);
        assert!(!settings.task_reminders);
        let text = serde_json::to_string(&settings).expect("json");
        assert!(text.contains("\"taskReminders\":false"));
    }

    #[test]
    fn defaults_ask_on_close_and_notify() {
        let settings = DesktopSettings::default();
        assert_eq!(settings.close_action, CloseAction::Ask);
        assert!(settings.task_reminders);
    }
}