import { useCallback, useEffect, useState } from "react";
import { tauriApi } from "@/lib/tauri";
import type { TodoItem, DailyFile } from "@/types";
import { isoNow } from "@/lib/utils";

interface UseTodosResult {
  items: TodoItem[];
  isLoading: boolean;
  addItem: (text: string) => Promise<void>;
  toggleItem: (id: string) => Promise<void>;
  editItem: (id: string, text: string) => Promise<void>;
  deleteItem: (id: string) => Promise<void>;
  reorderItems: (oldIndex: number, newIndex: number) => Promise<void>;
}

export function useTodos(
  date: string,
  onSave: () => void
): UseTodosResult {
  const [items, setItems] = useState<TodoItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Load todos when date changes
  useEffect(() => {
    setIsLoading(true);
    tauriApi
      .loadTodos(date)
      .then((file) => {
        const sorted = [...file.items].sort((a, b) => a.priority - b.priority);
        setItems(sorted);
      })
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [date]);

  const saveItems = useCallback(
    async (newItems: TodoItem[]) => {
      const file: DailyFile = {
        date,
        version: 1,
        items: newItems,
      };
      await tauriApi.saveTodos(file);
      onSave();
    },
    [date, onSave]
  );

  const addItem = useCallback(
    async (text: string) => {
      const now = isoNow();
      const newItem: TodoItem = {
        id: crypto.randomUUID(),
        text: text.trim(),
        completed: false,
        priority: items.length,
        createdAt: now,
        updatedAt: now,
      };
      const newItems = [...items, newItem];
      setItems(newItems);
      await saveItems(newItems);
    },
    [items, saveItems]
  );

  const toggleItem = useCallback(
    async (id: string) => {
      const newItems = items.map((item) =>
        item.id === id
          ? { ...item, completed: !item.completed, updatedAt: isoNow() }
          : item
      );
      setItems(newItems);
      await saveItems(newItems);
    },
    [items, saveItems]
  );

  const editItem = useCallback(
    async (id: string, text: string) => {
      const newItems = items.map((item) =>
        item.id === id
          ? { ...item, text: text.trim(), updatedAt: isoNow() }
          : item
      );
      setItems(newItems);
      await saveItems(newItems);
    },
    [items, saveItems]
  );

  const deleteItem = useCallback(
    async (id: string) => {
      const filtered = items.filter((item) => item.id !== id);
      // Reassign priorities
      const newItems = filtered.map((item, index) => ({
        ...item,
        priority: index,
      }));
      setItems(newItems);
      await saveItems(newItems);
    },
    [items, saveItems]
  );

  const reorderItems = useCallback(
    async (oldIndex: number, newIndex: number) => {
      if (oldIndex === newIndex) return;

      const newItems = [...items];
      const [moved] = newItems.splice(oldIndex, 1);
      newItems.splice(newIndex, 0, moved);

      // Reassign priorities
      const reordered = newItems.map((item, index) => ({
        ...item,
        priority: index,
        updatedAt: isoNow(),
      }));

      setItems(reordered);
      await saveItems(reordered);
    },
    [items, saveItems]
  );

  return {
    items,
    isLoading,
    addItem,
    toggleItem,
    editItem,
    deleteItem,
    reorderItems,
  };
}
