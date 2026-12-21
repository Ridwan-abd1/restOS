"use client";
import { useEffect, useRef } from "react";
import { DEFAULT_RESTAURANT, type LiveView, type RiderDelivery, type RiderMe } from "./delivery-types";
import type { Analytics } from "./delivery-analytics";
import { scopedKey } from "./branches/store";

/* Browser-side helpers for the delivery screens. */

export const STAFF_KEY = "restoStaffPasscode";
export const RIDER_KEY = "restoRider";
export const RESTAURANT_KEY = "restoLocation";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function call<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(data.error ?? "Request failed", res.status);
  return data as T;
}

// Raw read helper — callers decide whether to scope the key.
// STAFF_KEY is intentionally NOT scoped: STAFF_PASSCODE is one server-side
// env var per deployment, shared across every branch.
const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

/* ---------------- staff ---------------- */

const staffHeaders = (): HeadersInit => ({
  "Content-Type": "application/json",
  "x-staff-passcode": read(STAFF_KEY) ?? "",
});

export const staffApi = {
  live: () => call<LiveView>("/api/staff?view=live", { headers: staffHeaders() }),
  analytics: () => call<Analytics>("/api/staff?view=analytics", { headers: staffHeaders() }),
  post: <T = { ok: true }>(body: Record<string, unknown>) =>
    call<T>("/api/staff", { method: "POST", headers: staffHeaders(), body: JSON.stringify(body) }),
};

/* ---------------- rider ---------------- */

export interface RiderSession {
  token: string;
  rider: { id: string; name: string; phone: string; plate: string; vehicle: string };
}

export const riderSession = {
  get(): RiderSession | null {
    try {
      const raw = read(scopedKey(RIDER_KEY));
      return raw ? (JSON.parse(raw) as RiderSession) : null;
    } catch {
      return null;
    }
  },
  set(s: RiderSession) {
    localStorage.setItem(scopedKey(RIDER_KEY), JSON.stringify(s));
  },
  clear() {
    localStorage.removeItem(scopedKey(RIDER_KEY));
  },
};

export const riderApi = {
  login: (phone: string, pin: string) =>
    call<RiderSession>("/api/rider", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "login", phone, pin }),
    }),
  me: (token: string) => riderApi.act<RiderMe>(token, { action: "me" }),
  act: <T = { ok: true }>(token: string, body: Record<string, unknown>) =>
    call<T>("/api/rider", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    }),
  /* Magic-link mode: the secret track_token is the only credential. */
  magic: <T = { ok: true }>(trackToken: string, body: Record<string, unknown>) =>
    call<T>("/api/rider", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-delivery-token": trackToken },
      body: JSON.stringify(body),
    }),
  magicView: (trackToken: string) =>
    riderApi.magic<{ delivery: RiderDelivery }>(trackToken, { action: "magic_view" }),
};

/* ---------------- customer ---------------- */

export const trackApi = {
  view: (token: string) => call<import("./delivery-types").TrackView>(`/api/track?token=${encodeURIComponent(token)}`, {}),
  find: (order_number: number, phone: string) =>
    call<{ token: string }>("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order_number, phone }),
    }),
};

/* ---------------- restaurant location (kept on the staff computer) ---------------- */

export function getRestaurant(): { lat: number; lng: number } {
  try {
    const raw = read(scopedKey(RESTAURANT_KEY));
    if (raw) {
      const p = JSON.parse(raw) as { lat: number; lng: number };
      if (Number.isFinite(p.lat) && Number.isFinite(p.lng)) return p;
    }
  } catch {
    /* fall through to default */
  }
  return DEFAULT_RESTAURANT;
}

export function saveRestaurant(p: { lat: number; lng: number }) {
  localStorage.setItem(scopedKey(RESTAURANT_KEY), JSON.stringify(p));
}

/* ---------------- polling that sleeps when the tab is hidden ---------------- */

export function usePolling(fn: () => void | Promise<void>, ms: number, enabled = true) {
  const latest = useRef(fn);
  useEffect(() => {
    latest.current = fn;
  });
  useEffect(() => {
    if (!enabled) return;
    const run = () => {
      if (!document.hidden) void latest.current();
    };
    run();
    const id = setInterval(run, ms);
    document.addEventListener("visibilitychange", run);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", run);
    };
  }, [ms, enabled]);
}

/* ---------------- time formatting ---------------- */

export const fmtTime = (iso: string | number | null | undefined) =>
  iso ? new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "-";

export const minutesFrom = (iso: string | null | undefined, nowMs: number) =>
  iso ? Math.max(0, Math.round((new Date(iso).getTime() - nowMs) / 60000)) : null;