//! Opens an entry's address in the system default browser. A plain
//! `window.open` would open it inside WK's WebView instead.

use crate::external_url::checked_external_url;

#[tauri::command]
pub fn open_external_url(url: String) -> Result<(), String> {
    let url = checked_external_url(&url).ok_or_else(|| "只能打开 http 或 https 网址。".to_string())?;
    shell_open(url)
}

#[cfg(windows)]
fn shell_open(url: &str) -> Result<(), String> {
    use windows_sys::Win32::UI::Shell::ShellExecuteW;
    use windows_sys::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

    let operation: Vec<u16> = "open\0".encode_utf16().collect();
    let file: Vec<u16> = url.encode_utf16().chain(std::iter::once(0)).collect();
    let result = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            operation.as_ptr(),
            file.as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            SW_SHOWNORMAL,
        )
    };
    // ShellExecuteW reports success with a value greater than 32.
    if result as isize > 32 {
        Ok(())
    } else {
        Err("无法打开默认浏览器。".to_string())
    }
}

#[cfg(not(windows))]
fn shell_open(_url: &str) -> Result<(), String> {
    Err("仅支持 Windows。".to_string())
}