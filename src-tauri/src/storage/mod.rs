pub mod models;
pub mod path;

use std::path::{Path, PathBuf};

use crate::error::AppError;
use models::{AppConfig, DailyFile};

/// Load a DailyFile from disk. Returns an empty DailyFile if the file doesn't exist.
pub fn load_daily_file(data_dir: &Path, date: &str) -> Result<DailyFile, AppError> {
    let file_path = path::date_to_path(data_dir, date)?;

    if !file_path.exists() {
        return Ok(DailyFile::new(date.to_string()));
    }

    let content = std::fs::read_to_string(&file_path)?;
    let file: DailyFile = serde_json::from_str(&content)?;
    Ok(file)
}

/// Save a DailyFile to disk atomically (write to .tmp, then rename).
pub fn save_daily_file(data_dir: &Path, file: &DailyFile) -> Result<(), AppError> {
    let file_path = path::date_to_path(data_dir, &file.date)?;
    path::ensure_parent_dirs(&file_path)?;

    let tmp_path = file_path.with_extension("json.tmp");
    let content = serde_json::to_string_pretty(file)?;
    std::fs::write(&tmp_path, content)?;
    std::fs::rename(&tmp_path, &file_path)?;
    Ok(())
}

/// Load app config from the config directory.
pub fn load_config(config_dir: &Path) -> Result<AppConfig, AppError> {
    let config_path = config_dir.join("config.json");

    if !config_path.exists() {
        return Ok(AppConfig::default());
    }

    let content = std::fs::read_to_string(&config_path)?;
    let config: AppConfig = serde_json::from_str(&content)?;
    Ok(config)
}

/// Save app config to the config directory.
pub fn save_config(config_dir: &Path, config: &AppConfig) -> Result<(), AppError> {
    std::fs::create_dir_all(config_dir)?;
    let config_path = config_dir.join("config.json");
    let content = serde_json::to_string_pretty(config)?;
    std::fs::write(&config_path, content)?;

    // Set restrictive permissions on config file (contains tokens)
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let mut perms = std::fs::metadata(&config_path)?.permissions();
        perms.set_mode(0o600);
        std::fs::set_permissions(&config_path, perms)?;
    }

    Ok(())
}

/// Get the data directory path from an optional base, defaulting to a standard location.
pub fn get_data_dir(app_data_dir: &Path) -> PathBuf {
    app_data_dir.join("data")
}

#[cfg(test)]
mod tests {
    use super::*;
    use models::TodoItem;
    use tempfile::tempdir;

    fn make_item(id: &str, text: &str, priority: u32) -> TodoItem {
        TodoItem {
            id: id.to_string(),
            text: text.to_string(),
            completed: false,
            priority,
            created_at: "2026-04-01T09:00:00Z".to_string(),
            updated_at: "2026-04-01T09:00:00Z".to_string(),
        }
    }

    #[test]
    fn test_save_and_load_daily_file() {
        let dir = tempdir().unwrap();
        let mut file = DailyFile::new("2026-04-01".to_string());
        file.items.push(make_item("id-1", "Write tests", 0));
        file.items.push(make_item("id-2", "Fix bug", 1));

        save_daily_file(dir.path(), &file).unwrap();

        let loaded = load_daily_file(dir.path(), "2026-04-01").unwrap();
        assert_eq!(loaded.date, "2026-04-01");
        assert_eq!(loaded.items.len(), 2);
        assert_eq!(loaded.items[0].id, "id-1");
        assert_eq!(loaded.items[1].text, "Fix bug");
    }

    #[test]
    fn test_load_missing_file_returns_empty() {
        let dir = tempdir().unwrap();
        let file = load_daily_file(dir.path(), "2026-04-01").unwrap();
        assert_eq!(file.date, "2026-04-01");
        assert!(file.items.is_empty());
    }

    #[test]
    fn test_save_is_atomic() {
        // The tmp file should not remain after a successful save
        let dir = tempdir().unwrap();
        let file = DailyFile::new("2026-04-02".to_string());
        save_daily_file(dir.path(), &file).unwrap();

        let tmp = path::date_to_path(dir.path(), "2026-04-02")
            .unwrap()
            .with_extension("json.tmp");
        assert!(!tmp.exists(), "Temp file should have been renamed");
    }

    #[test]
    fn test_config_save_and_load() {
        let dir = tempdir().unwrap();
        let mut config = AppConfig::default();
        config.remote_url = Some("git@github.com:user/todos.git".to_string());

        save_config(dir.path(), &config).unwrap();

        let loaded = load_config(dir.path()).unwrap();
        assert_eq!(
            loaded.remote_url.as_deref(),
            Some("git@github.com:user/todos.git")
        );
    }

    #[test]
    fn test_config_missing_returns_default() {
        let dir = tempdir().unwrap();
        let config = load_config(dir.path()).unwrap();
        assert!(config.remote_url.is_none());
    }
}
