//! WK keeps running in the tray, so Windows shutdown or sign-out often ends
//! it. On WM_ENDSESSION stop the sidecar the clean way (PGlite checkpoint and
//! close) before Windows terminates the process.

use std::sync::OnceLock;

use tauri::{AppHandle, WebviewWindow};
use windows_sys::Win32::Foundation::{HWND, LPARAM, LRESULT, WPARAM};
use windows_sys::Win32::UI::Shell::{DefSubclassProc, SetWindowSubclass};

const WM_ENDSESSION: u32 = 0x0016;
const SUBCLASS_ID: usize = 0x574b; // "WK"

static APP: OnceLock<AppHandle> = OnceLock::new();

unsafe extern "system" fn session_end_proc(
    hwnd: HWND,
    message: u32,
    wparam: WPARAM,
    lparam: LPARAM,
    _subclass_id: usize,
    _ref_data: usize,
) -> LRESULT {
    // wparam is non-zero when the session really ends.
    if message == WM_ENDSESSION && wparam != 0 {
        if let Some(app) = APP.get() {
            crate::stop_sidecar(app);
        }
    }
    DefSubclassProc(hwnd, message, wparam, lparam)
}

/// Hidden top-level windows still receive WM_ENDSESSION, so this also works
/// while WK sits in the tray. Must run on the thread that owns the window.
pub fn install(app: &AppHandle, window: &WebviewWindow) {
    let _ = APP.set(app.clone());
    if let Ok(hwnd) = window.hwnd() {
        unsafe {
            SetWindowSubclass(hwnd.0 as HWND, Some(session_end_proc), SUBCLASS_ID, 0);
        }
    }
}
