use tauri::{AppHandle, Manager};

use crate::{
    error::AppError,
    git::operations,
    storage::{self, models::{GitStatus, SetupResult, StorageInfo}},
    AppState,
};

#[tauri::command]
pub async fn git_commit_and_push(app: AppHandle) -> Result<String, AppError> {
    let state = app.state::<AppState>();
    let data_dir = state.data_dir.lock().unwrap().clone();
    let config = state.config.lock().unwrap().clone();
    operations::commit_and_push(&data_dir, &config)
}

#[tauri::command]
pub async fn get_git_status(app: AppHandle) -> Result<GitStatus, AppError> {
    let state = app.state::<AppState>();
    let data_dir = state.data_dir.lock().unwrap().clone();
    let config = state.config.lock().unwrap().clone();
    operations::get_status(&data_dir, &config)
}

/// Save config and set up the remote (clone if empty, or configure existing repo).
#[tauri::command]
pub async fn configure_git_remote(
    app: AppHandle,
    remote_url: String,
    auth_mode: String,
    https_token: Option<String>,
    https_username: Option<String>,
) -> Result<SetupResult, AppError> {
    let state = app.state::<AppState>();
    let data_dir = state.data_dir.lock().unwrap().clone();
    let config_dir = state.config_dir.lock().unwrap().clone();

    let mut config = state.config.lock().unwrap().clone();
    config.remote_url = Some(remote_url.clone());
    config.auth_mode = if auth_mode == "https-token" {
        crate::storage::models::AuthMode::HttpsToken
    } else {
        crate::storage::models::AuthMode::SshAgent
    };
    config.https_token = https_token;
    config.https_username = https_username;

    // Verify connectivity and set up repo (may clone)
    let result = operations::setup_remote(&data_dir, &config)?;
    storage::save_config(&config_dir, &config)?;
    *state.config.lock().unwrap() = config;

    Ok(result)
}

/// Fetch and fast-forward pull from origin.
#[tauri::command]
pub async fn pull_from_remote(app: AppHandle) -> Result<String, AppError> {
    let state = app.state::<AppState>();
    let data_dir = state.data_dir.lock().unwrap().clone();
    let config = state.config.lock().unwrap().clone();
    operations::fetch_and_pull(&data_dir, &config)
}

/// Return the storage paths so the frontend can display them.
#[tauri::command]
pub async fn get_storage_info(app: AppHandle) -> Result<StorageInfo, AppError> {
    let state = app.state::<AppState>();
    let data_dir = state.data_dir.lock().unwrap().clone();
    let config_dir = state.config_dir.lock().unwrap().clone();
    Ok(StorageInfo {
        data_dir: data_dir.to_string_lossy().to_string(),
        config_dir: config_dir.to_string_lossy().to_string(),
    })
}
