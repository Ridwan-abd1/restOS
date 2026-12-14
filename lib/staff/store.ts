/**
 * STAFF ACCOUNTS AND ACTIVITY LOG: the only file that knows where they live.
 * Today everything is stored in this browser. When a server arrives, replace
 * the read/write helpers below and the pages keep working.
 *
 * DATA IS SCOPED PER-BRANCH via scopedKey() — see lib/branches/store.ts
 */
import { storage } from "../storage";
import { formatRwf } from "../currency";
import { ACTIONS, ROLE_PERMISSIONS, type ActionId, type Permission, type Role, can as roleCan } from "./permissions";
import { scopedKey } from "../branches/store";

export interface StaffMember {
  id: string;
  name: string;
  role: Role;
  phone?: string;
  pin_hash: string;
  pin_salt: string;
  active: boolean;
  created_at: string;
  last_sign_in_at: string | null;
}

export interface StaffSession {
  staff_id: string;
  started_at: number;
  last_active: number;
}

export interface ActivityEntry {
  id: string;
  at: string;
  staff_id: string | null;
  staff_name: string;
  role: Role | "system";
  action: ActionId;
  summary: string;
  details?: string;
  target?: string;
  sensitive: boolean;
}

export interface StaffSettings {
  auto_lock_minutes: number;
}

const K = {
  members: "staffMembers",
  session: "staffSession",
  fails: "staffFails",
  settings: "staffSettings",
  recovery: "staffRecovery",
  log: "activityLog",
} as const;

export const STAFF_EVENT = "staffChange";
const LOG_CAP = 5000;
const MAX_FAILS = 5;
const LOCK_MINUTES = 5;

const read = <T,>(key: string, fallback: T): T => {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(scopedKey(key));
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const write = (key: string, value: unknown) => localStorage.setItem(scopedKey(key), JSON.stringify(value));

const notify = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(STAFF_EVENT));
};

const makeId = (p: string) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const getStaff = (): StaffMember[] => read<StaffMember[]>(K.members, []);
export const staffModeOn = () => getStaff().length > 0;
export const getSession = (): StaffSession | null => read<StaffSession | null>(K.session, null);
export const getActivity = (): ActivityEntry[] => read<ActivityEntry[]>(K.log, []);

export function currentStaff(): StaffMember | null {
  const s = getSession();
  return s ? getStaff().find((m) => m.id === s.staff_id && m.active) ?? null : null;
}

export function staffSnapshot(): string {
  if (typeof window === "undefined") return "|";
  try {
    const s = localStorage.getItem(scopedKey(K.session));
    return `${localStorage.getItem(scopedKey(K.members)) ?? ""}|${s ? (JSON.parse(s) as StaffSession).staff_id : ""}`;
  } catch {
    return "|";
  }
}

export function activitySnapshot(): string {
  if (typeof window === "undefined") return "";
  try {
    const raw = localStorage.getItem(scopedKey(K.log)) ?? "";
    return `${raw.length}:${raw.slice(-48)}`;
  } catch {
    return "";
  }
}

export const getStaffSettings = (): StaffSettings => ({ auto_lock_minutes: 15, ...read<Partial<StaffSettings>>(K.settings, {}) });

export function saveStaffSettings(patch: Partial<StaffSettings>) {
  write(K.settings, { ...getStaffSettings(), ...patch });
  notify();
}

const toHex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

export const newSalt = () => {
  const a = new Uint8Array(16);
  crypto.getRandomValues(a);
  return toHex(a.buffer);
};

export async function hashSecret(secret: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations: 100000, hash: "SHA-256" },
    key,
    256
  );
  return toHex(bits);
}

const randomPin = () => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return String(a[0] % 10000).padStart(4, "0");
};

const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function makeRecoveryCode() {
  const a = new Uint8Array(12);
  crypto.getRandomValues(a);
  const chars = [...a].map((n) => RECOVERY_ALPHABET[n % RECOVERY_ALPHABET.length]);
  return [chars.slice(0, 4), chars.slice(4, 8), chars.slice(8, 12)].map((g) => g.join("")).join("-");
}

const validPin = (pin: string) => /^\d{4}$/.test(pin);

let muted = 0;

