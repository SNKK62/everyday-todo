use std::path::{Path, PathBuf};

use crate::error::AppError;

/// Given a base data directory and a date string "YYYY-MM-DD", return the path
/// to the daily JSON file: base/YYYY/MM/DD.json
pub fn date_to_path(base: &Path, date: &str) -> Result<PathBuf, AppError> {
    let parts: Vec<&str> = date.split('-').collect();
    if parts.len() != 3 {
        return Err(AppError::Config(format!("Invalid date format: {}", date)));
    }
    let year = parts[0];
    let month = parts[1];
    let day = parts[2];
    Ok(base.join(year).join(month).join(format!("{}.json", day)))
}

/// Ensure all parent directories for a path exist.
pub fn ensure_parent_dirs(path: &Path) -> Result<(), AppError> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    Ok(())
}

/// Collect all date strings (YYYY-MM-DD) that have a data file in the given directory.
pub fn collect_dates(base: &Path) -> Result<Vec<String>, AppError> {
    if !base.exists() {
        return Ok(Vec::new());
    }

    let mut dates = Vec::new();

    // Traverse year/month/day.json structure
    for year_entry in std::fs::read_dir(base)?.flatten() {
        let year_path = year_entry.path();
        if !year_path.is_dir() {
            continue;
        }
        let year = year_path.file_name().unwrap_or_default().to_string_lossy().to_string();
        if year.len() != 4 || !year.chars().all(|c| c.is_ascii_digit()) {
            continue;
        }

        for month_entry in std::fs::read_dir(&year_path)?.flatten() {
            let month_path = month_entry.path();
            if !month_path.is_dir() {
                continue;
            }
            let month = month_path.file_name().unwrap_or_default().to_string_lossy().to_string();
            if month.len() != 2 || !month.chars().all(|c| c.is_ascii_digit()) {
                continue;
            }

            for day_entry in std::fs::read_dir(&month_path)?.flatten() {
                let day_path = day_entry.path();
                if day_path.extension().and_then(|e| e.to_str()) != Some("json") {
                    continue;
                }
                let day_stem = day_path
                    .file_stem()
                    .unwrap_or_default()
                    .to_string_lossy()
                    .to_string();
                if day_stem.len() == 2 && day_stem.chars().all(|c| c.is_ascii_digit()) {
                    dates.push(format!("{}-{}-{}", year, month, day_stem));
                }
            }
        }
    }

    dates.sort();
    Ok(dates)
}

#[cfg(test)]
mod tests {
    use super::*;
    use tempfile::tempdir;

    #[test]
    fn test_date_to_path_standard() {
        let base = Path::new("/data");
        let path = date_to_path(base, "2026-04-01").unwrap();
        assert_eq!(path, PathBuf::from("/data/2026/04/01.json"));
    }

    #[test]
    fn test_date_to_path_different_date() {
        let base = Path::new("/home/user/todos");
        let path = date_to_path(base, "2025-12-31").unwrap();
        assert_eq!(path, PathBuf::from("/home/user/todos/2025/12/31.json"));
    }

    #[test]
    fn test_date_to_path_invalid_format() {
        let base = Path::new("/data");
        let result = date_to_path(base, "20260401");
        assert!(result.is_err());
    }

    #[test]
    fn test_date_to_path_empty() {
        let base = Path::new("/data");
        let result = date_to_path(base, "");
        assert!(result.is_err());
    }

    #[test]
    fn test_collect_dates_empty_dir() {
        let dir = tempdir().unwrap();
        let dates = collect_dates(dir.path()).unwrap();
        assert!(dates.is_empty());
    }

    #[test]
    fn test_collect_dates_nonexistent_dir() {
        let path = Path::new("/nonexistent/path/that/does/not/exist");
        let dates = collect_dates(path).unwrap();
        assert!(dates.is_empty());
    }

    #[test]
    fn test_collect_dates_with_files() {
        let dir = tempdir().unwrap();
        let base = dir.path();

        // Create files for multiple dates
        let dates_to_create = ["2026-04-01", "2026-04-02", "2026-03-15", "2025-12-31"];
        for date in &dates_to_create {
            let path = date_to_path(base, date).unwrap();
            ensure_parent_dirs(&path).unwrap();
            std::fs::write(&path, "{}").unwrap();
        }

        let mut collected = collect_dates(base).unwrap();
        collected.sort();

        assert_eq!(collected.len(), 4);
        assert_eq!(collected[0], "2025-12-31");
        assert_eq!(collected[1], "2026-03-15");
        assert_eq!(collected[2], "2026-04-01");
        assert_eq!(collected[3], "2026-04-02");
    }

    #[test]
    fn test_ensure_parent_dirs() {
        let dir = tempdir().unwrap();
        let nested_path = dir.path().join("2026").join("04").join("01.json");
        ensure_parent_dirs(&nested_path).unwrap();
        assert!(dir.path().join("2026").join("04").exists());
    }
}
