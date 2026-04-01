use std::path::Path;

use git2::{
    Cred, IndexAddOption, PushOptions, RemoteCallbacks, Repository,
    Signature,
};

use crate::{
    error::AppError,
    storage::models::{AppConfig, AuthMode},
};

/// Initialize a git repository in the data directory if one doesn't already exist.
pub fn ensure_repo(data_dir: &Path) -> Result<Repository, AppError> {
    if data_dir.join(".git").exists() {
        Ok(Repository::open(data_dir)?)
    } else {
        std::fs::create_dir_all(data_dir)?;
        let repo = Repository::init(data_dir)?;
        // Create initial .gitignore
        let gitignore = data_dir.join(".gitignore");
        std::fs::write(&gitignore, "*.tmp\n")?;
        Ok(repo)
    }
}

fn build_callbacks(config: &AppConfig) -> RemoteCallbacks<'_> {
    let mut callbacks = RemoteCallbacks::new();
    match config.auth_mode {
        AuthMode::SshAgent => {
            callbacks.credentials(|_url, username_from_url, _allowed_types| {
                Cred::ssh_key_from_agent(username_from_url.unwrap_or("git"))
            });
        }
        AuthMode::HttpsToken => {
            let username = config
                .https_username
                .clone()
                .unwrap_or_else(|| "oauth2".to_string());
            let token = config.https_token.clone().unwrap_or_default();
            callbacks.credentials(move |_url, _username_from_url, _allowed_types| {
                Cred::userpass_plaintext(&username, &token)
            });
        }
    }
    callbacks
}

/// Stage all JSON files, commit, and push to origin.
/// Returns the short commit hash, or "nothing-to-commit" if tree is clean.
pub fn commit_and_push(data_dir: &Path, config: &AppConfig) -> Result<String, AppError> {
    let remote_url = config
        .remote_url
        .as_deref()
        .ok_or(AppError::GitRemoteNotConfigured)?;

    let repo = ensure_repo(data_dir)?;

    // Stage all .json and .gitignore files
    let mut index = repo.index()?;
    index.add_all(["*.json", ".gitignore"].iter(), IndexAddOption::DEFAULT, None)?;
    index.write()?;

    let tree_oid = index.write_tree()?;

    // Check if there's anything to commit
    let head_commit = get_head_commit(&repo);
    if let Some(ref parent) = head_commit {
        if parent.tree_id() == tree_oid {
            return Ok("nothing-to-commit".to_string());
        }
    }

    // Create commit
    let sig = Signature::now("everyday-todo", "everyday-todo@local")?;
    let tree = repo.find_tree(tree_oid)?;
    let now = chrono::Local::now().format("%Y-%m-%d %H:%M");
    let message = format!("chore: save todos {}", now);

    let parents: Vec<&git2::Commit<'_>> = head_commit.iter().collect();
    let oid = repo.commit(
        Some("HEAD"),
        &sig,
        &sig,
        &message,
        &tree,
        &parents,
    )?;

    let short_hash = oid.to_string()[..8].to_string();

    // Configure remote if needed
    ensure_remote(&repo, remote_url)?;

    // Push
    let callbacks = build_callbacks(config);
    let mut push_opts = PushOptions::new();
    push_opts.remote_callbacks(callbacks);

    let mut remote = repo.find_remote("origin")?;
    remote.push(&["refs/heads/main:refs/heads/main"], Some(&mut push_opts))?;

    Ok(short_hash)
}

fn ensure_remote(repo: &Repository, url: &str) -> Result<(), AppError> {
    match repo.find_remote("origin") {
        Ok(remote) => {
            if remote.url() != Some(url) {
                repo.remote_set_url("origin", url)?;
            }
        }
        Err(_) => {
            repo.remote("origin", url)?;
        }
    }
    Ok(())
}

fn get_head_commit(repo: &Repository) -> Option<git2::Commit<'_>> {
    repo.head().ok()?.peel_to_commit().ok()
}

/// Get git status for the data repository.
pub fn get_status(data_dir: &Path, config: &AppConfig) -> Result<crate::storage::models::GitStatus, AppError> {
    let remote_url = config.remote_url.clone();
    let is_configured = remote_url.is_some();

    if !data_dir.join(".git").exists() {
        return Ok(crate::storage::models::GitStatus {
            remote_url,
            last_commit: None,
            is_dirty: false,
            is_configured,
        });
    }

    let repo = Repository::open(data_dir)?;
    let last_commit = get_head_commit(&repo)
        .map(|c| {
            let hash = c.id().to_string()[..8].to_string();
            let msg = c.summary().unwrap_or("").to_string();
            format!("{} {}", hash, msg)
        });

    let statuses = repo.statuses(None)?;
    let is_dirty = !statuses.is_empty();

    Ok(crate::storage::models::GitStatus {
        remote_url,
        last_commit,
        is_dirty,
        is_configured,
    })
}