export function withoutAudit<T>(fn: () => T): T {
  muted++;
  try {
    return fn();
  } finally {
    muted--;
  }
}

export interface LogOptions {
  details?: string;
  target?: string;
  sensitive?: boolean;
  actor?: { id: string | null; name: string; role: Role | "system" };
  at?: string;
}

export function logActivity(action: ActionId, summary: string, o: LogOptions = {}): void {
  if (typeof window === "undefined" || muted > 0) return;
  try {
    const cur = currentStaff();
    const actor =
      o.actor ??
      (cur ? { id: cur.id, name: cur.name, role: cur.role } : { id: null, name: "No staff signed in", role: "system" as const });
    const entry: ActivityEntry = {
      id: makeId("act"),
      at: o.at ?? new Date().toISOString(),
      staff_id: actor.id,
      staff_name: actor.name,
      role: actor.role,
      action,
      summary,
      details: o.details,
      target: o.target,
      sensitive: o.sensitive ?? !!ACTIONS[action].sensitive,
    };
    write(K.log, [...getActivity(), entry].slice(-LOG_CAP));
    notify();
  } catch {
    /* logging must never break the app */
  }
}

export function activityCsv(rows: ActivityEntry[]): string {
  const esc = (v: string) => `"${(v ?? "").replace(/"/g, '""')}"`;
  const head = ["Time", "Staff", "Role", "Action", "Summary", "Details", "Sensitive"].join(",");
  const body = rows.map((r) =>
    [r.at, r.staff_name, r.role, ACTIONS[r.action]?.label ?? r.action, r.summary, r.details ?? "", r.sensitive ? "yes" : "no"]
      .map(esc)
      .join(",")
  );
  return [head, ...body].join("\n");
}

export type SignInResult =
  | { ok: true; member: StaffMember }
  | { ok: false; reason: "wrong"; attemptsLeft: number }
  | { ok: false; reason: "locked"; minutes: number }
  | { ok: false; reason: "inactive" };

const actorOf = (m: StaffMember) => ({ id: m.id, name: m.name, role: m.role });

function startSession(m: StaffMember) {
  const t = Date.now();
  write(K.session, { staff_id: m.id, started_at: t, last_active: t } satisfies StaffSession);
  write(K.members, getStaff().map((x) => (x.id === m.id ? { ...x, last_sign_in_at: new Date(t).toISOString() } : x)));
}

export async function signIn(id: string, pin: string): Promise<SignInResult> {
  const m = getStaff().find((x) => x.id === id);
  if (!m || !m.active) return { ok: false, reason: "inactive" };
  const fails = read<Record<string, { count: number; until: number }>>(K.fails, {});
  const f = fails[id];
  if (f && f.until > Date.now()) return { ok: false, reason: "locked", minutes: Math.ceil((f.until - Date.now()) / 60000) };
  const good = validPin(pin) && (await hashSecret(pin, m.pin_salt)) === m.pin_hash;
  if (!good) {
    const count = (f?.count ?? 0) + 1;
    if (count >= MAX_FAILS) {
      fails[id] = { count: 0, until: Date.now() + LOCK_MINUTES * 60000 };
      write(K.fails, fails);
      logActivity("locked", `${m.name}'s account locked for ${LOCK_MINUTES} minutes after ${MAX_FAILS} wrong PINs`, { actor: actorOf(m) });
      notify();
      return { ok: false, reason: "locked", minutes: LOCK_MINUTES };
    }
    fails[id] = { count, until: 0 };
    write(K.fails, fails);
    logActivity("sign_in_failed", `Wrong PIN for ${m.name}`, {
      actor: { id: null, name: "Someone at the sign-in screen", role: "system" },
      target: m.name,
      details: `Attempt ${count} of ${MAX_FAILS}`,
    });
    return { ok: false, reason: "wrong", attemptsLeft: MAX_FAILS - count };
  }
  delete fails[id];
  write(K.fails, fails);
  startSession(m);
  logActivity("sign_in", "Signed in", { actor: actorOf(m) });
  notify();
  return { ok: true, member: m };
}

export function signOut(reason: "manual" | "idle" = "manual"): void {
  const cur = currentStaff();
  if (cur) logActivity("sign_out", reason === "idle" ? "Locked after being idle" : "Signed out", { actor: actorOf(cur) });
  if (typeof window !== "undefined") localStorage.removeItem(scopedKey(K.session));
  notify();
}

