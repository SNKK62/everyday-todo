use tauri::{AppHandle, Manager};

use crate::{
    error::AppError,
    git::operations,
    storage::{self, models::GitStatus},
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

#[tauri::command]
pub async fn configure_git_remote(
    app: AppHandle,
    remote_url: String,
    auth_mode: String,
    https_token: Option<String>,
    https_username: Option<String>,
) -> Result<(), AppError> {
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

    operations::configure_remote(&data_dir, &mut config, remote_url)?;
    storage::save_config(&config_dir, &config)?;

    *state.config.lock().unwrap() = config;
    Ok(())
}
