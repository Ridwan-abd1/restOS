import crypto from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { haversineM } from "@/lib/geo";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
const RIDER_SECRET = process.env.RIDER_TOKEN_SECRET ?? "savanna-dev-secret-change-me";

let client: SupabaseClient | null = null;

/** REAL Supabase client (server-side singleton). */
export const db = (): SupabaseClient => {
  if (!url.startsWith("http") || key.length < 20) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }
  if (!client) client = createClient(url, key);
  return client;
};

export const fail = (msg: string, status = 400): Response =>
  new Response(JSON.stringify({ error: msg }), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export const json = (data: unknown, status = 200): Response =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export const handle = async (fn: () => Promise<Response>): Promise<Response> => {
  try {
    return await fn();
  } catch (e) {
    const m = e instanceof Error ? e.message : "Server error";
    return fail(m, 500);
  }
};

/** Unwrap a Supabase result: throw on error, return .data otherwise. */
export const must = (
  result: { data: unknown; error: { message?: string } | null } | null | undefined,
  msg = "Missing value"
): unknown => {
  if (!result) throw new Error(msg);
  if (result.error) throw new Error(result.error.message || msg);
  if (result.data == null) throw new Error(msg);
  return result.data;
};

/* ── Staff passcode: one shared secret per deployment, timing-safe ── */
export const staffGuard = (req: Request): Response | null => {
  const expected = process.env.STAFF_PASSCODE ?? "";
  const got = req.headers.get("x-staff-passcode") ?? "";
  if (!expected) return fail("Staff passcode is not configured on the server (STAFF_PASSCODE).", 503);
  const a = Buffer.from(got);
  const b = Buffer.from(expected);
  const ok = a.length === b.length && crypto.timingSafeEqual(a, b);
  return ok ? null : fail("Wrong staff passcode.", 401);
};

/* ── PIN hashing (SHA-256, sync) ── */
export const hashPin = (pin: string, salt: string): string =>
  crypto.createHash("sha256").update(`${salt}:${pin}`).digest("hex");

export const newSalt = (): string => crypto.randomBytes(8).toString("hex");

export const pinMatches = (pin: string, salt: string, hash: string): boolean => {
  const a = hashPin(pin, salt);
  const b = hash ?? "";
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
};

export const makePin = (): string =>
  Math.floor(1000 + Math.random() * 9000).toString();

/* ── Rider tokens (HMAC-signed) ── */
export const signRiderToken = (riderId: string): string => {
  const payload = `${riderId}.${Date.now()}`;
  const sig = crypto.createHmac("sha256", RIDER_SECRET).update(payload).digest("hex").slice(0, 32);
  return `${payload}.${sig}`;
};

export const riderIdFrom = (req: Request): string | null => {
  const h = req.headers.get("authorization") ?? "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : "";
  if (!token) return null;
  const [id, ts, sig] = token.split(".");
  if (!id || !ts || !sig) return null;
  const expect = crypto.createHmac("sha256", RIDER_SECRET).update(`${id}.${ts}`).digest("hex").slice(0, 32);
  return expect === sig ? id : null;
};

/* ── Login rate limiting (in-memory; resets on cold start) ── */
const attempts = new Map<string, { n: number; until: number }>();

export const loginLocked = (phone: string): boolean => {
  const a = attempts.get(phone);
  return !!a && a.n >= 5 && a.until > Date.now();
};

export const loginResult = (phone: string, ok: boolean): void => {
  if (ok) {
    attempts.delete(phone);
    return;
  }
  const a = attempts.get(phone) ?? { n: 0, until: 0 };
  a.n += 1;
  if (a.n >= 5) a.until = Date.now() + 5 * 60_000;
  attempts.set(phone, a);
};

/* ── Status transitions with honest timestamps ── */
export const applyStatus = async (id: string, status: unknown) => {
  const s = String(status);
  const patch: Record<string, unknown> = { status: s };
  if (s === "picked_up") patch.picked_up_at = new Date().toISOString();
  if (s === "delivered") {
    const cur = (await db()
      .from("deliveries")
      .select("last_battery")
      .eq("id", id)
      .maybeSingle()).data as { last_battery: number | null } | null;
    patch.delivered_at = new Date().toISOString();
    patch.battery_end = cur?.last_battery ?? null;
  }
  return db().from("deliveries").update(patch).eq("id", id);
};

/* ── The ETA engine: road-factor distance + prep phase + sim speedup ── */
export const recomputeEta = async (id: string, includePrep = false): Promise<number> => {
  const sb = db();
  const d = (await sb
    .from("deliveries")
    .select("status,ready_at,prep_minutes,pickup_lat,pickup_lng,dest_lat,dest_lng,last_lat,last_lng,distance_m,simulated,speedup,eta_promised_at")
    .eq("id", id)
    .maybeSingle()).data as {
    status: string; ready_at: string | null; prep_minutes: number | null;
    pickup_lat: number; pickup_lng: number; dest_lat: number; dest_lng: number;
    last_lat: number | null; last_lng: number | null; distance_m: number | null;
    simulated: boolean; speedup: number; eta_promised_at: string | null;
  } | null;
  if (!d) throw new Error("Delivery not found");
  if (d.status === "delivered" || d.status === "cancelled") return Date.now();

  const cfg = (await sb
    .from("delivery_pricing_config")
    .select("avg_speed_kmh,road_factor")
    .limit(1)
    .maybeSingle()).data as { avg_speed_kmh: number | null; road_factor: number | null } | null;
  const speedKmh = cfg?.avg_speed_kmh || 25;
  const roadFactor = cfg?.road_factor || 1.3;

  const onTheRoad = d.status === "picked_up" && d.last_lat !== null && d.last_lng !== null;
  const from = onTheRoad
    ? { lat: d.last_lat as number, lng: d.last_lng as number }
    : { lat: d.pickup_lat, lng: d.pickup_lng };
  const dest = { lat: d.dest_lat, lng: d.dest_lng };
  const straight = !onTheRoad && d.distance_m ? d.distance_m : haversineM(from, dest);
  const roadM = straight * roadFactor;

  let travelSec = roadM / (speedKmh / 3.6);
  if (d.simulated && d.speedup > 1) travelSec /= d.speedup;

  const prepSec = includePrep && !d.ready_at && d.status !== "picked_up"
    ? (d.prep_minutes ?? 15) * 60
    : 0;

  const now = Date.now();
  const eta = now + (prepSec + travelSec) * 1000;
  const etaIso = new Date(eta).toISOString();

  const patch: Record<string, unknown> = {
    eta_at: etaIso,
    eta_phase: prepSec > 0 ? "prep" : "travel",
  };
  if (!d.eta_promised_at) patch.eta_promised_at = etaIso; // the promise, made once
  await sb.from("deliveries").update(patch).eq("id", id);

  // Every prediction is recorded so analytics can score ETA honesty later
  await sb.from("eta_snapshots").insert({
    delivery_id: id,
    computed_at: new Date(now).toISOString(),
    predicted_arrival: etaIso,
  });
  return eta;
};