export function touch(): void {
  const s = getSession();
  if (s && Date.now() - s.last_active > 15000) write(K.session, { ...s, last_active: Date.now() });
}

export function isIdle(): boolean {
  const s = getSession();
  return !!s && Date.now() - s.last_active > getStaffSettings().auto_lock_minutes * 60000;
}

/* ---------------- accounts ---------------- */

/** First-time setup: creates the owner, switches staff accounts on and signs the owner in. */
export async function setupOwner(name: string, pin: string): Promise<{ member: StaffMember; recoveryCode: string }> {
  if (getStaff().length > 0) throw new Error("Staff accounts are already set up.");
  if (!name.trim()) throw new Error("Enter your name.");
  if (!validPin(pin)) throw new Error("The PIN must be 4 digits.");
  const salt = newSalt();
  const member: StaffMember = {
    id: makeId("stf"), name: name.trim(), role: "owner", pin_salt: salt, pin_hash: await hashSecret(pin, salt),
    active: true, created_at: new Date().toISOString(), last_sign_in_at: null,
  };
  const code = makeRecoveryCode();
  const rsalt = newSalt();
  write(K.recovery, { salt: rsalt, hash: await hashSecret(code, rsalt) });
  write(K.members, [member]);
  startSession(member);
  logActivity("staff_created", "Staff accounts switched on", { actor: actorOf(member), details: `Owner account for ${member.name}` });
  notify();
  return { member: getStaff()[0], recoveryCode: code };
}

function requireStaffManager() {
  if (!roleCan(currentStaff()?.role, "staff")) throw new Error("Only the owner can do this.");
}

export async function createStaff(input: { name: string; role: Role; phone?: string; pin?: string }): Promise<{ member: StaffMember; pin: string }> {
  requireStaffManager();
  if (!input.name.trim()) throw new Error("Enter a name.");
  if (!(input.role in ROLE_PERMISSIONS)) throw new Error("Choose a role.");
  const pin = input.pin && input.pin.length ? input.pin : randomPin();
  if (!validPin(pin)) throw new Error("The PIN must be 4 digits.");
  if (getStaff().some((m) => m.active && m.name.toLowerCase() === input.name.trim().toLowerCase())) {
    throw new Error("Someone with this name already exists. Add a letter to tell them apart, for example Sarah M.");
  }
  const salt = newSalt();
  const member: StaffMember = {
    id: makeId("stf"), name: input.name.trim(), role: input.role, phone: input.phone?.trim() || undefined,
    pin_salt: salt, pin_hash: await hashSecret(pin, salt), active: true, created_at: new Date().toISOString(), last_sign_in_at: null,
  };
  write(K.members, [...getStaff(), member]);
  logActivity("staff_created", `Added ${member.name}`, { target: member.name, details: `Role: ${member.role}` });
  notify();
  return { member, pin };
}

export function updateStaff(id: string, patch: Partial<Pick<StaffMember, "name" | "role" | "active" | "phone">>): void {
  requireStaffManager();
  const members = getStaff();
  const old = members.find((m) => m.id === id);
  if (!old) throw new Error("Staff member not found.");
  const next = { ...old, ...patch };
  const owners = members.map((m) => (m.id === id ? next : m)).filter((m) => m.active && m.role === "owner");
  if (owners.length === 0) throw new Error("There must always be at least one active owner.");
  const changes: string[] = [];
  if (patch.role && patch.role !== old.role) changes.push(`role ${old.role} → ${patch.role}`);
  if (patch.active !== undefined && patch.active !== old.active) changes.push(patch.active ? "switched on" : "switched off");
  if (patch.name && patch.name !== old.name) changes.push(`renamed from ${old.name}`);
  write(K.members, members.map((m) => (m.id === id ? next : m)));
  if (patch.active === false && getSession()?.staff_id === id) localStorage.removeItem(scopedKey(K.session));
  if (changes.length) logActivity("staff_updated", `${next.name}: ${changes.join(", ")}`, { target: next.name });
  notify();
}

