import {
  applyStatus, db, fail, handle, json, loginLocked, loginResult, must, pinMatches,
  recomputeEta, riderIdFrom, signRiderToken,
} from "@/lib/server/delivery-server";
import { haversineM } from "@/lib/geo";
import { normalizePhone, type Delivery, type PingWire, type RiderDelivery, type RiderMe } from "@/lib/delivery-types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const toRiderView = (d: Delivery): RiderDelivery => ({
  id: d.id,
  order_number: d.order_number,
  customer_name: d.customer_name,
  customer_phone: d.customer_phone,
  address: d.address,
  dest_lat: d.dest_lat,
  dest_lng: d.dest_lng,
  pickup_lat: d.pickup_lat,
  pickup_lng: d.pickup_lng,
  items: d.items,
  total: d.total,
  status: d.status,
  ready_at: d.ready_at,
  prep_minutes: d.prep_minutes,
  created_at: d.created_at,
  eta_at: d.eta_at,
  speedup: d.speedup,
});

const validPing = (p: PingWire) =>
  p && Number.isFinite(p.t) && Number.isFinite(p.la) && Number.isFinite(p.ln) &&
  Math.abs(p.la) <= 90 && Math.abs(p.ln) <= 180;

const clampInt = (v: unknown, lo: number, hi: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : null;

/* Shared GPS recorder — used by logged-in riders AND magic-link riders. */
const recordPings = async (sb: ReturnType<typeof db>, d: Delivery, b: Record<string, unknown>): Promise<Response> => {
  const now = Date.now();
  const pings = (Array.isArray(b.pings) ? (b.pings as PingWire[]) : [])
    .filter(validPing)
    .slice(0, 30)
    .map((p) => ({ ...p, t: Math.abs(p.t - now) > 600000 ? now : p.t }))
    .sort((x, y) => x.t - y.t);
  if (pings.length === 0) return fail("No valid GPS points.");
  must(
    await sb.from("delivery_pings").insert(
      pings.map((p) => ({
        delivery_id: d.id,
        rider_id: d.rider_id,
        lat: p.la,
        lng: p.ln,
        accuracy: p.ac ?? null,
        speed: p.sp ?? null,
        heading: p.hd ?? null,
        battery: clampInt(p.b, 0, 100),
        charging: typeof p.c === "boolean" ? p.c : null,
        net: typeof p.n === "string" ? p.n.slice(0, 10) : null,
        interval_s: clampInt(p.i, 1, 600),
        sim: !!p.s,
        recorded_at: new Date(p.t).toISOString(),
      }))
    ).select("id")
  );
  // distance travelled (ignore GPS jumps over 3 km between points)
  let path = d.path_m;
  let prev = d.last_lat !== null && d.last_lng !== null ? { lat: d.last_lat, lng: d.last_lng } : null;
  for (const p of pings) {
    const cur = { lat: p.la, lng: p.ln };
    if (prev) {
      const step = haversineM(prev, cur);
      if (step < 3000) path += step;
    }
    prev = cur;
  }
  const newest = pings[pings.length - 1];
  const batteries = pings.map((p) => clampInt(p.b, 0, 100)).filter((x): x is number => x !== null);
  const sim = d.simulated || pings.some((p) => p.s);
  const speedup = sim ? Math.min(30, Math.max(1, Number(b.speedup) || d.speedup)) : 1;
  must(
    await sb.from("deliveries").update({
      last_lat: newest.la,
      last_lng: newest.ln,
      last_speed: newest.sp ?? null,
      last_heading: newest.hd ?? null,
      last_battery: clampInt(newest.b, 0, 100),
      last_charging: typeof newest.c === "boolean" ? newest.c : null,
      last_interval_s: clampInt(newest.i, 1, 600),
      last_ping_at: new Date(now).toISOString(),
      ping_count: d.ping_count + pings.length,
      bytes_sent: d.bytes_sent + (clampInt(b.bytes, 0, 100000) ?? pings.length * 110),
      path_m: Math.round(path),
      battery_start: d.battery_start ?? batteries[0] ?? null,
      battery_min: batteries.length ? Math.min(d.battery_min ?? 100, ...batteries) : d.battery_min,
      simulated: sim,
      speedup,
    }).eq("id", d.id).select("id")
  );
  const eta = await recomputeEta(d.id);
  return json({ ok: true, eta });
};

export async function POST(req: Request) {
  return handle(async () => {
    const sb = db();
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;

    /* ---------------- login (no token yet) ---------------- */
    if (b.action === "login") {
      const phone = normalizePhone(String(b.phone ?? ""));
      const pin = String(b.pin ?? "");
      if (loginLocked(phone)) return fail("Too many wrong attempts. Wait 5 minutes and try again.", 429);
      const r = (await sb.from("riders").select("id,name,phone,plate,vehicle,active,pin_hash,pin_salt").eq("phone", phone).maybeSingle()).data as
        | { id: string; name: string; phone: string; plate: string; vehicle: string; active: boolean; pin_hash: string; pin_salt: string }
        | null;
      const ok = !!r && r.active && /^\d{4}$/.test(pin) && pinMatches(pin, r.pin_salt, r.pin_hash);
      loginResult(phone, ok);
      if (!ok || !r) return fail("Wrong phone number or PIN.", 401);
      return json({ token: signRiderToken(r.id), rider: { id: r.id, name: r.name, phone: r.phone, plate: r.plate, vehicle: r.vehicle } });
    }

    /* ---------------- MAGIC LINK MODE ----------------
       Holding the delivery's secret track_token is authority over THAT ONE
       delivery: view it, ping it, pick it up, deliver it. Nothing else. */
    const magicToken = (req.headers.get("x-delivery-token") ?? "").trim();
    if (magicToken.length >= 16) {
      const d = (await sb.from("deliveries").select("*").eq("track_token", magicToken).maybeSingle()).data as Delivery | null;
      if (!d) return fail("Delivery link not found.", 404);
      if (b.action === "magic_view") return json({ delivery: toRiderView(d) });
      if (b.action === "ping") {
        if (d.status !== "assigned" && d.status !== "picked_up") return fail("This delivery is already finished.", 409);
        return recordPings(sb, d, b);
      }
      if (b.action === "picked_up") {
        if (d.status !== "assigned") return fail("This delivery is not waiting for pickup.", 409);
        await applyStatus(d.id, "picked_up");
        return json({ ok: true });
      }
      if (b.action === "delivered") {
        if (d.status !== "picked_up" && d.status !== "assigned") return fail("This delivery is already finished.", 409);
        await applyStatus(d.id, "delivered");
        return json({ ok: true });
      }
      return fail("Unknown action");
    }

    /* ---------------- everything below needs the rider's token ---------------- */
    const riderId = riderIdFrom(req);
    if (!riderId) return fail("Please sign in again.", 401);
    const rider = (await sb.from("riders").select("id,name,phone,plate,vehicle,active").eq("id", riderId).maybeSingle()).data as
      | { id: string; name: string; phone: string; plate: string; vehicle: string; active: boolean }
      | null;
    if (!rider || !rider.active) return fail("This rider account is switched off.", 401);

    if (b.action === "me") {
      const active = must(
        await sb.from("deliveries").select("*").eq("rider_id", riderId).in("status", ["assigned", "picked_up"]).order("created_at")
      ) as unknown as Delivery[];
      // "today" in Kigali (UTC+2)
      const startOfDay = Math.floor((Date.now() + 2 * 3600000) / 86400000) * 86400000 - 2 * 3600000;
      const done = must(
        await sb.from("deliveries").select("path_m,distance_m").eq("rider_id", riderId).eq("status", "delivered").gte("delivered_at", new Date(startOfDay).toISOString())
      ) as unknown as { path_m: number; distance_m: number }[];
      const me: RiderMe = {
        rider: { id: rider.id, name: rider.name, phone: rider.phone, plate: rider.plate, vehicle: rider.vehicle },
        active: active.map(toRiderView),
        today: { delivered: done.length, km: Math.round(done.reduce((s, d) => s + (d.path_m || d.distance_m), 0) / 100) / 10 },
      };
      return json(me);
    }

    const deliveryId = String(b.delivery_id ?? "");

    /* ---------------- GPS reports (one or several queued ones) ---------------- */
    if (b.action === "ping") {
      const d = (await sb.from("deliveries").select("*").eq("id", deliveryId).maybeSingle()).data as Delivery | null;
      if (!d || d.rider_id !== riderId || (d.status !== "assigned" && d.status !== "picked_up")) {
        return fail("This delivery is no longer yours or is already finished.", 409);
      }
      return recordPings(sb, d, b);
    }

    /* ---------------- picked up / delivered ---------------- */
    if (b.action === "picked_up" || b.action === "delivered") {
      const d = (await sb.from("deliveries").select("id,rider_id").eq("id", deliveryId).maybeSingle()).data as { id: string; rider_id: string | null } | null;
      if (!d || d.rider_id !== riderId) return fail("This delivery is not assigned to you.", 403);
      await applyStatus(d.id, b.action);
      return json({ ok: true });
    }
    return fail("Unknown action");
  });
}