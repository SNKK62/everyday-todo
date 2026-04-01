---
name: everyday-todo project overview
description: Architecture and key design decisions for the everyday-todo Tauri macOS app
type: project
---

Tauri 2.x macOS daily todo app with git sync.

**Why:** User wants to manage daily tasks with priority ordering, git-backed persistence per day.

**How to apply:** When modifying this project, understand the separation of concerns:
- Rust backend: file I/O, git operations, all state is in AppState (data_dir, config_dir, config)
- Frontend: React hooks (useTodos, useGitSync, useDate) drive all UI state
- Data format: YYYY/MM/DD.json under ~/.local/share/everyday-todo/data/
- Config: ~/.config/everyday-todo/config.json (remote URL, auth mode, token)

Key decisions:
- Data directory is its own separate git repo (not this source repo)
- git2 crate used (not shell subprocess) for structured errors and no PATH dependency
- Debounced sync: 800ms after save before git commit+push
- Window hides on focus loss; Cmd+Shift+T toggles visibility
- First-run setup modal appears when git remote not configured