export async function resetPin(id: string): Promise<string> {
  requireStaffManager();
  const m = getStaff().find((x) => x.id === id);
  if (!m) throw new Error("Staff member not found.");
  const pin = randomPin();
  const salt = newSalt();
  const hash = await hashSecret(pin, salt);
  write(K.members, getStaff().map((x) => (x.id === id ? { ...x, pin_salt: salt, pin_hash: hash } : x)));
  const fails = read<Record<string, unknown>>(K.fails, {});
  delete fails[id];
  write(K.fails, fails);
  logActivity("pin_reset", `PIN reset for ${m.name}`, { target: m.name });
  notify();
  return pin;
}

/** Checks the PIN of the person who is signed in (used before dangerous actions). */
export async function verifyCurrentPin(pin: string): Promise<boolean> {
  const m = currentStaff();
  return !!m && validPin(pin) && (await hashSecret(pin, m.pin_salt)) === m.pin_hash;
}

/** Owner forgot the PIN: the recovery code from setup lets them choose a new one. */
export async function recoverOwner(code: string, newPin: string): Promise<StaffMember> {
  if (!validPin(newPin)) throw new Error("The new PIN must be 4 digits.");
  const rec = read<{ salt: string; hash: string } | null>(K.recovery, null);
  const clean = code.trim().toUpperCase();
  if (!rec || (await hashSecret(clean, rec.salt)) !== rec.hash) {
    logActivity("sign_in_failed", "Wrong recovery code", { actor: { id: null, name: "Someone at the sign-in screen", role: "system" } });
    throw new Error("That recovery code is not right.");
  }
  const owner = getStaff().find((m) => m.active && m.role === "owner");
  if (!owner) throw new Error("No active owner account found.");
  const salt = newSalt();
  const updated = { ...owner, pin_salt: salt, pin_hash: await hashSecret(newPin, salt) };
  write(K.members, getStaff().map((m) => (m.id === owner.id ? updated : m)));
  const fails = read<Record<string, unknown>>(K.fails, {});
  delete fails[owner.id];
  write(K.fails, fails);
  startSession(updated);
  logActivity("pin_reset", `${owner.name} chose a new PIN with the recovery code`, { actor: actorOf(owner), target: owner.name });
  notify();
  return updated;
}

/** Switches staff accounts off and removes them. The activity log is kept unless asked otherwise. */
export function turnOffStaffMode(clearLog: boolean): void {
  requireStaffManager();
  const cur = currentStaff();
  if (!clearLog) logActivity("staff_updated", "Staff accounts switched off", { details: `${getStaff().length} accounts removed` });
  [K.members, K.session, K.fails, K.recovery].forEach((k) => localStorage.removeItem(scopedKey(k)));
  if (clearLog) localStorage.removeItem(scopedKey(K.log));
  if (!clearLog) {
    logActivity("staff_updated", `Staff accounts switched off by ${cur?.name ?? "the owner"}`, {
      actor: { id: null, name: cur?.name ?? "Owner", role: "system" },
    });
  }
  notify();
}

/* ---------------- automatic logging of what staff do ---------------- */

type Fn = (...a: any[]) => any; // eslint-disable-line @typescript-eslint/no-explicit-any

const AVAIL: Record<string, string> = { available: "Available", delayed: "Delayed", unavailable: "86'd" };

const money = (n: number) => formatRwf(n);