/// Set up remote URL in config and repo.
pub fn configure_remote(
    data_dir: &Path,
    config: &mut AppConfig,
    remote_url: String,
) -> Result<(), AppError> {
    config.remote_url = Some(remote_url.clone());
    let repo = ensure_repo(data_dir)?;
    ensure_remote(&repo, &remote_url)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::storage::models::AppConfig;
    use tempfile::tempdir;

    #[test]
    fn test_ensure_repo_creates_new() {
        let dir = tempdir().unwrap();
        let repo = ensure_repo(dir.path()).unwrap();
        assert!(dir.path().join(".git").exists());
        drop(repo);
    }

    #[test]
    fn test_ensure_repo_opens_existing() {
        let dir = tempdir().unwrap();
        // Init first time
        ensure_repo(dir.path()).unwrap();
        // Second call should open existing
        let result = ensure_repo(dir.path());
        assert!(result.is_ok());
    }

    #[test]
    fn test_gitignore_created_on_init() {
        let dir = tempdir().unwrap();
        ensure_repo(dir.path()).unwrap();
        assert!(dir.path().join(".gitignore").exists());
    }

    #[test]
    fn test_commit_on_new_repo() {
        let dir = tempdir().unwrap();
        let data_dir = dir.path();

        // Write a JSON file
        let year_dir = data_dir.join("2026").join("04");
        std::fs::create_dir_all(&year_dir).unwrap();
        std::fs::write(year_dir.join("01.json"), r#"{"date":"2026-04-01","version":1,"items":[]}"#).unwrap();

        let mut config = AppConfig::default();
        // Set a fake remote URL — push will fail but commit should succeed
        config.remote_url = Some("https://example.com/fake.git".to_string());

        // commit_and_push will fail on push, but we test commit separately
        let repo = ensure_repo(data_dir).unwrap();
        let mut index = repo.index().unwrap();
        index.add_all(["*.json"].iter(), IndexAddOption::DEFAULT, None).unwrap();
        index.write().unwrap();
        let tree_oid = index.write_tree().unwrap();
        let sig = Signature::now("test", "test@test.com").unwrap();
        let tree = repo.find_tree(tree_oid).unwrap();
        let oid = repo.commit(Some("HEAD"), &sig, &sig, "test commit", &tree, &[]).unwrap();

        assert!(!oid.is_zero());

        // Verify HEAD points to commit
        let head = repo.head().unwrap().peel_to_commit().unwrap();
        assert_eq!(head.id(), oid);
    }

    #[test]
    fn test_commit_nothing_to_commit() {
        let dir = tempdir().unwrap();
        let data_dir = dir.path();

        // Create initial commit manually
        let repo = ensure_repo(data_dir).unwrap();
        let sig = Signature::now("test", "test@test.com").unwrap();
        let mut index = repo.index().unwrap();
        index.add_path(std::path::Path::new(".gitignore")).unwrap();
        index.write().unwrap();
        let tree_oid = index.write_tree().unwrap();
        let tree = repo.find_tree(tree_oid).unwrap();
        repo.commit(Some("HEAD"), &sig, &sig, "initial", &tree, &[]).unwrap();

        // Now try commit_and_push — should get nothing-to-commit before reaching push
        let mut config = AppConfig::default();
        config.remote_url = Some("https://example.com/fake.git".to_string());

        // We need to call the internal commit check logic
        let repo2 = Repository::open(data_dir).unwrap();
        let mut index2 = repo2.index().unwrap();
        index2.add_all(["*.json", ".gitignore"].iter(), IndexAddOption::DEFAULT, None).unwrap();
        index2.write().unwrap();
        let tree_oid2 = index2.write_tree().unwrap();
        let head_commit = repo2.head().ok().and_then(|h| h.peel_to_commit().ok());

        // Tree should be same as HEAD — nothing to commit
        if let Some(parent) = head_commit {
            assert_eq!(parent.tree_id(), tree_oid2, "Trees should be equal when nothing changed");
        }
    }

    #[test]
    fn test_ensure_remote_creates() {
        let dir = tempdir().unwrap();
        let repo = ensure_repo(dir.path()).unwrap();
        ensure_remote(&repo, "https://github.com/user/repo.git").unwrap();

        let remote = repo.find_remote("origin").unwrap();
        assert_eq!(remote.url(), Some("https://github.com/user/repo.git"));
    }

    #[test]
    fn test_ensure_remote_updates_url() {
        let dir = tempdir().unwrap();
        let repo = ensure_repo(dir.path()).unwrap();
        ensure_remote(&repo, "https://github.com/user/old.git").unwrap();
        ensure_remote(&repo, "https://github.com/user/new.git").unwrap();

        let remote = repo.find_remote("origin").unwrap();
        assert_eq!(remote.url(), Some("https://github.com/user/new.git"));
    }
}
