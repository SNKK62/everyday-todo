import { useState, useRef, useEffect } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, Trash2, Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TodoItem as TodoItemType } from "@/types";

interface TodoItemProps {
  item: TodoItemType;
  onToggle: (id: string) => void;
  onEdit: (id: string, text: string) => void;
  onDelete: (id: string) => void;
}

export function TodoItem({ item, onToggle, onEdit, onDelete }: TodoItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(item.text);
  const inputRef = useRef<HTMLInputElement>(null);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  useEffect(() => {
    if (isEditing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditing]);

  const handleDoubleClick = () => {
    setEditText(item.text);
    setIsEditing(true);
  };

  const handleEditSubmit = () => {
    const trimmed = editText.trim();
    if (trimmed && trimmed !== item.text) {
      onEdit(item.id, trimmed);
    }
    setIsEditing(false);
  };

  const handleEditKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleEditSubmit();
    } else if (e.key === "Escape") {
      setEditText(item.text);
      setIsEditing(false);
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group flex items-center gap-2 rounded-xl px-3 py-2.5 transition-all duration-150",
        "bg-white/5 hover:bg-white/10 border border-white/10",
        isDragging && "opacity-50 shadow-2xl scale-105 z-50 bg-white/15",
        item.completed && "opacity-60"
      )}
    >
      {/* Drag handle */}
      <button
        {...attributes}
        {...listeners}
        className="flex-shrink-0 cursor-grab active:cursor-grabbing text-white/30 hover:text-white/70 transition-colors touch-none"
        aria-label="Drag to reorder"
      >
        <GripVertical size={16} />
      </button>

      {/* Checkbox */}
      <button
        onClick={() => onToggle(item.id)}
        className={cn(
          "flex-shrink-0 w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all duration-150",
          item.completed
            ? "bg-indigo-500 border-indigo-500"
            : "border-white/30 hover:border-indigo-400"
        )}
        aria-label={item.completed ? "Mark incomplete" : "Mark complete"}
      >
        {item.completed && <Check size={12} strokeWidth={3} className="text-white" />}
      </button>

      {/* Text / Edit input */}
      {isEditing ? (
        <input
          ref={inputRef}
          value={editText}
          onChange={(e) => setEditText(e.target.value)}
          onBlur={handleEditSubmit}
          onKeyDown={handleEditKeyDown}
          className="flex-1 bg-white/10 text-white text-sm rounded-lg px-2 py-1 outline-none border border-indigo-400/60 focus:border-indigo-400"
        />
      ) : (
        <span
          onDoubleClick={handleDoubleClick}
          className={cn(
            "flex-1 text-sm text-white/90 cursor-text select-none leading-relaxed",
            item.completed && "line-through text-white/40"
          )}
          title="Double-click to edit"
        >
          {item.text}
        </span>
      )}

      {/* Delete button */}
      <button
        onClick={() => onDelete(item.id)}
        className="flex-shrink-0 opacity-0 group-hover:opacity-100 text-white/40 hover:text-red-400 transition-all duration-150"
        aria-label="Delete todo"
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}