export function instrumentStorage(): void {
  if (typeof window === "undefined") return;
  const w = window as unknown as { __staffAudit?: boolean };
  if (w.__staffAudit) return;
  w.__staffAudit = true;
  const s = storage as unknown as Record<string, Fn>;
  const patch = (name: string, make: (orig: Fn) => Fn) => {
    const orig = s[name];
    if (typeof orig !== "function") return;
    s[name] = make(orig.bind(storage));
  };
  const safe = (f: () => void) => {
    try {
      f();
    } catch {
      /* never break the app because of logging */
    }
  };

  patch("saveOrder", (orig) => (order) => {
    const cur = currentStaff();
    const o = cur && !order.staff_name ? { ...order, staff_name: cur.name } : order;
    const res = orig(o);
    safe(() =>
      logActivity("order_created", `Order #${res.order_number} taken`, {
        target: `#${res.order_number}`,
        details: `${res.items.reduce((n: number, i: { quantity: number }) => n + i.quantity, 0)} items, ${res.type}, ${money(res.total)}`,
      })
    );
    return res;
  });

  patch("updateOrder", (orig) => (id, updates) => {
    const old = storage.getOrders().find((o) => o.id === id);
    const res = orig(id, updates);
    safe(() => {
      if (old && updates.status && updates.status !== old.status) {
        logActivity("order_status_changed", `Order #${old.order_number}: ${old.status} → ${updates.status}`, { target: `#${old.order_number}` });
      }
    });
    return res;
  });

  patch("deleteOrder", (orig) => (id) => {
    const old = storage.getOrders().find((o) => o.id === id);
    const res = orig(id);
    safe(() => old && logActivity("order_deleted", `Order #${old.order_number} deleted`, { target: `#${old.order_number}`, details: `${money(old.total)}, ${old.status}` }));
    return res;
  });

  patch("setMenuItemStatus", (orig) => (id, status, opts) => {
    const item = storage.getMenuItems().find((i) => i.id === id);
    const before = item?.status ?? "available";
    const res = orig(id, status, opts);
    safe(() => {
      if (item && before !== status) {
        logActivity("item_status_changed", `${item.name}: ${AVAIL[before]} → ${AVAIL[status]}`, {
          target: item.name,
          sensitive: status === "unavailable",
          details: status === "delayed" && opts?.prep_time_minutes ? `Prep time ${opts.prep_time_minutes} min` : undefined,
        });
      }
    });
    return res;
  });

  patch("updateMenuItem", (orig) => (id, updates) => {
    const old = storage.getMenuItems().find((i) => i.id === id);
    const res = orig(id, updates);
    safe(() => {
      if (!old) return;
      if (updates.price !== undefined && updates.price !== old.price) {
        logActivity("price_changed", `${old.name}: ${money(old.price)} → ${money(updates.price)}`, { target: old.name });
      } else if (updates.recipe !== undefined) {
        logActivity("item_updated", `${old.name}: recipe updated`, { target: old.name });
      } else if (Object.keys(updates).some((k) => k !== "status")) {
        logActivity("item_updated", `${old.name} edited`, { target: old.name });
      }
    });
    return res;
  });

  patch("saveMenuItem", (orig) => (item) => {
    const res = orig(item);
    safe(() => logActivity("item_created", `Dish added: ${res.name}`, { target: res.name, details: money(res.price) }));
    return res;
  });

  patch("deleteMenuItem", (orig) => (id) => {
    const old = storage.getMenuItems().find((i) => i.id === id);
    const res = orig(id);
    safe(() => old && logActivity("item_deleted", `Dish deleted: ${old.name}`, { target: old.name }));
    return res;
  });

  patch("saveIngredient", (orig) => (ing) => {
    const res = orig(ing);
    safe(() => logActivity("ingredient_created", `Ingredient added: ${res.name}`, { target: res.name }));
    return res;
  });

  patch("updateIngredient", (orig) => (id, updates) => {
    const old = storage.getIngredients().find((i) => i.id === id);
    const res = orig(id, updates);
    safe(() => {
      if (!old) return;
      if (updates.cost_per_unit !== undefined && updates.cost_per_unit !== old.cost_per_unit) {
        logActivity("cost_updated", `${old.name}: cost ${money(old.cost_per_unit)} → ${money(updates.cost_per_unit)} per ${old.unit}`, { target: old.name });
      } else if (updates.current_stock !== undefined && updates.current_stock !== old.current_stock) {
        logActivity("ingredient_updated", `${old.name}: stock ${old.current_stock} → ${updates.current_stock} ${old.unit}`, { target: old.name });
      } else if (Object.keys(updates).length) {
        logActivity("ingredient_updated", `${old.name} edited`, { target: old.name });
      }
    });
    return res;
  });

  patch("deleteIngredient", (orig) => (id) => {
    const old = storage.getIngredients().find((i) => i.id === id);
    const res = orig(id);
    safe(() => old && logActivity("ingredient_deleted", `Ingredient deleted: ${old.name}`, { target: old.name }));
    return res;
  });

  patch("savePurchase", (orig) => (p) => {
    const res = orig(p);
    safe(() => logActivity("purchase_created", `Purchase from ${res.supplier_name}`, { target: res.supplier_name, details: money(res.total_cost) }));
    return res;
  });

  patch("deletePurchase", (orig) => (id) => {
    const old = storage.getPurchases().find((p) => p.id === id);
    const res = orig(id);
    safe(() => old && logActivity("purchase_deleted", `Purchase from ${old.supplier_name} deleted`, { target: old.supplier_name, details: money(old.total_cost) }));
    return res;
  });

  patch("saveSupplier", (orig) => (sup) => {
    const res = orig(sup);
    safe(() => logActivity("supplier_created", `Supplier added: ${res.name}`, { target: res.name }));
    return res;
  });

  patch("deleteSupplier", (orig) => (id) => {
    const old = storage.getSuppliers().find((x) => x.id === id);
    const res = orig(id);
    safe(() => old && logActivity("supplier_deleted", `Supplier deleted: ${old.name}`, { target: old.name }));
    return res;
  });

  patch("saveFixedCosts", (orig) => (costs) => {
    const before = storage.getFixedCosts();
    const total = (c: { rent: number; labor: number; utilities: number; insurance: number; other: number }) =>
      c.rent + c.labor + c.utilities + c.insurance + c.other;
    const res = orig(costs);
    safe(() => logActivity("fixed_costs_changed", `Monthly fixed costs: ${money(total(before))} → ${money(total(costs))}`));
    return res;
  });
}

