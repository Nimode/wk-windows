//! Win32 calls for auto-type: read the foreground window, bring a window to
//! the front, and inject keystrokes with SendInput.

use std::time::Duration;

use windows_sys::Win32::Foundation::HWND;
use windows_sys::Win32::System::Threading::{AttachThreadInput, GetCurrentThreadId};
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
    SendInput, INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, KEYEVENTF_UNICODE,
};
use windows_sys::Win32::UI::WindowsAndMessaging::{
    GetForegroundWindow, GetWindowTextW, GetWindowThreadProcessId, IsIconic, IsWindow,
    SetForegroundWindow, ShowWindow, SW_RESTORE,
};

use crate::input_plan::{Key, KeyStroke};
use crate::window_title::clean_title;

pub struct ForegroundWindow {
    pub hwnd: isize,
    pub process_id: u32,
    pub title: String,
}

pub fn foreground_window() -> Option<ForegroundWindow> {
    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.is_null() {
            return None;
        }
        let mut process_id = 0u32;
        GetWindowThreadProcessId(hwnd, &mut process_id);
        // For another process's window this reads the stored caption without
        // sending it a message, so a hung window cannot block the hotkey.
        let mut buffer = [0u16; 512];
        let len = GetWindowTextW(hwnd, buffer.as_mut_ptr(), buffer.len() as i32);
        let len = usize::try_from(len).unwrap_or(0).min(buffer.len());
        Some(ForegroundWindow {
            hwnd: hwnd as isize,
            process_id,
            title: clean_title(&buffer[..len]),
        })
    }
}

pub fn is_window(hwnd: isize) -> bool {
    unsafe { IsWindow(hwnd as HWND) != 0 }
}

pub fn is_foreground(hwnd: isize) -> bool {
    unsafe { GetForegroundWindow() == hwnd as HWND }
}

/// Windows only lets the foreground process hand the foreground on. WK is in
/// front (the user just confirmed in it), so a plain SetForegroundWindow
/// usually works; otherwise attach to the current foreground thread's input
/// and try once more. The caller must still verify the result.
pub fn bring_to_foreground(hwnd: isize) {
    let target = hwnd as HWND;
    unsafe {
        if IsIconic(target) != 0 {
            ShowWindow(target, SW_RESTORE);
        }
        if SetForegroundWindow(target) != 0 && GetForegroundWindow() == target {
            return;
        }
        let current = GetForegroundWindow();
        let foreground_thread = GetWindowThreadProcessId(current, std::ptr::null_mut());
        let this_thread = GetCurrentThreadId();
        if foreground_thread != 0
            && foreground_thread != this_thread
            && AttachThreadInput(this_thread, foreground_thread, 1) != 0
        {
            SetForegroundWindow(target);
            AttachThreadInput(this_thread, foreground_thread, 0);
        }
    }
}

fn to_input(stroke: &KeyStroke) -> INPUT {
    let (virtual_key, scan, mut flags) = match stroke.key {
        Key::Unicode(unit) => (0u16, unit, KEYEVENTF_UNICODE),
        Key::Virtual(vk) => (vk, 0u16, 0u32),
    };
    if stroke.up {
        flags |= KEYEVENTF_KEYUP;
    }
    INPUT {
        r#type: INPUT_KEYBOARD,
        Anonymous: INPUT_0 {
            ki: KEYBDINPUT {
                wVk: virtual_key,
                wScan: scan,
                dwFlags: flags,
                time: 0,
                dwExtraInfo: 0,
            },
        },
    }
}

/// Sends the strokes in one SendInput call and zeroes the buffer afterwards.
pub fn send_strokes(strokes: &[KeyStroke]) -> Result<(), String> {
    if strokes.is_empty() {
        return Ok(());
    }
    let mut inputs: Vec<INPUT> = strokes.iter().map(to_input).collect();
    let sent = unsafe {
        SendInput(
            inputs.len() as u32,
            inputs.as_ptr(),
            std::mem::size_of::<INPUT>() as i32,
        )
    };
    let expected = inputs.len() as u32;
    for input in inputs.iter_mut() {
        *input = to_input(&KeyStroke {
            key: Key::Unicode(0),
            up: false,
        });
    }
    if sent != expected {
        return Err(
            "目标窗口拒绝了键盘输入（它可能以管理员身份运行）。".to_string(),
        );
    }
    Ok(())
}

pub fn pause(ms: u64) {
    std::thread::sleep(Duration::from_millis(ms));
}