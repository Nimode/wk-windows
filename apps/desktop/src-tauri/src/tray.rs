//! Tray icon: left click opens WK, right click shows the menu, and the
//! tooltip carries the unread mail count of each mailbox.

use std::process::Command;
use std::time::Duration;

use tauri::menu::{CheckMenuItem, IsMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, Wry};
use tauri_plugin_autostart::ManagerExt;

use crate::desktop_runtime::{DesktopRuntime, TrayCheckItems};
use crate::desktop_settings::CloseAction;
use crate::local_api;
use crate::mail_tooltip;

const TRAY_ID: &str = "main";
const TOOLTIP_REFRESH: Duration = Duration::from_secs(60);
// A tray-triggered sync usually finishes well within this.
const AFTER_SYNC_REFRESH: Duration = Duration::from_secs(20);

pub fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let runtime = app.state::<DesktopRuntime>();
    let autostart_on = app.autolaunch().is_enabled().unwrap_or(false);
    let close_to_tray_on = runtime.close_action() != CloseAction::Exit;
    let task_reminders_on = runtime.task_reminders_enabled();

    let open = MenuItem::with_id(app, "open", "打开 WK 主界面", true, None::<&str>)?;
    let sync_mail = MenuItem::with_id(app, "sync-mail", "立即收取邮件", true, None::<&str>)?;
    let open_data = MenuItem::with_id(app, "open-data", "打开数据文件夹", true, None::<&str>)?;
    let autostart = CheckMenuItem::with_id(
        app,
        "autostart",
        "开机自动启动",
        true,
        autostart_on,
        None::<&str>,
    )?;
    let close_to_tray = CheckMenuItem::with_id(
        app,
        "close-to-tray",
        "关闭窗口时最小化到托盘",
        true,
        close_to_tray_on,
        None::<&str>,
    )?;
    let task_reminders = CheckMenuItem::with_id(
        app,
        "task-reminders",
        "任务提醒通知",
        true,
        task_reminders_on,
        None::<&str>,
    )?;
    let quit = MenuItem::with_id(app, "quit", "退出 WK", true, None::<&str>)?;
    let separator_a = PredefinedMenuItem::separator(app)?;
    let separator_b = PredefinedMenuItem::separator(app)?;
    let separator_c = PredefinedMenuItem::separator(app)?;

    let items: [&dyn IsMenuItem<Wry>; 10] = [
        &open,
        &separator_a,
        &sync_mail,
        &open_data,
        &separator_b,
        &autostart,
        &close_to_tray,
        &task_reminders,
        &separator_c,
        &quit,
    ];
    let menu = Menu::with_items(app, &items)?;

    if let Ok(mut slot) = runtime.tray_items.lock() {
        *slot = Some(TrayCheckItems {
            autostart: autostart.clone(),
            close_to_tray: close_to_tray.clone(),
            task_reminders: task_reminders.clone(),
        });
    }

    let mut builder = TrayIconBuilder::with_id(TRAY_ID)
        .menu(&menu)
        .tooltip("WK")
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| handle_menu_event(app, event.id.as_ref()))
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                crate::show_main_window(tray.app_handle());
            }
        });

    if let Some(icon) = app.default_window_icon().cloned() {
        builder = builder.icon(icon);
    }

    let _ = builder.build(app)?;
    Ok(())
}

fn handle_menu_event(app: &AppHandle, id: &str) {
    match id {
        "open" => crate::show_main_window(app),
        "sync-mail" => sync_mail_now(app),
        "open-data" => open_data_folder(app),
        "autostart" => toggle_autostart(app),
        "close-to-tray" => toggle_close_to_tray(app),
        "task-reminders" => toggle_task_reminders(app),
        "quit" => app.exit(0),
        _ => {}
    }
}

fn sync_mail_now(app: &AppHandle) {
    let runtime = app.state::<DesktopRuntime>();
    let Some(port) = runtime.port() else { return };
    let token = runtime.token.clone();
    let app = app.clone();
    std::thread::spawn(move || {
        if local_api::start_mail_sync(port, &token) {
            std::thread::sleep(AFTER_SYNC_REFRESH);
            refresh_tooltip(&app);
        }
    });
}

fn open_data_folder(app: &AppHandle) {
    let data_dir = app.state::<DesktopRuntime>().data_dir.clone();
    let _ = Command::new("explorer.exe").arg(data_dir).spawn();
}

fn toggle_autostart(app: &AppHandle) {
    let runtime = app.state::<DesktopRuntime>();
    let Ok(items) = runtime.tray_items.lock() else { return };
    let Some(items) = items.as_ref() else { return };

    // The menu has already flipped the check mark; make the system match it.
    let wanted = items.autostart.is_checked().unwrap_or(false);
    let launcher = app.autolaunch();
    let result = if wanted {
        launcher.enable()
    } else {
        launcher.disable()
    };
    let actual = launcher.is_enabled().unwrap_or(result.is_ok() && wanted);
    let _ = items.autostart.set_checked(actual);
}

fn toggle_close_to_tray(app: &AppHandle) {
    let runtime = app.state::<DesktopRuntime>();
    let checked = runtime
        .tray_items
        .lock()
        .ok()
        .and_then(|items| items.as_ref().map(|items| items.close_to_tray.is_checked()))
        .and_then(Result::ok)
        .unwrap_or(true);
    runtime.set_close_action(if checked {
        CloseAction::Tray
    } else {
        CloseAction::Exit
    });
}

fn toggle_task_reminders(app: &AppHandle) {
    let runtime = app.state::<DesktopRuntime>();
    // The menu has already flipped the check mark; save what it shows now.
    let checked = runtime
        .tray_items
        .lock()
        .ok()
        .and_then(|items| items.as_ref().map(|items| items.task_reminders.is_checked()))
        .and_then(Result::ok)
        .unwrap_or(true);
    runtime.set_task_reminders(checked);
}

fn refresh_tooltip(app: &AppHandle) {
    let runtime = app.state::<DesktopRuntime>();
    let Some(port) = runtime.port() else { return };
    let Some(unread) = local_api::unread_mail(port, &runtime.token) else {
        return;
    };
    let text = mail_tooltip::format_mail_tooltip(&unread.accounts);
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let _ = tray.set_tooltip(Some(text));
    }
}

/// Keeps the tooltip's unread counts current once the sidecar is up.
pub fn start_tooltip_updates(app: AppHandle) {
    std::thread::spawn(move || loop {
        refresh_tooltip(&app);
        std::thread::sleep(TOOLTIP_REFRESH);
    });
}