/* ---------------- demo staff and history ---------------- */

export const DEMO_STAFF: { name: string; role: Role; pin: string }[] = [
  { name: "Aline Mukamana", role: "owner", pin: "1111" },
  { name: "Eric Niyonzima", role: "manager", pin: "2222" },
  { name: "Maria G.", role: "kitchen", pin: "4444" },
  { name: "Sarah M.", role: "waiter", pin: "3333" },
  { name: "Ahmed K.", role: "waiter", pin: "3333" },
  { name: "John D.", role: "waiter", pin: "3333" },
  { name: "David L.", role: "waiter", pin: "3333" },
  { name: "Emma W.", role: "waiter", pin: "3333" },
  { name: "James T.", role: "waiter", pin: "3333" },
  { name: "Lisa R.", role: "waiter", pin: "3333" },
];

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function seedDemoStaff(): Promise<void> {
  const rand = mulberry32(20261205);
  const now = Date.now();
  const DAY = 86400000;
  const members: StaffMember[] = [];
  for (const d of DEMO_STAFF) {
    const salt = newSalt();
    members.push({
      id: makeId("stf"), name: d.name, role: d.role, pin_salt: salt, pin_hash: await hashSecret(d.pin, salt),
      active: true, created_at: new Date(now - 40 * DAY).toISOString(), last_sign_in_at: null,
    });
  }
  const byName = new Map(members.map((m) => [m.name, m]));
  const owner = members[0];
  const manager = members[1];
  const kitchen = members[2];
  const waiters = members.filter((m) => m.role === "waiter");
  const ev: ActivityEntry[] = [];
  let n = 0;
  const add = (
    m: StaffMember | null,
    action: ActionId,
    summary: string,
    atMs: number,
    extra: { details?: string; target?: string; sensitive?: boolean } = {}
  ) =>
    ev.push({
      id: `act-demo-${(n++).toString(36)}`,
      at: new Date(atMs).toISOString(),
      staff_id: m?.id ?? null,
      staff_name: m?.name ?? "Someone at the sign-in screen",
      role: m?.role ?? "system",
      action,
      summary,
      details: extra.details,
      target: extra.target,
      sensitive: extra.sensitive ?? !!ACTIONS[action].sensitive,
    });

  add(owner, "staff_created", "Staff accounts switched on", now - 40 * DAY, { details: `Owner account for ${owner.name}` });
  for (const m of members.slice(1)) {
    add(owner, "staff_created", `Added ${m.name}`, now - 40 * DAY + 60000 * (n + 1), { target: m.name, details: `Role: ${m.role}` });
  }

  for (const o of storage.getOrders()) {
    const who = (o.staff_name && byName.get(o.staff_name)) || waiters[Math.floor(rand() * waiters.length)];
    const items = o.items.reduce((s, i) => s + i.quantity, 0);
    add(who, "order_created", `Order #${o.order_number} taken`, new Date(o.created_at).getTime(), {
      target: `#${o.order_number}`,
      details: `${items} items, ${o.type}, ${money(o.total)}`,
    });
  }

  for (let d = 14; d >= 0; d--) {
    const day = Math.floor((now + 2 * 3600000) / DAY) * DAY - 2 * 3600000 - d * DAY;
    for (const m of members) {
      if (m.role === "owner" ? rand() > 0.5 : rand() > 0.62) continue;
      const start = day + (7 + rand() * 2.5) * 3600000;
      const end = day + (17 + rand() * 5.5) * 3600000;
      if (start > now) continue;
      add(m, "sign_in", "Signed in", start);
      if (end < now) add(m, "sign_out", "Signed out", end);
    }
  }

  const t = (daysAgo: number, hour: number) => now - daysAgo * DAY - (((now + 2 * 3600000) % DAY) - hour * 3600000);
  add(kitchen, "item_status_changed", "Truffle Fries: Available → 86'd", t(6, 12.5), { target: "Truffle Fries", sensitive: true, details: "Out of truffle oil" });
  add(kitchen, "item_status_changed", "Truffle Fries: 86'd → Available", t(6, 15), { target: "Truffle Fries" });
  add(manager, "item_status_changed", "Wagyu Beef Burger: Available → Delayed", t(3, 19.2), { target: "Wagyu Beef Burger", details: "Prep time 25 min" });
  add(manager, "item_status_changed", "Wagyu Beef Burger: Delayed → Available", t(3, 20.4), { target: "Wagyu Beef Burger" });
  add(kitchen, "item_status_changed", "Spicy Tuna Roll: Available → 86'd", t(1, 18.7), { target: "Spicy Tuna Roll", sensitive: true, details: "Tuna not delivered" });
  add(manager, "price_changed", `Margherita Pizza: ${money(15000)} → ${money(16000)}`, t(12, 10.3), { target: "Margherita Pizza" });
  add(owner, "fixed_costs_changed", `Monthly fixed costs: ${money(12400000)} → ${money(12800000)}`, t(20, 9.1));
  add(owner, "cost_updated", `Fresh Tomatoes: cost ${money(3000)} → ${money(4100)} per kg`, t(4, 8.8), { target: "Fresh Tomatoes" });
  add(manager, "stock_count_saved", "Stock count: 31 items, loss RWF 186,350", t(3, 21.4), { details: "Unexplained loss RWF 186,350" });
  add(manager, "purchase_paid", "Premium Meats Ltd.: RWF 1,512,000 marked as paid", t(2, 11.2), { target: "Premium Meats Ltd." });
  add(manager, "purchase_paid", "Coffee Roasters: RWF 311,500 marked as paid", t(5, 11.4), { target: "Coffee Roasters" });
  add(manager, "order_deleted", "Order #1208 deleted", t(8, 23.1), { target: "#1208", details: "RWF 47,300, delivered" });
  add(byName.get("John D.") ?? waiters[0], "access_denied", "Tried to open /dashboard (not allowed for Waiter)", t(5, 14.1), { target: "/dashboard" });
  for (let i = 0; i < 3; i++) {
    add(null, "sign_in_failed", "Wrong PIN for Sarah M.", t(2, 22.5) + i * 8000, { target: "Sarah M.", details: `Attempt ${i + 1} of ${MAX_FAILS}` });
  }
  add(byName.get("Sarah M.") ?? waiters[0], "sign_in", "Signed in", t(2, 22.52));

  ev.sort((a, b) => a.at.localeCompare(b.at));
  const lastIn = new Map<string, string>();
  for (const e of ev) if (e.action === "sign_in" && e.staff_id) lastIn.set(e.staff_id, e.at);
  write(K.members, members.map((m) => ({ ...m, last_sign_in_at: lastIn.get(m.id) ?? null })));
  write(K.log, ev.slice(-LOG_CAP));
  write(K.fails, {});
  write(K.recovery, { salt: "demo", hash: await hashSecret("DEMO-DEMO-DEMO", "demo") });
  startSession(owner);
  logActivity("demo_loaded", "Demo staff and activity history loaded", { actor: actorOf(owner) });
  notify();
}