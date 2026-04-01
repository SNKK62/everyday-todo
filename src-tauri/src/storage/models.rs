use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TodoItem {
    pub id: String,
    pub text: String,
    pub completed: bool,
    pub priority: u32,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DailyFile {
    pub date: String,
    pub version: u32,
    pub items: Vec<TodoItem>,
}

impl DailyFile {
    pub fn new(date: String) -> Self {
        Self {
            date,
            version: 1,
            items: Vec::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    pub remote_url: Option<String>,
    pub auth_mode: AuthMode,
    pub https_token: Option<String>,
    pub https_username: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "kebab-case")]
pub enum AuthMode {
    SshAgent,
    HttpsToken,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            remote_url: None,
            auth_mode: AuthMode::SshAgent,
            https_token: None,
            https_username: None,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GitStatus {
    pub remote_url: Option<String>,
    pub last_commit: Option<String>,
    pub is_dirty: bool,
    pub is_configured: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageInfo {
    pub data_dir: String,
    pub config_dir: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub enum SetupResult {
    Cloned,
    Initialized,
    Configured,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_todo_item_serialization_roundtrip() {
        let item = TodoItem {
            id: "test-id-123".to_string(),
            text: "Buy groceries".to_string(),
            completed: false,
            priority: 0,
            created_at: "2026-04-01T09:00:00Z".to_string(),
            updated_at: "2026-04-01T09:00:00Z".to_string(),
        };

        let json = serde_json::to_string(&item).unwrap();
        let deserialized: TodoItem = serde_json::from_str(&json).unwrap();

        assert_eq!(item, deserialized);
        // Verify camelCase serialization
        assert!(json.contains("\"createdAt\""));
        assert!(json.contains("\"updatedAt\""));
    }

    #[test]
    fn test_daily_file_serialization_roundtrip() {
        let mut file = DailyFile::new("2026-04-01".to_string());
        file.items.push(TodoItem {
            id: "id-1".to_string(),
            text: "Task 1".to_string(),
            completed: true,
            priority: 0,
            created_at: "2026-04-01T08:00:00Z".to_string(),
            updated_at: "2026-04-01T08:30:00Z".to_string(),
        });
        file.items.push(TodoItem {
            id: "id-2".to_string(),
            text: "Task 2".to_string(),
            completed: false,
            priority: 1,
            created_at: "2026-04-01T09:00:00Z".to_string(),
            updated_at: "2026-04-01T09:00:00Z".to_string(),
        });

        let json = serde_json::to_string_pretty(&file).unwrap();
        let deserialized: DailyFile = serde_json::from_str(&json).unwrap();

        assert_eq!(deserialized.date, "2026-04-01");
        assert_eq!(deserialized.version, 1);
        assert_eq!(deserialized.items.len(), 2);
        assert_eq!(deserialized.items[0].id, "id-1");
        assert_eq!(deserialized.items[1].text, "Task 2");
    }

    #[test]
    fn test_daily_file_new_is_empty() {
        let file = DailyFile::new("2026-04-01".to_string());
        assert!(file.items.is_empty());
        assert_eq!(file.version, 1);
    }

    #[test]
    fn test_app_config_default() {
        let config = AppConfig::default();
        assert!(config.remote_url.is_none());
        assert_eq!(config.auth_mode, AuthMode::SshAgent);
        assert!(config.https_token.is_none());
    }
}
