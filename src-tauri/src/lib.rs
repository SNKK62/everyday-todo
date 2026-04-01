use std::{path::PathBuf, sync::Mutex, time::Duration};

use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager, WindowEvent,
};
use tauri_plugin_positioner::{Position, WindowExt};

pub mod commands;
pub mod error;
pub mod git;
pub mod storage;

use storage::{get_data_dir, load_config, models::AppConfig};

pub struct AppState {
    pub data_dir: Mutex<PathBuf>,
    pub config_dir: Mutex<PathBuf>,
    pub config: Mutex<AppConfig>,
}

/// Show/hide the main window.
/// `from_tray`: position near tray icon. Otherwise top-right (safe when tray pos unknown).
fn toggle_window(app: &tauri::AppHandle, from_tray: bool) {
    if let Some(window) = app.get_webview_window("main") {
        if window.is_visible().unwrap_or(false) {
            let _ = window.hide();
        } else {
            if from_tray {
                let _ = window.move_window(Position::TrayCenter);
            } else {
                let _ = window.move_window(Position::TopRight);
            }
            let _ = window.show();
            let _ = window.set_focus();
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_positioner::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("Failed to get app data dir");
            let config_dir = app
                .path()
                .app_config_dir()
                .expect("Failed to get app config dir");

            let data_dir = get_data_dir(&app_data_dir);
            std::fs::create_dir_all(&data_dir)?;
            std::fs::create_dir_all(&config_dir)?;

            let config = load_config(&config_dir).unwrap_or_default();

            // Initialize git repo in data dir (no-op if already exists)
            let _ = git::operations::ensure_repo(&data_dir);

            app.manage(AppState {
                data_dir: Mutex::new(data_dir),
                config_dir: Mutex::new(config_dir),
                config: Mutex::new(config),
            });

            // Tray menu
            let show_item = MenuItem::with_id(app, "show", "Open", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &quit_item])?;

            let app_handle = app.handle().clone();
            let _tray = TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .icon_as_template(true)
                .tooltip("everyday-todo")
                .menu(&menu)
                .on_menu_event(move |app, event| match event.id.as_ref() {
                    "show" => toggle_window(app, false),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(move |_tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        toggle_window(&app_handle, true);
                    }
                })
                .build(app)?;

            // Global shortcut Cmd+Ctrl+T — only on key press
            use tauri_plugin_global_shortcut::{
                Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState,
            };
            let shortcut =
                Shortcut::new(Some(Modifiers::SUPER | Modifiers::CONTROL), Code::KeyT);
            let app_handle2 = app.handle().clone();
            app.global_shortcut()
                .on_shortcut(shortcut, move |_app, _shortcut, event| {
                    if event.state() == ShortcutState::Pressed {
                        toggle_window(&app_handle2, false);
                    }
                })?;

            // Hide window when it loses focus
            if let Some(window) = app.get_webview_window("main") {
                let window_clone = window.clone();
                window.on_window_event(move |event| {
                    if let WindowEvent::Focused(false) = event {
                        let _ = window_clone.hide();
                    }
                });
            }

            // Periodic fetch/pull every 5 minutes
            let app_handle_bg = app.handle().clone();
            tauri::async_runtime::spawn(async move {
                // Wait 30s before first attempt (let the app fully start)
                tokio::time::sleep(Duration::from_secs(30)).await;
                let mut interval = tokio::time::interval(Duration::from_secs(300));
                loop {
                    interval.tick().await;
                    let state = app_handle_bg.state::<AppState>();
                    let data_dir = state.data_dir.lock().unwrap().clone();
                    let config = state.config.lock().unwrap().clone();
                    if config.remote_url.is_some() {
                        let _ = git::operations::fetch_and_pull(&data_dir, &config);
                    }
                }
            });

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::todos::load_todos,
            commands::todos::save_todos,
            commands::todos::get_dates_with_data,
            commands::todos::delete_day,
            commands::git::git_commit_and_push,
            commands::git::get_git_status,
            commands::git::configure_git_remote,
            commands::git::pull_from_remote,
            commands::git::get_storage_info,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
