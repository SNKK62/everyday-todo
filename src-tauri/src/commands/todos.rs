use tauri::{AppHandle, Manager};

use crate::{
    error::AppError,
    storage::{self, models::DailyFile},
    AppState,
};

#[tauri::command]
pub async fn load_todos(app: AppHandle, date: String) -> Result<DailyFile, AppError> {
    let state = app.state::<AppState>();
    let data_dir = state.data_dir.lock().unwrap().clone();
    storage::load_daily_file(&data_dir, &date)
}

#[tauri::command]
pub async fn save_todos(app: AppHandle, file: DailyFile) -> Result<(), AppError> {
    let state = app.state::<AppState>();
    let data_dir = state.data_dir.lock().unwrap().clone();
    storage::save_daily_file(&data_dir, &file)
}

#[tauri::command]
pub async fn get_dates_with_data(app: AppHandle) -> Result<Vec<String>, AppError> {
    let state = app.state::<AppState>();
    let data_dir = state.data_dir.lock().unwrap().clone();
    storage::path::collect_dates(&data_dir)
}

#[tauri::command]
pub async fn delete_day(app: AppHandle, date: String) -> Result<(), AppError> {
    let state = app.state::<AppState>();
    let data_dir = state.data_dir.lock().unwrap().clone();
    let path = storage::path::date_to_path(&data_dir, &date)?;
    if path.exists() {
        std::fs::remove_file(&path)?;
    }
    Ok(())
}
