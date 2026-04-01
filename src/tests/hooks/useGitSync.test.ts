import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { invoke } from "@tauri-apps/api/core";
import { useGitSync } from "@/hooks/useGitSync";

const mockInvoke = vi.mocked(invoke);

describe("useGitSync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  it("starts with idle status", () => {
    const { result } = renderHook(() => useGitSync());
    expect(result.current.status).toBe("idle");
    expect(result.current.lastCommit).toBeNull();
    expect(result.current.errorMessage).toBeNull();
  });

  it("transitions to syncing then success", async () => {
    mockInvoke.mockResolvedValueOnce("abc123ef");

    const { result } = renderHook(() => useGitSync());

    act(() => {
      result.current.syncNow();
    });

    expect(result.current.status).toBe("syncing");

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.status).toBe("success");
    expect(result.current.lastCommit).toBe("abc123ef");
  });

  it("transitions to error on failure", async () => {
    mockInvoke.mockRejectedValueOnce(new Error("push failed: auth error"));

    const { result } = renderHook(() => useGitSync());

    await act(async () => {
      await result.current.syncNow();
    });

    expect(result.current.status).toBe("error");
    expect(result.current.errorMessage).toContain("push failed");
  });

  it("debounces rapid sync calls", async () => {
    mockInvoke.mockResolvedValue("deadbeef");

    const { result } = renderHook(() => useGitSync());

    // Call sync 5 times rapidly
    act(() => {
      result.current.sync();
      result.current.sync();
      result.current.sync();
      result.current.sync();
      result.current.sync();
    });

    // Advance timer past debounce window
    await act(async () => {
      vi.advanceTimersByTime(1000);
      await Promise.resolve();
    });

    // Only one git_commit_and_push call should have been made
    const pushCalls = mockInvoke.mock.calls.filter(
      ([cmd]) => cmd === "git_commit_and_push"
    );
    expect(pushCalls).toHaveLength(1);
  });

  it("does not update lastCommit on nothing-to-commit", async () => {
    mockInvoke.mockResolvedValueOnce("nothing-to-commit");

    const { result } = renderHook(() => useGitSync());

    await act(async () => {
      await result.current.syncNow();
    });

    expect(result.current.status).toBe("success");
    expect(result.current.lastCommit).toBeNull();
  });

  it("returns to idle after success timeout", async () => {
    mockInvoke.mockResolvedValueOnce("abc123");

    const { result } = renderHook(() => useGitSync());

    await act(async () => {
      await result.current.syncNow();
    });

    expect(result.current.status).toBe("success");

    // Advance past the 3-second timeout
    await act(async () => {
      vi.advanceTimersByTime(3100);
    });

    expect(result.current.status).toBe("idle");
  });
});
