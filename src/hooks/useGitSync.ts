import { useCallback, useRef, useState } from "react";
import { tauriApi } from "@/lib/tauri";
import type { SyncStatus } from "@/types";

const DEBOUNCE_MS = 800;

export function useGitSync() {
  const [status, setStatus] = useState<SyncStatus>("idle");
  const [lastCommit, setLastCommit] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const sync = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    setStatus("syncing");
    setErrorMessage(null);

    timerRef.current = setTimeout(async () => {
      try {
        const result = await tauriApi.gitCommitAndPush();
        if (result !== "nothing-to-commit") {
          setLastCommit(result);
        }
        setStatus("success");
        // Return to idle after 3 seconds
        setTimeout(() => setStatus("idle"), 3000);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setErrorMessage(msg);
        setStatus("error");
      }
    }, DEBOUNCE_MS);
  }, []);

  const syncNow = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setStatus("syncing");
    setErrorMessage(null);
    try {
      const result = await tauriApi.gitCommitAndPush();
      if (result !== "nothing-to-commit") {
        setLastCommit(result);
      }
      setStatus("success");
      setTimeout(() => setStatus("idle"), 3000);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(msg);
      setStatus("error");
    }
  }, []);

  return { status, lastCommit, errorMessage, sync, syncNow };
}
