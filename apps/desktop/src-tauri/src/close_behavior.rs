//! What closing the main window does: hide to the tray, quit, or (the first
//! time) ask. Covers the title bar's close button and Alt+F4 alike.

use std::sync::atomic::Ordering;

use tauri::{CloseRequestApi, Manager, Window};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind, MessageDialogResult};

use crate::desktop_runtime::DesktopRuntime;
use crate::desktop_settings::CloseAction;

const TRAY_LABEL: &str = "最小化到托盘";
const EXIT_LABEL: &str = "退出程序";
const CANCEL_LABEL: &str = "取消";

pub fn on_close_requested(window: &Window, api: &CloseRequestApi) {
    api.prevent_close();
    let app = window.app_handle();
    let runtime = app.state::<DesktopRuntime>();

    match runtime.close_action() {
        CloseAction::Tray => {
            let _ = window.hide();
        }
        CloseAction::Exit => app.exit(0),
        CloseAction::Ask => ask_once(window, &runtime),
    }
}

fn ask_once(window: &Window, runtime: &DesktopRuntime) {
    // A second close while the prompt is open must not stack prompts.
    if runtime.close_prompt_open.swap(true, Ordering::SeqCst) {
        return;
    }

    let window = window.clone();
    let app = window.app_handle().clone();
    app.dialog()
        .message(
            "WK 可以最小化到系统托盘继续运行，任务提醒和邮件收取不会中断。\n\n你的选择会被记住，之后可以在托盘图标的右键菜单中修改。",
        )
        .title("关闭 WK")
        .kind(MessageDialogKind::Info)
        .buttons(MessageDialogButtons::YesNoCancelCustom(
            TRAY_LABEL.to_string(),
            EXIT_LABEL.to_string(),
            CANCEL_LABEL.to_string(),
        ))
        .parent(&window)
        .show_with_result(move |result| {
            let runtime = app.state::<DesktopRuntime>();
            runtime.close_prompt_open.store(false, Ordering::SeqCst);

            // Depending on the platform a custom button reports its label or
            // the Yes/No it stands in for; closing the prompt is Cancel.
            let choice = match result {
                MessageDialogResult::Custom(label) if label == TRAY_LABEL => Some(CloseAction::Tray),
                MessageDialogResult::Custom(label) if label == EXIT_LABEL => Some(CloseAction::Exit),
                MessageDialogResult::Yes => Some(CloseAction::Tray),
                MessageDialogResult::No => Some(CloseAction::Exit),
                _ => None,
            };

            match choice {
                Some(CloseAction::Tray) => {
                    runtime.set_close_action(CloseAction::Tray);
                    let _ = window.hide();
                }
                Some(CloseAction::Exit) => {
                    runtime.set_close_action(CloseAction::Exit);
                    app.exit(0);
                }
                _ => {}
            }
        });
}
