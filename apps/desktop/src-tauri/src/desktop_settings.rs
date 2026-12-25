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

#[derive(Clone, Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct DesktopSettings {
    pub close_action: CloseAction,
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
