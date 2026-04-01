import { useState, useRef } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

interface TodoFormProps {
  onAdd: (text: string) => Promise<void>;
}

export function TodoForm({ onAdd }: TodoFormProps) {
  const [text, setText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await onAdd(trimmed);
      setText("");
    } finally {
      setIsSubmitting(false);
      inputRef.current?.focus();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSubmit();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex gap-2">
      <input
        ref={inputRef}
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Add a new task..."
        className={cn(
          "flex-1 bg-white/8 text-white placeholder-white/30 text-sm",
          "rounded-xl px-4 py-2.5 border border-white/15",
          "focus:outline-none focus:border-indigo-400/60 focus:bg-white/12",
          "transition-all duration-150"
        )}
        autoFocus
        disabled={isSubmitting}
      />
      <button
        type="submit"
        disabled={!text.trim() || isSubmitting}
        className={cn(
          "flex-shrink-0 w-10 h-10 rounded-xl",
          "bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 disabled:cursor-not-allowed",
          "flex items-center justify-center transition-all duration-150",
          "text-white shadow-lg shadow-indigo-500/20"
        )}
        aria-label="Add todo"
      >
        <Plus size={18} strokeWidth={2.5} />
      </button>
    </form>
  );
}
