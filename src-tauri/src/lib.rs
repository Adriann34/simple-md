use tauri_plugin_fs::FsExt;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![allow_file_path])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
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
