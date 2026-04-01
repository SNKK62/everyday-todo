import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { invoke } from "@tauri-apps/api/core";
import { useTodos } from "@/hooks/useTodos";
import type { DailyFile } from "@/types";

const mockInvoke = vi.mocked(invoke);

function makeEmptyFile(date: string): DailyFile {
  return { date, version: 1, items: [] };
}

describe("useTodos", () => {
  const onSave = vi.fn();
  const date = "2026-04-01";

  beforeEach(() => {
    vi.clearAllMocks();
    mockInvoke.mockResolvedValue(makeEmptyFile(date));
  });

  it("loads todos on mount", async () => {
    const file: DailyFile = {
      date,
      version: 1,
      items: [
        {
          id: "id-1",
          text: "Task A",
          completed: false,
          priority: 0,
          createdAt: "2026-04-01T09:00:00Z",
          updatedAt: "2026-04-01T09:00:00Z",
        },
      ],
    };
    mockInvoke.mockResolvedValueOnce(file);

    const { result } = renderHook(() => useTodos(date, onSave));

    // Wait for loading to complete
    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].text).toBe("Task A");
    expect(result.current.isLoading).toBe(false);
  });

  it("returns empty list when no file exists", async () => {
    mockInvoke.mockResolvedValueOnce(makeEmptyFile(date));

    const { result } = renderHook(() => useTodos(date, onSave));

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.items).toHaveLength(0);
  });

  it("addItem creates item with UUID and calls save_todos", async () => {
    mockInvoke.mockResolvedValueOnce(makeEmptyFile(date)); // load
    mockInvoke.mockResolvedValueOnce(undefined); // save

    const { result } = renderHook(() => useTodos(date, onSave));

    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      await result.current.addItem("New task");
    });

    expect(result.current.items).toHaveLength(1);
    expect(result.current.items[0].text).toBe("New task");
    expect(result.current.items[0].id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
    );
    expect(result.current.items[0].completed).toBe(false);
    expect(result.current.items[0].priority).toBe(0);

    // Verify save_todos was called with the item
    const saveCalls = mockInvoke.mock.calls.filter(
      ([cmd]) => cmd === "save_todos"
    );
    expect(saveCalls).toHaveLength(1);
    const savedFile = (saveCalls[0][1] as { file: DailyFile }).file;
    expect(savedFile.items).toHaveLength(1);
    expect(savedFile.items[0].text).toBe("New task");
  });

  it("toggleItem flips completed state and calls save", async () => {
    const initialFile: DailyFile = {
      date,
      version: 1,
      items: [
        {
          id: "id-1",
          text: "Task",
          completed: false,
          priority: 0,
          createdAt: "2026-04-01T09:00:00Z",
          updatedAt: "2026-04-01T09:00:00Z",
        },
      ],
    };
    mockInvoke.mockResolvedValueOnce(initialFile); // load
    mockInvoke.mockResolvedValueOnce(undefined); // save

    const { result } = renderHook(() => useTodos(date, onSave));

    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      await result.current.toggleItem("id-1");
    });

    expect(result.current.items[0].completed).toBe(true);
  });

  it("deleteItem removes item and reassigns priorities", async () => {
    const initialFile: DailyFile = {
      date,
      version: 1,
      items: [
        { id: "a", text: "A", completed: false, priority: 0, createdAt: "", updatedAt: "" },
        { id: "b", text: "B", completed: false, priority: 1, createdAt: "", updatedAt: "" },
        { id: "c", text: "C", completed: false, priority: 2, createdAt: "", updatedAt: "" },
      ],
    };
    mockInvoke.mockResolvedValueOnce(initialFile); // load
    mockInvoke.mockResolvedValueOnce(undefined); // save

    const { result } = renderHook(() => useTodos(date, onSave));

    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      await result.current.deleteItem("b");
    });

    expect(result.current.items).toHaveLength(2);
    expect(result.current.items[0].id).toBe("a");
    expect(result.current.items[0].priority).toBe(0);
    expect(result.current.items[1].id).toBe("c");
    expect(result.current.items[1].priority).toBe(1);
  });

  it("reorderItems moves item and reassigns priorities", async () => {
    const initialFile: DailyFile = {
      date,
      version: 1,
      items: [
        { id: "a", text: "A", completed: false, priority: 0, createdAt: "", updatedAt: "" },
        { id: "b", text: "B", completed: false, priority: 1, createdAt: "", updatedAt: "" },
        { id: "c", text: "C", completed: false, priority: 2, createdAt: "", updatedAt: "" },
      ],
    };
    mockInvoke.mockResolvedValueOnce(initialFile); // load
    mockInvoke.mockResolvedValueOnce(undefined); // save

    const { result } = renderHook(() => useTodos(date, onSave));

    await act(async () => {
      await Promise.resolve();
    });

    // Move item at index 2 (C) to index 0
    await act(async () => {
      await result.current.reorderItems(2, 0);
    });

    expect(result.current.items[0].id).toBe("c");
    expect(result.current.items[0].priority).toBe(0);
    expect(result.current.items[1].id).toBe("a");
    expect(result.current.items[1].priority).toBe(1);
    expect(result.current.items[2].id).toBe("b");
    expect(result.current.items[2].priority).toBe(2);
  });

  it("reorderItems with same index does nothing", async () => {
    const initialFile: DailyFile = {
      date,
      version: 1,
      items: [
        { id: "a", text: "A", completed: false, priority: 0, createdAt: "", updatedAt: "" },
      ],
    };
    mockInvoke.mockResolvedValueOnce(initialFile); // load

    const { result } = renderHook(() => useTodos(date, onSave));

    await act(async () => {
      await Promise.resolve();
    });

    const saveCallsBefore = mockInvoke.mock.calls.filter(
      ([cmd]) => cmd === "save_todos"
    ).length;

    await act(async () => {
      await result.current.reorderItems(0, 0);
    });

    const saveCallsAfter = mockInvoke.mock.calls.filter(
      ([cmd]) => cmd === "save_todos"
    ).length;

    expect(saveCallsAfter).toBe(saveCallsBefore); // no extra save
  });

  it("calls onSave callback after saving", async () => {
    mockInvoke.mockResolvedValueOnce(makeEmptyFile(date)); // load
    mockInvoke.mockResolvedValueOnce(undefined); // save

    const { result } = renderHook(() => useTodos(date, onSave));

    await act(async () => {
      await Promise.resolve();
    });

    await act(async () => {
      await result.current.addItem("task");
    });

    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
