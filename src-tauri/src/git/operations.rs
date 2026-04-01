use std::path::Path;

use git2::{
    build::RepoBuilder, Cred, Direction, FetchOptions, IndexAddOption,
    PushOptions, RemoteCallbacks, Repository, Signature,
};

use crate::{
    error::AppError,
    storage::models::{AppConfig, AuthMode, SetupResult},
};

/// Initialize a git repository in the data directory if one doesn't already exist.
pub fn ensure_repo(data_dir: &Path) -> Result<Repository, AppError> {
    if data_dir.join(".git").exists() {
        Ok(Repository::open(data_dir)?)
    } else {
        std::fs::create_dir_all(data_dir)?;
        let repo = Repository::init(data_dir)?;
        let gitignore = data_dir.join(".gitignore");
        std::fs::write(&gitignore, "*.tmp\n")?;
        Ok(repo)
    }
}

pub(crate) fn build_callbacks(config: &AppConfig) -> RemoteCallbacks<'_> {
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

/// Verify remote connectivity by listing refs (non-destructive, no clone).
/// Returns Ok(true) if remote has commits, Ok(false) if remote is empty.
pub fn verify_remote_connectivity(url: &str, config: &AppConfig) -> Result<bool, AppError> {
    let td = tempfile::tempdir()?;
    let repo = Repository::init(td.path())?;
    let mut remote = repo.remote_anonymous(url)?;
    let callbacks = build_callbacks(config);
    remote.connect_auth(Direction::Fetch, Some(callbacks), None)?;
    let list = remote.list()?;
    let has_content = !list.is_empty();
    remote.disconnect()?;
    Ok(has_content)
}

/// Clone remote into data_dir (must not already be a git repo).
fn clone_into(url: &str, data_dir: &Path, config: &AppConfig) -> Result<Repository, AppError> {
    let callbacks = build_callbacks(config);
    let mut fetch_opts = FetchOptions::new();
    fetch_opts.remote_callbacks(callbacks);

    let mut builder = RepoBuilder::new();
    builder.fetch_options(fetch_opts);
    Ok(builder.clone(url, data_dir)?)
}

/// Set up or verify remote, optionally cloning if the data dir is empty.
/// Returns what action was taken.
pub fn setup_remote(
    data_dir: &Path,
    config: &AppConfig,
) -> Result<SetupResult, AppError> {
    let url = config
        .remote_url
        .as_deref()
        .ok_or(AppError::GitRemoteNotConfigured)?;

    // Verify connectivity and check if remote has content
    let remote_has_content = verify_remote_connectivity(url, config)?;

    if data_dir.join(".git").exists() {
        // Already a git repo: just update remote URL
        let repo = Repository::open(data_dir)?;
        ensure_remote(&repo, url)?;
        return Ok(SetupResult::Configured);
    }

    // No local git repo yet
    let data_is_empty = !data_dir.exists()
        || std::fs::read_dir(data_dir)
            .map(|mut d| d.next().is_none())
            .unwrap_or(true);

    if remote_has_content && data_is_empty {
        // Clone the remote repo into data_dir
        clone_into(url, data_dir, config)?;
        return Ok(SetupResult::Cloned);
    }

    // Local has data or remote is empty: init locally, set remote
    let repo = ensure_repo(data_dir)?;
    ensure_remote(&repo, url)?;
    Ok(SetupResult::Initialized)
}

/// Fetch from origin and fast-forward if possible.
/// Returns "up-to-date", "updated", or "ahead" (local has unpushed commits).
pub fn fetch_and_pull(data_dir: &Path, config: &AppConfig) -> Result<String, AppError> {
    if !data_dir.join(".git").exists() {
        return Ok("no-repo".to_string());
    }

    let repo = Repository::open(data_dir)?;

    // Determine current branch name (default to "main")
    let branch_name = repo
        .head()
        .ok()
        .and_then(|h| h.shorthand().map(|s| s.to_string()))
        .unwrap_or_else(|| "main".to_string());

    // Fetch from origin
    let callbacks = build_callbacks(config);
    let mut fetch_opts = FetchOptions::new();
    fetch_opts.remote_callbacks(callbacks);

    let mut remote = match repo.find_remote("origin") {
        Ok(r) => r,
        Err(_) => return Ok("no-remote".to_string()),
    };

    remote.fetch(&[&branch_name], Some(&mut fetch_opts), None)?;

    // Find FETCH_HEAD
    let fetch_head = match repo.find_reference("FETCH_HEAD") {
        Ok(r) => r,
        Err(_) => return Ok("up-to-date".to_string()),
    };
    let fetch_commit = repo.reference_to_annotated_commit(&fetch_head)?;

    let (analysis, _) = repo.merge_analysis(&[&fetch_commit])?;

    if analysis.is_up_to_date() {
        return Ok("up-to-date".to_string());
    }

    if analysis.is_fast_forward() {
        let refname = format!("refs/heads/{}", branch_name);
        let mut reference = repo.find_reference(&refname)?;
        reference.set_target(fetch_commit.id(), "fetch: fast-forward")?;
        repo.set_head(&refname)?;
        repo.checkout_head(Some(git2::build::CheckoutBuilder::default().force()))?;
        return Ok("updated".to_string());
    }

    // Local is ahead or diverged
    Ok("ahead".to_string())
}

