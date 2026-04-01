import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Folder,
  Key,
  Lock,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { tauriApi } from "@/lib/tauri";
import type { AuthMode, GitStatus, SetupResult, StorageInfo } from "@/types";

interface SettingsViewProps {
  onBack: () => void;
}

export function SettingsView({ onBack }: SettingsViewProps) {
  const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null);
  const [gitStatus, setGitStatus] = useState<GitStatus | null>(null);

  // Git form state
  const [remoteUrl, setRemoteUrl] = useState("");
  const [authMode, setAuthMode] = useState<AuthMode>("ssh-agent");
  const [httpsToken, setHttpsToken] = useState("");
  const [httpsUsername, setHttpsUsername] = useState("");

  // UI state
  const [isConnecting, setIsConnecting] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [connectResult, setConnectResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [pullResult, setPullResult] = useState<string | null>(null);

  useEffect(() => {
    tauriApi.getStorageInfo().then(setStorageInfo).catch(console.error);
    tauriApi.getGitStatus().then((s) => {
      setGitStatus(s);
      if (s.remoteUrl) setRemoteUrl(s.remoteUrl);
    }).catch(console.error);
  }, []);

  const handleConnect = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!remoteUrl.trim()) return;

    setIsConnecting(true);
    setConnectResult(null);
    try {
      const result: SetupResult = await tauriApi.configureGitRemote({
        remoteUrl: remoteUrl.trim(),
        authMode,
        httpsToken: authMode === "https-token" ? httpsToken : undefined,
        httpsUsername: authMode === "https-token" ? httpsUsername : undefined,
      });
      const messages: Record<SetupResult, string> = {
        cloned: "Repository cloned successfully",
        initialized: "Local repo initialized and remote configured",
        configured: "Remote URL updated",
      };
      setConnectResult({ ok: true, message: messages[result] });
      const updated = await tauriApi.getGitStatus();
      setGitStatus(updated);
    } catch (err) {
      setConnectResult({ ok: false, message: String(err) });
    } finally {
      setIsConnecting(false);
    }
  };

  const handlePull = async () => {
    setIsPulling(true);
    setPullResult(null);
    try {
      const result = await tauriApi.pullFromRemote();
      const labels: Record<string, string> = {
        "up-to-date": "Already up to date",
        updated: "Pulled latest changes from remote",
        ahead: "Local is ahead of remote (will push on next save)",
        "no-repo": "No local repository found",
        "no-remote": "No remote configured",
      };
      setPullResult(labels[result] ?? result);
    } catch (err) {
      setPullResult(`Error: ${String(err)}`);
    } finally {
      setIsPulling(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div
        data-tauri-drag-region
        className="flex items-center gap-3 px-4 pt-4 pb-3 flex-shrink-0"
      >
        <button
          onClick={onBack}
          className="w-7 h-7 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-all"
        >
          <ArrowLeft size={16} />
        </button>
        <span className="text-sm font-semibold text-white/80" data-tauri-drag-region>
          Settings
        </span>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-4 flex flex-col gap-5">
        {/* Storage paths */}
        <section>
          <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">
            Storage
          </h3>
          <div className="bg-white/5 rounded-xl border border-white/10 divide-y divide-white/5">
            <PathRow
              icon={<Folder size={13} />}
              label="Data"
              value={storageInfo?.dataDir ?? "Loading..."}
            />
            <PathRow
              icon={<Key size={13} />}
              label="Config"
              value={storageInfo?.configDir ?? "Loading..."}
            />
          </div>
        </section>

        {/* Git status */}
        {gitStatus && (
          <section>
            <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">
              Sync Status
            </h3>
            <div className="bg-white/5 rounded-xl border border-white/10 px-3 py-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-white/50">Remote</span>
                <span
                  className="text-xs text-white/80 truncate max-w-[200px]"
                  title={gitStatus.remoteUrl ?? ""}
                >
                  {gitStatus.remoteUrl ?? "Not configured"}
                </span>
              </div>
              {gitStatus.lastCommit && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-white/50">Last commit</span>
                  <span className="text-xs text-white/60 font-mono">
                    {gitStatus.lastCommit}
                  </span>
                </div>
              )}
              {gitStatus.isConfigured && (
                <div className="flex items-center justify-between mt-1 pt-2 border-t border-white/5">
                  <span className="text-xs text-white/40">
                    {pullResult ?? "Auto-syncs every 5 minutes"}
                  </span>
                  <button
                    onClick={handlePull}
                    disabled={isPulling}
                    className={cn(
                      "flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg transition-all",
                      isPulling
                        ? "text-white/20 cursor-not-allowed"
                        : "text-indigo-400 hover:text-indigo-300 hover:bg-indigo-400/10"
                    )}
                  >
                    {isPulling ? (
                      <Loader2 size={11} className="animate-spin" />
                    ) : (
                      <RefreshCw size={11} />
                    )}
                    Pull now
                  </button>
                </div>
              )}
            </div>
          </section>
        )}

        {/* Git remote config form */}
        <section>
          <h3 className="text-xs font-semibold text-white/40 uppercase tracking-wider mb-2">
            Git Repository
          </h3>
          <form onSubmit={handleConnect} className="flex flex-col gap-3">
            {/* Remote URL */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-white/60">Remote URL</label>
              <input
                type="text"
                value={remoteUrl}
                onChange={(e) => setRemoteUrl(e.target.value)}
                placeholder="git@github.com:user/todos-data.git"
                className={cn(
                  "bg-white/5 text-white text-sm rounded-xl px-3 py-2.5",
                  "border border-white/10 focus:border-indigo-400/60 focus:bg-white/8",
                  "outline-none transition-all placeholder-white/20"
                )}
              />
              <p className="text-xs text-white/30">
                Create an empty private repo and paste its URL. The app will
                clone it or initialize a local repo and connect it.
              </p>
            </div>

            {/* Auth mode */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-white/60">Authentication</label>
              <div className="grid grid-cols-2 gap-2">
                <AuthModeButton
                  selected={authMode === "ssh-agent"}
                  onClick={() => setAuthMode("ssh-agent")}
                  icon={<Key size={13} />}
                  label="SSH Agent"
                />
                <AuthModeButton
                  selected={authMode === "https-token"}
                  onClick={() => setAuthMode("https-token")}
                  icon={<Lock size={13} />}
                  label="HTTPS Token"
                />
              </div>
            </div>

            {/* HTTPS credentials */}
            {authMode === "https-token" && (
              <div className="flex flex-col gap-2 pl-1">
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-white/50">Username</label>
                  <input
                    type="text"
                    value={httpsUsername}
                    onChange={(e) => setHttpsUsername(e.target.value)}
                    placeholder="github-username"
                    className={cn(
                      "bg-white/5 text-white text-sm rounded-xl px-3 py-2",
                      "border border-white/10 focus:border-indigo-400/60 outline-none transition-all placeholder-white/20"
                    )}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="text-xs text-white/50">
                    Personal Access Token
                  </label>
                  <input
                    type="password"
                    value={httpsToken}
                    onChange={(e) => setHttpsToken(e.target.value)}
                    placeholder="ghp_xxxxxxxxxxxx"
                    className={cn(
                      "bg-white/5 text-white text-sm rounded-xl px-3 py-2",
                      "border border-white/10 focus:border-indigo-400/60 outline-none transition-all placeholder-white/20"
                    )}
                  />
                </div>
              </div>
            )}

            {/* Result message */}
            {connectResult && (
              <div
                className={cn(
                  "flex items-start gap-2 rounded-xl px-3 py-2.5 text-xs",
                  connectResult.ok
                    ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-400"
                    : "bg-red-500/10 border border-red-500/20 text-red-400"
                )}
              >
                {connectResult.ok ? (
                  <CheckCircle2 size={13} className="mt-0.5 flex-shrink-0" />
                ) : (
                  <AlertCircle size={13} className="mt-0.5 flex-shrink-0" />
                )}
                <span>{connectResult.message}</span>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={!remoteUrl.trim() || isConnecting}
              className={cn(
                "w-full py-2.5 rounded-xl text-sm font-medium transition-all",
                "bg-indigo-500 hover:bg-indigo-400 text-white",
                "disabled:opacity-40 disabled:cursor-not-allowed",
                "shadow-lg shadow-indigo-500/20 flex items-center justify-center gap-2"
              )}
            >
              {isConnecting && <Loader2 size={14} className="animate-spin" />}
              {isConnecting ? "Connecting..." : "Connect & Verify"}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

function PathRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-2.5 px-3 py-2.5">
      <span className="text-white/30 mt-0.5 flex-shrink-0">{icon}</span>
      <div className="flex flex-col gap-0.5 min-w-0">
        <span className="text-xs text-white/40">{label}</span>
        <span
          className="text-xs text-white/70 font-mono break-all leading-relaxed"
          title={value}
        >
          {value}
        </span>
      </div>
    </div>
  );
}

function AuthModeButton({
  selected,
  onClick,
  icon,
  label,
}: {
  selected: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition-all text-xs",
        selected
          ? "border-indigo-400/60 bg-indigo-500/10 text-white"
          : "border-white/10 text-white/50 hover:border-white/20 hover:text-white/70"
      )}
    >
      {icon}
      {label}
    </button>
  );
}
