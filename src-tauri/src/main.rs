// No console window behind the app on Windows.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::fs::OpenOptions;
use std::io::{ErrorKind, Write};
use std::sync::atomic::{AtomicBool, Ordering};

use tauri::{AppHandle, Emitter, Manager, State, Window, WindowEvent};

/// True while a candidate is sitting a timed exam.
#[derive(Default)]
struct ExamLock(AtomicBool);

impl ExamLock {
    fn is_on(&self) -> bool {
        self.0.load(Ordering::SeqCst)
    }
}

#[tauri::command]
fn set_exam_lock(locked: bool, window: Window, lock: State<ExamLock>) -> tauri::Result<()> {
    if lock.0.swap(locked, Ordering::SeqCst) == locked {
        return Ok(());
    }
    // A normal macOS full screen opens its own space, which a swipe leaves.
    window.set_simple_fullscreen(locked)?;
    window.set_always_on_top(locked)?;
    // Keeps the paper out of screenshots and screen recordings.
    window.set_content_protected(locked)
}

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
    if !window.state::<ExamLock>().is_on() {
        return;
    }
    match event {
        WindowEvent::CloseRequested { api, .. } => {
            api.prevent_close();
            let _ = window.emit("exam-close-requested", ());
        }
        WindowEvent::Focused(false) => {
            let _ = window.emit("exam-window-left", ());
        }
        _ => {}
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_http::init())
        .manage(ExamLock::default())
        .invoke_handler(tauri::generate_handler![set_exam_lock, save_to_downloads])
        .on_window_event(on_window_event)
        .run(tauri::generate_context!())
        .expect("Mockito failed to start");
}