/// Stage all JSON files, commit, and push to origin.
/// Returns the short commit hash, or "nothing-to-commit" if tree is clean.
pub fn commit_and_push(data_dir: &Path, config: &AppConfig) -> Result<String, AppError> {
    let remote_url = config
        .remote_url
        .as_deref()
        .ok_or(AppError::GitRemoteNotConfigured)?;

    let repo = ensure_repo(data_dir)?;

    let mut index = repo.index()?;
    index.add_all(["*.json", ".gitignore"].iter(), IndexAddOption::DEFAULT, None)?;
    index.write()?;

    let tree_oid = index.write_tree()?;

    let head_commit = get_head_commit(&repo);
    if let Some(ref parent) = head_commit {
        if parent.tree_id() == tree_oid {
            return Ok("nothing-to-commit".to_string());
        }
    }

    let sig = Signature::now("everyday-todo", "everyday-todo@local")?;
    let tree = repo.find_tree(tree_oid)?;
    let now = chrono::Local::now().format("%Y-%m-%d %H:%M");
    let message = format!("chore: save todos {}", now);

    let parents: Vec<&git2::Commit<'_>> = head_commit.iter().collect();
    let oid = repo.commit(Some("HEAD"), &sig, &sig, &message, &tree, &parents)?;

    let short_hash = oid.to_string()[..8].to_string();

    ensure_remote(&repo, remote_url)?;

    let callbacks = build_callbacks(config);
    let mut push_opts = PushOptions::new();
    push_opts.remote_callbacks(callbacks);

    let branch_name = repo
        .head()
        .ok()
        .and_then(|h| h.shorthand().map(|s| s.to_string()))
        .unwrap_or_else(|| "main".to_string());

    let mut remote = repo.find_remote("origin")?;
    remote.push(
        &[&format!("refs/heads/{0}:refs/heads/{0}", branch_name)],
        Some(&mut push_opts),
    )?;

    Ok(short_hash)
}

pub(crate) fn ensure_remote(repo: &Repository, url: &str) -> Result<(), AppError> {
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
pub fn get_status(
    data_dir: &Path,
    config: &AppConfig,
) -> Result<crate::storage::models::GitStatus, AppError> {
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
    let last_commit = get_head_commit(&repo).map(|c| {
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
        ensure_repo(dir.path()).unwrap();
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

        let year_dir = data_dir.join("2026").join("04");
        std::fs::create_dir_all(&year_dir).unwrap();
        std::fs::write(
            year_dir.join("01.json"),
            r#"{"date":"2026-04-01","version":1,"items":[]}"#,
        )
        .unwrap();

        let repo = ensure_repo(data_dir).unwrap();
        let mut index = repo.index().unwrap();
        index
            .add_all(["*.json"].iter(), IndexAddOption::DEFAULT, None)
            .unwrap();
        index.write().unwrap();
        let tree_oid = index.write_tree().unwrap();
        let sig = Signature::now("test", "test@test.com").unwrap();
        let tree = repo.find_tree(tree_oid).unwrap();
        let oid = repo
            .commit(Some("HEAD"), &sig, &sig, "test commit", &tree, &[])
            .unwrap();

        assert!(!oid.is_zero());
        let head = repo.head().unwrap().peel_to_commit().unwrap();
        assert_eq!(head.id(), oid);
    }

    #[test]
    fn test_commit_nothing_to_commit() {
        let dir = tempdir().unwrap();
        let data_dir = dir.path();

        let repo = ensure_repo(data_dir).unwrap();
        let sig = Signature::now("test", "test@test.com").unwrap();
        let mut index = repo.index().unwrap();
        index
            .add_path(std::path::Path::new(".gitignore"))
            .unwrap();
        index.write().unwrap();
        let tree_oid = index.write_tree().unwrap();
        let tree = repo.find_tree(tree_oid).unwrap();
        repo.commit(Some("HEAD"), &sig, &sig, "initial", &tree, &[])
            .unwrap();

        let repo2 = Repository::open(data_dir).unwrap();
        let mut index2 = repo2.index().unwrap();
        index2
            .add_all(
                ["*.json", ".gitignore"].iter(),
                IndexAddOption::DEFAULT,
                None,
            )
            .unwrap();
        index2.write().unwrap();
        let tree_oid2 = index2.write_tree().unwrap();
        let head_commit = repo2.head().ok().and_then(|h| h.peel_to_commit().ok());

        if let Some(parent) = head_commit {
            assert_eq!(
                parent.tree_id(),
                tree_oid2,
                "Trees should be equal when nothing changed"
            );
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

    #[test]
    fn test_fetch_and_pull_no_repo() {
        let dir = tempdir().unwrap();
        let config = AppConfig::default();
        let result = fetch_and_pull(dir.path(), &config).unwrap();
        assert_eq!(result, "no-repo");
    }

    #[test]
    fn test_fetch_and_pull_no_remote() {
        let dir = tempdir().unwrap();
        ensure_repo(dir.path()).unwrap();
        let config = AppConfig::default();
        let result = fetch_and_pull(dir.path(), &config).unwrap();
        assert_eq!(result, "no-remote");
    }
}
