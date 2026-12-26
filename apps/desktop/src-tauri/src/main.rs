#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod auto_type;
mod auto_type_requests;
mod close_behavior;
mod desktop_runtime;
mod desktop_settings;
mod external_url;
mod input_plan;
mod local_api;
mod mail_tooltip;
mod mail_unread;
mod open_url;
mod reminder_notifier;
mod reminders;
#[cfg(windows)]
mod session_end;
mod tray;
#[cfg(windows)]
mod win_input;
mod window_title;

use std::net::TcpListener;
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use tauri::{AppHandle, Manager, RunEvent, WindowEvent};
use tauri_plugin_autostart::MacosLauncher;

use desktop_runtime::DesktopRuntime;
use local_api::is_wk_sidecar;

/// Passed by the autostart entry: start in the tray without a window.
const BACKGROUND_ARG: &str = "--background";

#[cfg(windows)]
use std::os::windows::io::AsRawHandle;
#[cfg(windows)]
use std::os::windows::process::CommandExt;

#[cfg(windows)]
const CREATE_NO_WINDOW: u32 = 0x08000000;

struct SidecarState {
    stdin: Option<ChildStdin>,
    child: Option<Child>,
    #[cfg(windows)]
    job_handle: isize,
}

impl SidecarState {
    fn graceful_stop(&mut self) {
        // Drop piped stdin first so wk-sidecar receives EOF, runs PGlite CHECKPOINT + close(), and exits cleanly.
        self.stdin.take();

        if let Some(mut child) = self.child.take() {
            let deadline = Instant::now() + Duration::from_millis(2600);
            loop {
                match child.try_wait() {
                    Ok(Some(_)) => break,
                    Ok(None) => {
                        if Instant::now() >= deadline {
                            let _ = child.kill();
                            let _ = child.wait();
                            break;
                        }
                        std::thread::sleep(Duration::from_millis(50));
                    }
                    Err(_) => {
                        let _ = child.kill();
                        break;
                    }
                }
            }
        }

        #[cfg(windows)]
        if self.job_handle != 0 {
            unsafe {
                windows_sys::Win32::Foundation::CloseHandle(self.job_handle as _);
            }
            self.job_handle = 0;
        }
    }
}

#[cfg(windows)]
fn bind_child_to_windows_job_object(child: &Child) -> isize {
    use windows_sys::Win32::System::JobObjects::{
        AssignProcessToJobObject, CreateJobObjectW, JobObjectExtendedLimitInformation,
        SetInformationJobObject, JOBOBJECT_EXTENDED_LIMIT_INFORMATION,
        JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE,
    };

    unsafe {
        let job = CreateJobObjectW(std::ptr::null(), std::ptr::null());
        if job.is_null() {
            return 0;
        }

        let mut info: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
        info.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;

        let ok = SetInformationJobObject(
            job,
            JobObjectExtendedLimitInformation,
            &info as *const _ as *const _,
            std::mem::size_of::<JOBOBJECT_EXTENDED_LIMIT_INFORMATION>() as u32,
        );
        if ok == 0 {
            windows_sys::Win32::Foundation::CloseHandle(job);
            return 0;
        }

        let _ = AssignProcessToJobObject(job, child.as_raw_handle() as _);
        job as isize
    }
}

fn clean_windows_path(p: &Path) -> String {
    let s = p.to_string_lossy().to_string();
    s.strip_prefix(r"\\?\").unwrap_or(&s).to_string()
}

// The web UI keeps preferences (theme, filters, ...) in localStorage, which
// WebView2 scopes per origin including the port. A random port per launch
// means a fresh origin and lost preferences, so always use one fixed port.
const WK_PORT: u16 = 19337;
// A previous WK's sidecar may still hold the port while it shuts down
// (graceful_stop allows ~2.6s before killing it), so wait for it.
const OLD_SIDECAR_WAIT: Duration = Duration::from_secs(15);
// A sidecar that is mid-shutdown may stop answering before it releases the
// port. After this grace period an unknown holder is treated as another app.
const BUSY_PORT_GRACE: Duration = Duration::from_secs(3);

fn is_port_free(port: u16) -> bool {
    TcpListener::bind(("127.0.0.1", port)).is_ok()
}

fn random_free_port() -> u16 {
    TcpListener::bind("127.0.0.1:0")
        .and_then(|listener| listener.local_addr())
        .map(|addr| addr.port())
        .unwrap_or(WK_PORT)
}

fn choose_sidecar_port(app: &AppHandle) -> u16 {
    let start = Instant::now();
    let mut notified = false;
    loop {
        if is_port_free(WK_PORT) {
            return WK_PORT;
        }

        let held_by_wk = is_wk_sidecar(WK_PORT);
        let limit = if held_by_wk {
            OLD_SIDECAR_WAIT
        } else {
            BUSY_PORT_GRACE
        };
        if start.elapsed() >= limit {
            break;
        }
        if held_by_wk && !notified {
            set_splash_status(app, "正在等待上次运行的本地服务退出…");
            notified = true;
        }
        std::thread::sleep(Duration::from_millis(200));
    }

    // Another program holds the port: start anyway. Preferences saved in this
    // session live under a different origin and will not carry over.
    random_free_port()
}

fn locate_sidecar_binary(app: &AppHandle) -> Option<PathBuf> {
    let exe_dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()))?;

    let mut candidates = vec![
        exe_dir.join("wk-sidecar.exe"),
        exe_dir.join("wk-sidecar-x86_64-pc-windows-msvc.exe"),
        exe_dir.join("binaries").join("wk-sidecar.exe"),
        exe_dir
            .join("binaries")
            .join("wk-sidecar-x86_64-pc-windows-msvc.exe"),
    ];

    if let Ok(res_dir) = app.path().resource_dir() {
        candidates.push(res_dir.join("wk-sidecar.exe"));
        candidates.push(res_dir.join("binaries").join("wk-sidecar.exe"));
    }

    candidates.into_iter().find(|p| p.exists())
}

