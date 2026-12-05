// SERVER ONLY. Never import this file from a component or page that runs in the browser.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import crypto from "node:crypto";
import { estimateEta, isPeakHour, kigaliHour, learnSpeed, type TripSample } from "../eta";
import type { Delivery } from "../delivery-types";

/* ------------------------------------------------------------------ */
/* Database                                                             */
/* ------------------------------------------------------------------ */

export class ConfigError extends Error {}

let client: SupabaseClient | null = null;

/** Service-key client. It bypasses row-level security, so it lives on the server only. */
export function db(): SupabaseClient {
  if (client) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new ConfigError(
      "Server is missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. Add them to .env.local (and to Vercel), then restart."
    );
  }
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

/** Unwraps a Supabase response or throws its error. */
export function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export const fail = (message: string, status = 400) => json({ error: message }, status);

/** Wraps a route so any error comes back as clean JSON instead of a crash page. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    console.error(e);
    return fail((e instanceof Error ? e.message : "Server error").slice(0, 300), 500);
  }
}

/* ------------------------------------------------------------------ */
/* Staff access: one shared passcode (real roles come after the demo)   */
/* ------------------------------------------------------------------ */

const sha = (s: string) => crypto.createHash("sha256").update(s).digest();
const safeEqual = (a: string, b: string) => crypto.timingSafeEqual(sha(a), sha(b));

/** Returns an error Response if the caller is not staff, otherwise null. */
export function staffGuard(req: Request): Response | null {
  const pass = process.env.STAFF_PASSCODE;
  if (!pass) {
    if (process.env.NODE_ENV === "production") {
      return fail("STAFF_PASSCODE is not set on the server. Add it in Vercel > Settings > Environment Variables, then redeploy.", 500);
    }
    return null; // local development without a passcode
  }
  return safeEqual(req.headers.get("x-staff-passcode") ?? "", pass) ? null : fail("Wrong or missing staff passcode", 401);
}

/* ------------------------------------------------------------------ */
/* Riders: PIN + signed token                                           */
/* ------------------------------------------------------------------ */

export const makePin = () => String(crypto.randomInt(0, 10000)).padStart(4, "0");
export const newSalt = () => crypto.randomBytes(16).toString("hex");
export const hashPin = (pin: string, salt: string) => crypto.scryptSync(pin, salt, 32).toString("hex");

