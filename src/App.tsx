import { useCallback, useEffect, useState } from "react";
import { useDate } from "@/hooks/useDate";
import { useTodos } from "@/hooks/useTodos";
import { useGitSync } from "@/hooks/useGitSync";
import { tauriApi } from "@/lib/tauri";
import { TodoList } from "@/components/TodoList";
import { TodoForm } from "@/components/TodoForm";
import { DateNavigation } from "@/components/DateNavigation";
import { StatusBar } from "@/components/StatusBar";
import { SetupModal } from "@/components/SetupModal";
import type { GitStatus } from "@/types";

export default function App() {
  const { currentDate, goToPrev, goToNext, goToToday, isToday } = useDate();
  const { status, lastCommit, errorMessage, sync, syncNow } = useGitSync();
  const [gitStatus, setGitStatus] = useState<GitStatus | null>(null);
  const [showSetup, setShowSetup] = useState(false);

  const { items, isLoading, addItem, toggleItem, editItem, deleteItem, reorderItems } =
    useTodos(currentDate, sync);

  // Load git status on mount
  useEffect(() => {
    tauriApi
      .getGitStatus()
      .then(setGitStatus)
      .catch(console.error);
  }, []);

  const handleSetupSuccess = useCallback(() => {
    tauriApi.getGitStatus().then(setGitStatus).catch(console.error);
  }, []);

  // Count for progress display
  const total = items.length;
  const completedCount = items.filter((i) => i.completed).length;
  const progress = total > 0 ? (completedCount / total) * 100 : 0;

  return (
    <div
      className="h-screen flex flex-col bg-[#0f0f1a] text-white overflow-hidden select-none"
      style={{ fontFamily: "'Inter', 'Noto Sans JP', system-ui, sans-serif" }}
    >
      {/* Title bar drag region */}
      <div
        data-tauri-drag-region
        className="flex items-center justify-between px-4 pt-4 pb-2 flex-shrink-0"
      >
        <div className="flex items-center gap-2.5" data-tauri-drag-region>
          <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-indigo-500/30">
            <span className="text-[10px] font-bold text-white leading-none">✓</span>
          </div>
          <span className="text-sm font-semibold text-white/80 tracking-tight" data-tauri-drag-region>
            everyday todo
          </span>
        </div>

        {/* Progress pill */}
        {total > 0 && (
          <div className="flex items-center gap-2 bg-white/5 px-2.5 py-1 rounded-full">
            <div className="w-20 h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="text-xs text-white/50">
              {completedCount}/{total}
            </span>
          </div>
        )}
      </div>

      {/* Date navigation */}
      <div className="px-4 py-2 flex-shrink-0">
        <DateNavigation
          date={currentDate}
          isToday={isToday}
          onPrev={goToPrev}
          onNext={goToNext}
          onToday={goToToday}
        />
      </div>

      {/* Divider */}
      <div className="mx-4 h-px bg-white/8 flex-shrink-0" />

      {/* Todo form */}
      <div className="px-4 py-3 flex-shrink-0">
        <TodoForm onAdd={addItem} />
      </div>

      {/* Todo list */}
      <div className="flex-1 overflow-y-auto px-4 pb-2">
        {isLoading ? (
          <div className="flex items-center justify-center py-10">
            <div className="w-5 h-5 border-2 border-indigo-500/50 border-t-indigo-500 rounded-full animate-spin" />
          </div>
        ) : (
          <TodoList
            items={items}
            onReorder={reorderItems}
            onToggle={toggleItem}
            onEdit={editItem}
            onDelete={deleteItem}
          />
        )}
      </div>

      {/* Status bar */}
      <div className="px-4 py-2.5 border-t border-white/8 flex-shrink-0">
        <StatusBar
          status={status}
          lastCommit={lastCommit}
          errorMessage={errorMessage}
          isConfigured={gitStatus?.isConfigured ?? false}
          onSyncNow={syncNow}
          onOpenSettings={() => setShowSetup(true)}
        />
      </div>

      {/* Setup modal */}
      {showSetup && (
        <SetupModal
          onClose={() => setShowSetup(false)}
          onSuccess={handleSetupSuccess}
        />
      )}
    </div>
  );
}
