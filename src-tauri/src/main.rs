// No console window behind the app on Windows.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod protection;
#[cfg(windows)]
mod windows;

use std::fs::OpenOptions;
use std::io::{ErrorKind, Write};

use protection::Protection;
use tauri::{AppHandle, Emitter, Manager, Window, WindowEvent};

#[tauri::command]
fn save_to_downloads(app: AppHandle, name: String, bytes: Vec<u8>) -> Result<String, String> {
    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    let safe: String = name
        .chars()
        .filter(|c| c.is_alphanumeric() || "-_. ".contains(*c))
        .collect();
    let (stem, ext) = safe.rsplit_once('.').unwrap_or((&safe, "pdf"));
    for n in 0..100 {
        let file_name = match n {
            0 => format!("{stem}.{ext}"),
            _ => format!("{stem} ({n}).{ext}"),
        };
        // `create_new` never replaces a file that is already there.
        match OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(dir.join(&file_name))
        {
            Ok(mut file) => {
                file.write_all(&bytes).map_err(|e| e.to_string())?;
                return Ok(file_name);
            }
            Err(e) if e.kind() == ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e.to_string()),
        }
    }
    Err("Too many copies of this file in Downloads".into())
}

fn on_window_event(window: &Window, event: &WindowEvent) {
    let state = window.state::<Protection>();
    match event {
        WindowEvent::CloseRequested { api, .. } if state.is_locked() => {
            api.prevent_close();
            let _ = window.emit("admin-menu-requested", ());
        }
        WindowEvent::CloseRequested { api, .. } if state.in_exam() => {
            api.prevent_close();
            let _ = window.emit("exam-close-requested", ());
        }
        WindowEvent::Focused(false) if state.in_exam() => {
            let _ = window.emit("exam-window-left", ());
        }
        _ => {}
    }
}

fn main() {
    // Started with administrator rights, only to turn protection on or off.
    #[cfg(windows)]
    if let Some(code) = windows::run_as_admin() {
        std::process::exit(code);
    }

    tauri::Builder::default()
        // Otherwise the key blocker hears nothing while this window is in front.
        .device_event_filter(tauri::DeviceEventFilter::Always)
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_http::init())
        .manage(Protection::default())
        .invoke_handler(tauri::generate_handler![
            save_to_downloads,
            protection::set_exam_lock,
            protection::protection_status,
            protection::verify_pin,
            protection::end_admin,
            protection::pause_protection,
            protection::protect,
            protection::unprotect,
            protection::quit_app,
        ])
        .on_window_event(on_window_event)
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                #[cfg(windows)]
                windows::start_guard(window.hwnd()?.0 as isize);
                app.state::<Protection>().refresh(&window)?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("Mockito failed to start");
}
