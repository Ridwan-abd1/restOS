"use client";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import type { Branch } from "./types";
import {
  getBranches,
  getActiveBranchId,
  setActiveBranchId,
  createBranch as _createBranch,
  updateBranch as _updateBranch,
  deleteBranch as _deleteBranch,
  ensureDefaultBranch,
} from "./store";

function subscribe(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("branch-changed", callback);
  window.addEventListener("branches-changed", callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener("branch-changed", callback);
    window.removeEventListener("branches-changed", callback);
    window.removeEventListener("storage", callback);
  };
}

// Server snapshot — stable empty state. Matches what SSR renders.
const SERVER_SNAPSHOT = "{}";

function getSnapshot(): string {
  const branches = getBranches();
  const activeId = getActiveBranchId();
  return JSON.stringify({ branches, activeId });
}

type State = {
  branches: Branch[];
  activeId: string | null;
  activeBranch: Branch | null;
};

function useBranchState(): State {
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
  try {
    const parsed = JSON.parse(raw) as { branches?: Branch[]; activeId?: string | null };
    const branches = parsed.branches ?? [];
    const activeId = parsed.activeId ?? null;
    return {
      branches,
      activeId,
      activeBranch: branches.find((b) => b.id === activeId) ?? null,
    };
  } catch {
    return { branches: [], activeId: null, activeBranch: null };
  }
}

export function useBranch() {
  const { branches, activeId, activeBranch } = useBranchState();

  // Ensure default branch exists on first mount (client only, once per app lifetime).
  useEffect(() => {
    try {
      ensureDefaultBranch();
    } catch (e) {
      console.error("[branches] bootstrap failed:", e);
    }
  }, []);

  const switchBranch = useCallback((id: string) => {
    if (id === getActiveBranchId()) return;
    setActiveBranchId(id);
    // Reload so every page reads with the new scope. Clean and predictable.
    window.location.reload();
  }, []);

  const create = useCallback(
    (input: Parameters<typeof _createBranch>[0]) => _createBranch(input),
    []
  );
  const update = useCallback(
    (id: string, patch: Parameters<typeof _updateBranch>[1]) => _updateBranch(id, patch),
    []
  );
  const remove = useCallback((id: string) => _deleteBranch(id), []);

  return { branches, activeBranch, activeId, switchBranch, create, update, remove };
}