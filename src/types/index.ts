export interface TodoItem {
  id: string;
  text: string;
  completed: boolean;
  priority: number;
  createdAt: string;
  updatedAt: string;
}

export interface DailyFile {
  date: string;
  version: number;
  items: TodoItem[];
}

export type SyncStatus = "idle" | "syncing" | "success" | "error";

export interface GitStatus {
  remoteUrl: string | null;
  lastCommit: string | null;
  isDirty: boolean;
  isConfigured: boolean;
}

export type AuthMode = "ssh-agent" | "https-token";

export interface StorageInfo {
  dataDir: string;
  configDir: string;
}

export type SetupResult = "cloned" | "initialized" | "configured";