fn locate_resources_root(app: &AppHandle) -> Option<PathBuf> {
    if let Ok(res_dir) = app.path().resource_dir() {
        let nested = res_dir.join("resources");
        if nested.join("drizzle").exists() {
            return Some(nested);
        }
        if res_dir.join("drizzle").exists() {
            return Some(res_dir);
        }
    }

    if let Ok(exe) = std::env::current_exe() {
        if let Some(exe_dir) = exe.parent() {
            let candidate = exe_dir.join("resources");
            if candidate.join("drizzle").exists() {
                return Some(candidate);
            }
        }
    }

    None
}

fn resolve_wk_data_dir(app: &AppHandle) -> PathBuf {
    if let Ok(app_data) = std::env::var("APPDATA") {
        if !app_data.trim().is_empty() {
            return PathBuf::from(app_data).join("WK");
        }
    }
    app.path()
        .app_data_dir()
        .unwrap_or_else(|_| PathBuf::from(".").join("wk-data"))
}

fn set_splash_status(window_handle: &AppHandle, message: &str) {
    if let Some(window) = window_handle.get_webview_window("main") {
        if let Ok(json_msg) = serde_json::to_string(message) {
            let js = format!(
                "const el = document.getElementById('status-text'); if (el) el.textContent = {};",
                json_msg
            );
            let _ = window.eval(&js);
        }
    }
}

fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

/// Clean sidecar stop. Safe to call more than once (exit and session end).
fn stop_sidecar(app: &AppHandle) {
    if let Ok(mut state) = app.state::<Mutex<SidecarState>>().lock() {
        state.graceful_stop();
    }
}

fn spawn_sidecar(
    handle: &AppHandle,
    port: u16,
    data_dir: &Path,
    log_path: &Path,
    desktop_token: &str,
) -> Result<(), String> {
    let sidecar_path = locate_sidecar_binary(handle).ok_or_else(|| {
        "未找到本地服务程序 (wk-sidecar.exe)，请尝试重新安装。".to_string()
    })?;

    let origin = format!("http://127.0.0.1:{}", port);
    let mut cmd = Command::new(&sidecar_path);
    cmd.env("NODE_ENV", "production")
        .env("WK_RUN_SERVER", "true")
        .env("WK_SIDECAR_WATCH_STDIN", "true")
        .env("DISABLE_EMAIL_OTP_SIGN_IN", "true")
        .env("DISABLE_GUEST_ACCESS", "true")
        .env("HOST", "127.0.0.1")
        .env("PORT", port.to_string())
        .env("KANEO_API_URL", &origin)
        .env("KANEO_CLIENT_URL", &origin)
        // MCP tools call the API over HTTP; its default is port 1337.
        .env("KANEO_INTERNAL_API_URL", &origin)
        .env("CORS_ORIGINS", &origin)
        .env("WK_DATA_DIR", clean_windows_path(data_dir))
        .env("WK_DESKTOP_TOKEN", desktop_token)
        .stdin(Stdio::piped());
    // Keep sidecar output for diagnosis instead of discarding it.
    match std::fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(log_path)
    {
        Ok(log_file) => {
            if let Ok(err_file) = log_file.try_clone() {
                cmd.stdout(Stdio::from(log_file))
                    .stderr(Stdio::from(err_file));
            } else {
                cmd.stdout(Stdio::from(log_file)).stderr(Stdio::null());
            }
        }
        Err(_) => {
            cmd.stdout(Stdio::null()).stderr(Stdio::null());
        }
    }

    if let Some(res_root) = locate_resources_root(handle) {
        cmd.env(
            "WK_MIGRATIONS_DIR",
            clean_windows_path(&res_root.join("drizzle")),
        )
        .env(
            "WK_WEB_DIST_DIR",
            clean_windows_path(&res_root.join("web-dist")),
        )
        .env(
            "WK_PGLITE_ASSETS_DIR",
            clean_windows_path(&res_root.join("pglite")),
        )
        // Built-in plugins (Gantt) shipped as files: the compiled sidecar
        // has no node_modules to find them in.
        .env(
            "WK_PLUGINS_DIR",
            clean_windows_path(&res_root.join("plugins")),
        );
    }

    #[cfg(windows)]
    cmd.creation_flags(CREATE_NO_WINDOW);

    let mut child = cmd
        .spawn()
        .map_err(|err| format!("无法启动本地服务进程：{}", err))?;
    let stdin = child.stdin.take();
    #[cfg(windows)]
    let job_handle = bind_child_to_windows_job_object(&child);

    if let Ok(mut guard) = handle.state::<Mutex<SidecarState>>().lock() {
        guard.stdin = stdin;
        guard.child = Some(child);
        #[cfg(windows)]
        {
            guard.job_handle = job_handle;
        }
    }

    Ok(())
}

