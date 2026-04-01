import { invoke } from "@tauri-apps/api/core";
import type { DailyFile, GitStatus, StorageInfo, SetupResult } from "@/types";

export const tauriApi = {
  loadTodos: (date: string): Promise<DailyFile> =>
    invoke("load_todos", { date }),

  saveTodos: (file: DailyFile): Promise<void> =>
    invoke("save_todos", { file }),

  getDatesWithData: (): Promise<string[]> =>
    invoke("get_dates_with_data"),

  deleteDay: (date: string): Promise<void> =>
    invoke("delete_day", { date }),

  gitCommitAndPush: (): Promise<string> =>
    invoke("git_commit_and_push"),

  getGitStatus: (): Promise<GitStatus> =>
    invoke("get_git_status"),

  configureGitRemote: (params: {
    remoteUrl: string;
    authMode: string;
    httpsToken?: string;
    httpsUsername?: string;
  }): Promise<SetupResult> =>
    invoke("configure_git_remote", {
      remoteUrl: params.remoteUrl,
      authMode: params.authMode,
      httpsToken: params.httpsToken ?? null,
      httpsUsername: params.httpsUsername ?? null,
    }),

  pullFromRemote: (): Promise<string> =>
    invoke("pull_from_remote"),

  getStorageInfo: (): Promise<StorageInfo> =>
    invoke("get_storage_info"),
};
