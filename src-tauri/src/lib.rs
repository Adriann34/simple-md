use tauri::{Emitter, RunEvent};
use tauri_plugin_fs::FsExt;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![allow_file_path, initial_file_path])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app_handle, event| {
            if let RunEvent::Opened { urls } = event {
                for url in urls {
                    if let Ok(path) = url.to_file_path() {
                        let _ = app_handle.emit("file-opened", path.to_string_lossy().to_string());
                    }
                }
            }
        });
}

#[tauri::command]
fn initial_file_path() -> Option<String> {
    std::env::args()
        .skip(1)
        .find(|argument| !argument.starts_with('-') && std::path::Path::new(argument).is_file())
}

#[tauri::command]
fn allow_file_path(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let scope = app.fs_scope();
    let path = std::path::Path::new(&path);
    if path.is_file() {
        scope.allow_file(path).map_err(|e| e.to_string())?;
    } else {
        scope.allow_directory(path, true).map_err(|e| e.to_string())?;
    }
    Ok(())
}