fn main() {
    let start_in_background = std::env::args().any(|arg| arg == BACKGROUND_ARG);

    let app = tauri::Builder::default()
        // Must be registered first. A second launch focuses the running WK
        // instead of starting another sidecar against the same database.
        .plugin(tauri_plugin_single_instance::init(|app, args, _cwd| {
            if !args.iter().any(|arg| arg == BACKGROUND_ARG) {
                show_main_window(app);
            }
        }))
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec![BACKGROUND_ARG]),
        ))
        .plugin(tauri_plugin_dialog::init())
        // Used from Rust only (task reminders), so no capability is needed.
        .plugin(tauri_plugin_notification::init())
        // Used from Rust only (the auto-type hotkey); the web page gets no
        // global-shortcut permission.
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        // Allowed only for the local web app (capabilities/local-web.json).
        .invoke_handler(tauri::generate_handler![
            auto_type::auto_type,
            auto_type::cancel_auto_type,
            open_url::open_external_url,
        ])
        .manage(Mutex::new(SidecarState {
            stdin: None,
            child: None,
            #[cfg(windows)]
            job_handle: 0,
        }))
        .on_window_event(|window, event| {
            if window.label() != "main" {
                return;
            }
            if let WindowEvent::CloseRequested { api, .. } = event {
                close_behavior::on_close_requested(window, api);
            }
        })
        .setup(move |app| {
            let handle = app.handle().clone();

            let data_dir = resolve_wk_data_dir(&handle);
            let _ = std::fs::create_dir_all(&data_dir);
            let log_path = data_dir.join("sidecar.log");
            handle.manage(DesktopRuntime::new(data_dir.clone()));
            let _ = tray::setup_tray(&handle);
            auto_type::register_hotkey(&handle);

            // The window starts hidden (tauri.conf.json) so an autostart
            // launch stays in the tray.
            if let Some(window) = handle.get_webview_window("main") {
                #[cfg(windows)]
                session_end::install(&handle, &window);
                if !start_in_background {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }

            // Waiting for the port can take seconds; keep it off the main
            // thread so the splash window stays responsive.
            let window_handle = handle.clone();
            std::thread::spawn(move || {
                let log_path_display = clean_windows_path(&log_path);
                let port = choose_sidecar_port(&window_handle);
                let token = {
                    let runtime = window_handle.state::<DesktopRuntime>();
                    if let Ok(mut slot) = runtime.port.lock() {
                        *slot = Some(port);
                    }
                    runtime.token.clone()
                };

                if let Err(err_msg) =
                    spawn_sidecar(&window_handle, port, &data_dir, &log_path, &token)
                {
                    set_splash_status(&window_handle, &err_msg);
                    return;
                }
                set_splash_status(&window_handle, "正在启动本机离线数据引擎...");

                let start = Instant::now();
                let timeout = Duration::from_secs(120);
                while start.elapsed() < timeout {
                    if is_wk_sidecar(port) {
                        if let Some(window) = window_handle.get_webview_window("main") {
                            let js = format!("window.location.replace('http://127.0.0.1:{}/');", port);
                            let _ = window.eval(&js);
                        }
                        tray::start_tooltip_updates(window_handle.clone());
                        reminder_notifier::start_reminder_notifications(window_handle.clone());
                        return;
                    }

                    let exited_status = window_handle
                        .state::<Mutex<SidecarState>>()
                        .lock()
                        .ok()
                        .and_then(|mut guard| {
                            guard
                                .child
                                .as_mut()
                                .and_then(|child| child.try_wait().ok().flatten())
                        });

                    if let Some(status) = exited_status {
                        let code_text = status
                            .code()
                            .map(|c| c.to_string())
                            .unwrap_or_else(|| "未知".to_string());
                        set_splash_status(
                            &window_handle,
                            &format!(
                                "本地服务启动失败（退出码 {}），请查看日志：{}",
                                code_text, log_path_display
                            ),
                        );
                        return;
                    }

                    std::thread::sleep(Duration::from_millis(120));
                }

                set_splash_status(
                    &window_handle,
                    &format!(
                        "本地服务启动超时，请查看日志或关闭窗口后重试：{}",
                        log_path_display
                    ),
                );
            });

            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("Failed to initialize WK desktop application");

    app.run(|app_handle, event| {
        if let RunEvent::Exit = event {
            stop_sidecar(app_handle);
        }
    });
}