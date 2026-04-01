import { Cloud, CloudOff, Loader2, CheckCircle2, AlertCircle, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SyncStatus } from "@/types";

interface StatusBarProps {
  status: SyncStatus;
  lastCommit: string | null;
  errorMessage: string | null;
  isConfigured: boolean;
  onSyncNow: () => void;
  onOpenSettings: () => void;
}

export function StatusBar({
  status,
  lastCommit,
  errorMessage,
  isConfigured,
  onSyncNow,
  onOpenSettings,
}: StatusBarProps) {
  if (!isConfigured) {
    return (
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-1.5 text-amber-400/80">
          <CloudOff size={13} />
          <span className="text-xs">Git not configured</span>
        </div>
        <button
          onClick={onOpenSettings}
          className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
        >
          Set up →
        </button>
      </div>
    );
  }

  const icons: Record<SyncStatus, React.ReactNode> = {
    idle: <Cloud size={13} className="text-white/40" />,
    syncing: <Loader2 size={13} className="text-indigo-400 animate-spin" />,
    success: <CheckCircle2 size={13} className="text-emerald-400" />,
    error: <AlertCircle size={13} className="text-red-400" />,
  };

  const labels: Record<SyncStatus, string> = {
    idle: lastCommit ? `Last sync: ${lastCommit}` : "Waiting to sync",
    syncing: "Syncing...",
    success: "Synced",
    error: errorMessage ?? "Sync error",
  };

  const colors: Record<SyncStatus, string> = {
    idle: "text-white/40",
    syncing: "text-indigo-400",
    success: "text-emerald-400",
    error: "text-red-400",
  };

  return (
    <div className="flex items-center justify-between px-1">
      <div className={cn("flex items-center gap-1.5", colors[status])}>
        {icons[status]}
        <span className="text-xs truncate max-w-[200px]" title={labels[status]}>
          {labels[status]}
        </span>
      </div>

      <button
        onClick={onSyncNow}
        disabled={status === "syncing"}
        className={cn(
          "flex items-center gap-1 text-xs transition-all duration-150",
          status === "syncing"
            ? "text-white/20 cursor-not-allowed"
            : "text-white/40 hover:text-white/80"
        )}
        title="Sync now"
      >
        <RefreshCw size={12} />
        <span>Sync</span>
      </button>
    </div>
  );
}