export function pinMatches(pin: string, salt: string, hash: string): boolean {
  const a = Buffer.from(hashPin(pin, salt), "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const tokenKey = () => {
  const k = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY ?? "dev-only-key";
  return crypto.createHash("sha256").update("rider-token:" + k).digest();
};

export function signRiderToken(riderId: string, hours = 16): string {
  const payload = Buffer.from(JSON.stringify({ r: riderId, e: Date.now() + hours * 3600000 })).toString("base64url");
  const sig = crypto.createHmac("sha256", tokenKey()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

/** Rider id from "Authorization: Bearer <token>", or null if missing/invalid/expired. */
export function riderIdFrom(req: Request): string | null {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = crypto.createHmac("sha256", tokenKey()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, "base64url").toString()) as { r: string; e: number };
    return p.e > Date.now() ? p.r : null;
  } catch {
    return null;
  }
}

// Best-effort brake on PIN guessing (resets if the server instance restarts).
const attempts = new Map<string, { fails: number; until: number }>();
export function loginLocked(phone: string): boolean {
  const a = attempts.get(phone);
  return !!a && a.until > Date.now();
}
export function loginResult(phone: string, success: boolean) {
  if (success) return void attempts.delete(phone);
  const a = attempts.get(phone) ?? { fails: 0, until: 0 };
  a.fails += 1;
  if (a.fails >= 5) {
    a.until = Date.now() + 5 * 60000;
    a.fails = 0;
  }
  attempts.set(phone, a);
}

/* ------------------------------------------------------------------ */
/* ETA with learning                                                    */
/* ------------------------------------------------------------------ */

const speedCache = new Map<string, { at: number; speed: number }>();

/** Effective speed for a rider (or everyone, if riderId is null), learned from finished trips. */
export async function speedFor(riderId: string | null, nowMs: number): Promise<number> {
  const key = `${riderId ?? "all"}:${isPeakHour(kigaliHour(nowMs)) ? "peak" : "off"}`;
  const hit = speedCache.get(key);
  if (hit && nowMs - hit.at < 5 * 60000) return hit.speed;

  const rows = must(
    await db()
      .from("deliveries")
      .select("rider_id,distance_m,picked_up_at,delivered_at")
      .eq("status", "delivered")
      .eq("simulated", false)
      .not("picked_up_at", "is", null)
      .order("delivered_at", { ascending: false })
      .limit(150)
  ) as { rider_id: string | null; distance_m: number; picked_up_at: string; delivered_at: string }[];

  const sample = (r: (typeof rows)[number]): TripSample => ({
    distance_m: r.distance_m,
    ride_s: (new Date(r.delivered_at).getTime() - new Date(r.picked_up_at).getTime()) / 1000,
    hour: kigaliHour(new Date(r.picked_up_at).getTime()),
  });

  const hour = kigaliHour(nowMs);
  const global = learnSpeed(rows.map(sample), hour).speedMps;
  const speed = riderId
    ? learnSpeed(rows.filter((r) => r.rider_id === riderId).map(sample), hour, global).speedMps
    : global;
  speedCache.set(key, { at: nowMs, speed });
  return speed;
}

const ms = (iso: string | null) => (iso ? new Date(iso).getTime() : 0);

/** Recalculates the ETA, saves it on the delivery, and stores a snapshot (at most one a minute). */
export async function recomputeEta(deliveryId: string, force = false) {
  const sb = db();
  const d = must(await sb.from("deliveries").select("*").eq("id", deliveryId).single()) as Delivery;
  if (d.status !== "pending" && d.status !== "assigned" && d.status !== "picked_up") return null;

  const now = Date.now();
  const speedMps = await speedFor(d.rider_id, now);
  const e = estimateEta({
    status: d.status,
    now,
    createdAt: ms(d.created_at),
    prepMinutes: d.prep_minutes,
    readyAt: d.ready_at ? ms(d.ready_at) : null,
    pickup: { lat: d.pickup_lat, lng: d.pickup_lng },
    dest: { lat: d.dest_lat, lng: d.dest_lng },
    rider: d.last_lat !== null && d.last_lng !== null ? { lat: d.last_lat, lng: d.last_lng } : null,
    speedMps,
    speedup: d.speedup,
  });

  const etaIso = new Date(e.arrivalAt).toISOString();
  const patch: Record<string, unknown> = {
    eta_at: etaIso,
    eta_remaining_m: Math.round(e.remainingM),
    eta_phase: e.phase,
  };
  if (!d.eta_promised_at) patch.eta_promised_at = etaIso;

  const lastSnap = d.last_snapshot_at ? ms(d.last_snapshot_at) : 0;
  if (force || now - lastSnap > 55000) {
    must(
      await sb.from("eta_snapshots").insert({
        delivery_id: d.id,
        predicted_arrival: etaIso,
        remaining_m: Math.round(e.remainingM),
        phase: e.phase,
        method: "v1-learned",
      })
    );
    patch.last_snapshot_at = new Date(now).toISOString();
  }
  must(await sb.from("deliveries").update(patch).eq("id", deliveryId));
  return { eta_at: etaIso, remaining_m: Math.round(e.remainingM), phase: e.phase };
}

/** Marks a delivery picked up or delivered. Used by the rider's phone and by staff override. */
export async function applyStatus(deliveryId: string, status: "picked_up" | "delivered") {
  const sb = db();
  const d = must(await sb.from("deliveries").select("*").eq("id", deliveryId).single()) as Delivery;
  const nowIso = new Date().toISOString();

  if (status === "picked_up") {
    if (d.status !== "assigned" && d.status !== "pending") throw new Error("This delivery is not waiting for pickup.");
    must(
      await sb
        .from("deliveries")
        .update({ status: "picked_up", picked_up_at: nowIso, ready_at: d.ready_at ?? nowIso })
        .eq("id", deliveryId)
    );
    await recomputeEta(deliveryId, true);
    return;
  }

  if (d.status !== "picked_up" && d.status !== "assigned") throw new Error("This delivery is not on the road.");
  must(
    await sb
      .from("deliveries")
      .update({
        status: "delivered",
        delivered_at: nowIso,
        picked_up_at: d.picked_up_at ?? nowIso,
        ready_at: d.ready_at ?? nowIso,
        battery_end: d.last_battery,
      })
      .eq("id", deliveryId)
  );
  speedCache.clear(); // a new finished trip changes what we have learned
}
