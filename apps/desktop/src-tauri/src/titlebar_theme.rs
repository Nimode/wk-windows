use tauri::plugin::{Builder, TauriPlugin};
use tauri::Runtime;

/// Injects the script that syncs the native title bar with the WK web theme.
/// The IPC call it makes is allowed by `capabilities/local-web.json`.
pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("wk-titlebar-theme")
        .js_init_script(include_str!("titlebar_theme.js").to_string())
        .build()
}
