import { useState } from "react";
import { X, GitBranch, Key, Lock } from "lucide-react";
import { cn } from "@/lib/utils";
import { tauriApi } from "@/lib/tauri";
import type { AuthMode } from "@/types";

interface SetupModalProps {
  onClose: () => void;
  onSuccess: () => void;
}

export function SetupModal({ onClose, onSuccess }: SetupModalProps) {
  const [remoteUrl, setRemoteUrl] = useState("");
  const [authMode, setAuthMode] = useState<AuthMode>("ssh-agent");
  const [httpsToken, setHttpsToken] = useState("");
  const [httpsUsername, setHttpsUsername] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!remoteUrl.trim()) return;

    setIsSubmitting(true);
    setError(null);
    try {
      await tauriApi.configureGitRemote({
        remoteUrl: remoteUrl.trim(),
        authMode,
        httpsToken: authMode === "https-token" ? httpsToken : undefined,
        httpsUsername: authMode === "https-token" ? httpsUsername : undefined,
      });
      onSuccess();
      onClose();
    } catch (err) {
      setError(String(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[#1a1a2e] border border-white/15 rounded-2xl w-full max-w-sm shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/20 flex items-center justify-center">
              <GitBranch size={16} className="text-indigo-400" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Git設定</h2>
              <p className="text-xs text-white/40">リモートリポジトリを接続します</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-white/40 hover:text-white hover:bg-white/10 transition-all"
          >
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
          {/* Remote URL */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs text-white/60 font-medium">
              リモートURL
            </label>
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
              autoFocus
            />
          </div>

          {/* Auth mode */}
          <div className="flex flex-col gap-2">
            <label className="text-xs text-white/60 font-medium">認証方法</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAuthMode("ssh-agent")}
                className={cn(
                  "flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition-all text-xs",
                  authMode === "ssh-agent"
                    ? "border-indigo-400/60 bg-indigo-500/10 text-white"
                    : "border-white/10 text-white/50 hover:border-white/20"
                )}
              >
                <Key size={13} />
                SSH Agent
              </button>
              <button
                type="button"
                onClick={() => setAuthMode("https-token")}
                className={cn(
                  "flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition-all text-xs",
                  authMode === "https-token"
                    ? "border-indigo-400/60 bg-indigo-500/10 text-white"
                    : "border-white/10 text-white/50 hover:border-white/20"
                )}
              >
                <Lock size={13} />
                HTTPS Token
              </button>
            </div>
          </div>

          {/* HTTPS credentials */}
          {authMode === "https-token" && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-white/60">ユーザー名</label>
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
              <div className="flex flex-col gap-1.5">
                <label className="text-xs text-white/60">Personal Access Token</label>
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

          {/* Error */}
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-3 py-2">
              <p className="text-xs text-red-400">{error}</p>
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={!remoteUrl.trim() || isSubmitting}
            className={cn(
              "w-full py-2.5 rounded-xl text-sm font-medium transition-all duration-150",
              "bg-indigo-500 hover:bg-indigo-400 text-white",
              "disabled:opacity-40 disabled:cursor-not-allowed",
              "shadow-lg shadow-indigo-500/20"
            )}
          >
            {isSubmitting ? "設定中..." : "接続する"}
          </button>
        </form>
      </div>
    </div>
  );
}
