import type { Branch } from "./types";

const BRANCHES_KEY = "resto_branches";
const ACTIVE_BRANCH_KEY = "resto_active_branch";
const MIGRATION_FLAG = "resto_branches_migrated";

// Every key in this list is scoped per-branch.
// These are the EXACT localStorage key names used across the codebase.
// Add new ones here when you add new data types.
export const BRANCH_SCOPED_KEYS = [
  // lib/storage.ts
  "suppliers",
  "ingredients",
  "purchases",
  "orders",
  "menuItems",
  "fixedCosts",
  "inventoryDeductions",
  // lib/staff/store.ts
  "staffMembers",
  "staffSession",
  "staffFails",
  "staffSettings",
  "staffRecovery",
  "activityLog",
  // lib/currency.ts — per-branch (each branch can display its own currency)
  "currencySettings",
  // lib/loans.ts 
  "loans",
  // lib/intel/data.ts
  "intelSettings",
  "stockCounts",
  // settings.txt
  "restaurantSettings",
  "availabilityEvents",
] as const;

export type BranchScopedKey = typeof BRANCH_SCOPED_KEYS[number];

function genId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `br_${crypto.randomUUID()}`;
  }
  return `br_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

// ─── Read / write branches list ──────────────────────────────

export function getBranches(): Branch[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(BRANCHES_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Branch[];
  } catch {
    return [];
  }
}

function saveBranches(branches: Branch[]): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(BRANCHES_KEY, JSON.stringify(branches));
}

export function getActiveBranchId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ACTIVE_BRANCH_KEY);
}

export function setActiveBranchId(id: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(ACTIVE_BRANCH_KEY, id);
  window.dispatchEvent(new Event("branch-changed"));
}

export function getActiveBranch(): Branch | null {
  const id = getActiveBranchId();
  if (!id) return null;
  return getBranches().find((b) => b.id === id) ?? null;
}

// ─── CRUD ────────────────────────────────────────────────────

export function createBranch(input: {
  name: string;
  address?: string;
  phone?: string;
  timezone?: string;
}): Branch {
  const now = new Date().toISOString();
  const branch: Branch = {
    id: genId(),
    name: input.name.trim(),
    address: input.address?.trim() ?? "",
    phone: input.phone?.trim() ?? "",
    timezone: input.timezone?.trim() || "Africa/Kigali",
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };
  saveBranches([...getBranches(), branch]);
  window.dispatchEvent(new Event("branches-changed"));
  return branch;
}

export function updateBranch(
  id: string,
  patch: Partial<Omit<Branch, "id" | "createdAt">>
): Branch | null {
  const branches = getBranches();
  const idx = branches.findIndex((b) => b.id === id);
  if (idx === -1) return null;
  const updated: Branch = {
    ...branches[idx],
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  branches[idx] = updated;
  saveBranches(branches);
  window.dispatchEvent(new Event("branches-changed"));
  return updated;
}

export function deleteBranch(id: string): void {
  // Soft-delete only. Data stays in localStorage; restore from /branches.
  updateBranch(id, { isActive: false });
  if (getActiveBranchId() === id) {
    const next = getBranches().find((b) => b.isActive);
    if (next) setActiveBranchId(next.id);
  }
}

/** Permanently remove a branch's scoped data. Not wired to UI — use from console if needed. */
export function purgeBranchData(id: string): void {
  if (typeof window === "undefined") return;
  for (const key of BRANCH_SCOPED_KEYS) {
    localStorage.removeItem(`branch:${id}:${key}`);
  }
}

// ─── THE HELPER FOR STORAGE.TS ───────────────────────────────
/**
 * Prefix a storage key with the active branch.
 * Falls back to the raw key if no branch is active (SSR, or before bootstrap).
 */
export function scopedKey(key: string): string {
  const branchId = getActiveBranchId();
  if (!branchId) return key;
  return `branch:${branchId}:${key}`;
}

// ─── Bootstrap: create default branch on first boot ──────────

let _bootstrapped = false;

export function ensureDefaultBranch(): Branch {
  if (typeof window === "undefined") {
    throw new Error("ensureDefaultBranch() must run on the client");
  }

  const existing = getBranches();
  if (existing.length > 0) {
    const active = getActiveBranch();
    if (active) {
      _bootstrapped = true;
      return active;
    }
    const firstActive = existing.find((b) => b.isActive) ?? existing[0];
    setActiveBranchId(firstActive.id);
    _bootstrapped = true;
    return firstActive;
  }

  // First-time setup — create the default branch and migrate legacy unscoped data
  const branch = createBranch({ name: "Main Branch", timezone: "Africa/Kigali" });

  if (!localStorage.getItem(MIGRATION_FLAG)) {
    for (const key of BRANCH_SCOPED_KEYS) {
      const legacy = localStorage.getItem(key);
      if (legacy !== null) {
        localStorage.setItem(`branch:${branch.id}:${key}`, legacy);
        localStorage.removeItem(key);
      }
    }
    localStorage.setItem(MIGRATION_FLAG, "1");
  }

  setActiveBranchId(branch.id);
  _bootstrapped = true;
  return branch;
}

export function isBootstrapped(): boolean {
  return _bootstrapped;
}

// ─── MODULE-LEVEL BOOTSTRAP ─────────────────────────────────
// Runs once on first client import, BEFORE any hook or component reads storage.
// This guarantees getActiveBranchId() is set when lib/currency.ts,
// lib/storage.ts, etc. read their scoped keys during the first render.
if (typeof window !== "undefined" && !_bootstrapped) {
  try {
    ensureDefaultBranch();
  } catch (e) {
    console.error("[branches] bootstrap failed:", e);
  }
}