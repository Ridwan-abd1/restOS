// @ts-nocheck
import crypto from "node:crypto";
import {
  applyStatus, db, fail, handle, hashPin, json, makePin, must, newSalt,
  recomputeEta, staffGuard,
} from "@/lib/server/delivery-server";
import { buildAnalytics, type AnDelivery, type AnSnapshot } from "@/lib/delivery-analytics";
import { buildDemoData, DEMO_RIDER_PIN } from "@/lib/delivery-seed";
import { DEFAULT_RESTAURANT, VEHICLES, normalizePhone, type Delivery, type Rider } from "@/lib/delivery-types";
import { haversineM } from "@/lib/geo";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const RIDER_COLS = "id,name,phone,plate,vehicle,active,is_demo,created_at";

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const str = (v: unknown, max = 120) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const chunks = <T,>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

/* ------------------------------------------------------------------ */
/* GET: ?view=live (default) | analytics                                */
/* ------------------------------------------------------------------ */

export async function GET(req: Request) {
  return handle(async () => {
    const denied = staffGuard(req);
    if (denied) return denied;
    const sb = db();
    const view = new URL(req.url).searchParams.get("view") ?? "live";

    if (view === "live") {
      const [riders, active, recent] = await Promise.all([
        sb.from("riders").select(RIDER_COLS).order("created_at"),
        sb.from("deliveries").select("*").in("status", ["pending", "assigned", "picked_up"]).order("created_at"),
        sb.from("deliveries").select("*").in("status", ["delivered", "cancelled"]).order("created_at", { ascending: false }).limit(15),
      ]);
      return json({
        server_now: Date.now(),
        riders: must(riders) as Rider[],
        active: must(active) as Delivery[],
        recent: must(recent) as Delivery[],
      });
    }

    if (view === "analytics") {
      const deliveries = must(
        await sb
          .from("deliveries")
          .select("id,rider_id,status,created_at,assigned_at,picked_up_at,delivered_at,eta_promised_at,distance_m,battery_start,battery_end,battery_min,ping_count,bytes_sent,simulated")
          .eq("status", "delivered")
          .order("delivered_at", { ascending: false })
          .limit(300)
      ) as AnDelivery[];

      const ids = deliveries.map((d) => d.id);
      const [snapParts, riders, pings] = await Promise.all([
        Promise.all(
          chunks(ids, 80).map(async (c) =>
            must(await sb.from("eta_snapshots").select("delivery_id,computed_at,predicted_arrival").in("delivery_id", c)) as AnSnapshot[]
          )
        ),
        sb.from("riders").select("id,name"),
        sb.from("delivery_pings").select("interval_s").not("interval_s", "is", null).order("id", { ascending: false }).limit(3000),
      ]);

      return json(
        buildAnalytics({
          deliveries,
          snapshots: snapParts.flat(),
          riders: must(riders) as { id: string; name: string }[],
          pingIntervals: (must(pings) as { interval_s: number }[]).map((p) => p.interval_s),
        })
      );
    }

    return fail("Unknown view");
  });
}

/* ------------------------------------------------------------------ */
/* POST: {action, ...}                                                  */
/* ------------------------------------------------------------------ */

export async function POST(req: Request) {
  return handle(async () => {
    const denied = staffGuard(req);
    if (denied) return denied;
    const sb = db();
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;

    switch (b.action) {
      /* ---------------- riders ---------------- */
      case "create_rider": {
        const name = str(b.name);
        const phone = normalizePhone(str(b.phone, 30));
        const plate = str(b.plate, 20).toUpperCase();
        const vehicle = VEHICLES.includes(b.vehicle as (typeof VEHICLES)[number]) ? (b.vehicle as string) : "motorbike";
        if (!name || phone.length < 9 || !plate) return fail("Name, phone number and plate number are required.");

        const pin = makePin();
        const salt = newSalt();
        const res = await sb
          .from("riders")
          .insert({ name, phone, plate, vehicle, pin_salt: salt, pin_hash: hashPin(pin, salt) })
          .select(RIDER_COLS)
          .single();
        if (res.error?.code === "23505") return fail("A rider with this phone number already exists.", 409);
        return json({ rider: must(res), pin });
      }

      case "update_rider": {
        const patch: Record<string, unknown> = {};
        if (b.name !== undefined) patch.name = str(b.name);
        if (b.plate !== undefined) patch.plate = str(b.plate, 20).toUpperCase();
        if (b.phone !== undefined) patch.phone = normalizePhone(str(b.phone, 30));
        if (typeof b.active === "boolean") patch.active = b.active;
        if (VEHICLES.includes(b.vehicle as (typeof VEHICLES)[number])) patch.vehicle = b.vehicle;
        const res = await sb.from("riders").update(patch).eq("id", str(b.id, 60)).select(RIDER_COLS).single();
        if (res.error?.code === "23505") return fail("Another rider already uses this phone number.", 409);
        return json({ rider: must(res) });
      }

      case "reset_pin": {
        const pin = makePin();
        const salt = newSalt();
        must(await sb.from("riders").update({ pin_salt: salt, pin_hash: hashPin(pin, salt) }).eq("id", str(b.id, 60)).select("id").single());
        return json({ pin });
      }

      /* ---------------- deliveries ---------------- */
      case "create_delivery": {
        const dest = { lat: num(b.dest_lat), lng: num(b.dest_lng) };
        const pickup = { lat: num(b.pickup_lat), lng: num(b.pickup_lng) };
        const name = str(b.customer_name);
        const phone = normalizePhone(str(b.customer_phone, 30));
        const address = str(b.address, 200);
        if (dest.lat === null || dest.lng === null || pickup.lat === null || pickup.lng === null) return fail("Pick the delivery location on the map.");
        if (!name || phone.length < 9 || !address) return fail("Customer name, phone and address are required.");

        const items = Array.isArray(b.items)
          ? (b.items as { name?: unknown; quantity?: unknown }[])
              .map((i) => ({ name: str(i.name, 80), quantity: Math.max(1, Math.floor(Number(i.quantity) || 1)) }))
              .filter((i) => i.name)
          : [];

        const row = {
          track_token: crypto.randomBytes(18).toString("base64url"),
          local_order_id: str(b.local_order_id, 60) || null,
          order_number: num(b.order_number),
          customer_name: name,
          customer_phone: phone,
          address,
          dest_lat: dest.lat,
          dest_lng: dest.lng,
          pickup_lat: pickup.lat,
          pickup_lng: pickup.lng,
          distance_m: Math.round(haversineM({ lat: pickup.lat, lng: pickup.lng }, { lat: dest.lat, lng: dest.lng })),
          items,
          total: num(b.total) ?? 0,
          delivery_fee: num(b.delivery_fee) ?? 0,
          prep_minutes: Math.min(90, Math.max(1, Math.round(num(b.prep_minutes) ?? 15))),
        };
        const d = must(await sb.from("deliveries").insert(row).select("*").single()) as Delivery;
        await recomputeEta(d.id, true);
        return json({ delivery: must(await sb.from("deliveries").select("*").eq("id", d.id).single()) });
      }

      case "link_order": {
        // connects the delivery to the order that was created on the staff computer
        must(
          await sb
            .from("deliveries")
            .update({ local_order_id: str(b.local_order_id, 60) || null, order_number: num(b.order_number) })
            .eq("id", str(b.delivery_id, 60))
            .select("id")
        );
        return json({ ok: true });
      }

      case "assign": {
        const id = str(b.delivery_id, 60);
        const riderId = str(b.rider_id, 60);
        const rider = must(await sb.from("riders").select("id,active").eq("id", riderId).single()) as { id: string; active: boolean };
        if (!rider.active) return fail("This rider is switched off.");
        const cur = must(await sb.from("deliveries").select("status").eq("id", id).single()) as { status: string };
        if (cur.status !== "pending" && cur.status !== "assigned") return fail("This delivery has already left or finished.", 409);
        must(await sb.from("deliveries").update({ rider_id: riderId, status: "assigned", assigned_at: new Date().toISOString() }).eq("id", id).select("id").single());
        await recomputeEta(id, true);
        return json({ ok: true });
      }

      case "mark_ready": {
        const id = str(b.delivery_id, 60);
        must(await sb.from("deliveries").update({ ready_at: new Date().toISOString() }).eq("id", id).is("ready_at", null).select("id"));
        await recomputeEta(id, true);
        return json({ ok: true });
      }

      case "set_status": {
        // staff override, e.g. the rider's phone died
        const status = b.status === "delivered" ? "delivered" : "picked_up";
        await applyStatus(str(b.delivery_id, 60), status);
        return json({ ok: true });
      }

      case "cancel": {
        must(
          await sb
            .from("deliveries")
            .update({ status: "cancelled", cancelled_at: new Date().toISOString() })
            .eq("id", str(b.delivery_id, 60))
            .in("status", ["pending", "assigned"])
            .select("id")
        );
        return json({ ok: true });
      }

      /* ---------------- demo data ---------------- */
      case "reset_demo":
      case "seed_demo": {
        must(await sb.from("deliveries").delete().eq("is_demo", true).select("id"));
        must(await sb.from("riders").delete().eq("is_demo", true).select("id"));
        if (b.action === "reset_demo") return json({ ok: true });

        const lat = num(b.restaurant_lat) ?? DEFAULT_RESTAURANT.lat;
        const lng = num(b.restaurant_lng) ?? DEFAULT_RESTAURANT.lng;
        const demo = buildDemoData({
          now: Date.now(),
          restaurant: { lat, lng },
          rand: mulberry32(20261203),
          uuid: () => crypto.randomUUID(),
          token: () => crypto.randomBytes(18).toString("base64url"),
        });

        const salt = newSalt();
        const riderRows = must(
          await sb
            .from("riders")
            .insert(
              demo.riders.map((r) => ({
                name: r.name, phone: r.phone, plate: r.plate, vehicle: r.vehicle,
                pin_salt: salt, pin_hash: hashPin(DEMO_RIDER_PIN, salt), is_demo: true,
              }))
            )
            .select("id,phone")
        ) as { id: string; phone: string }[];
        const idByKey = new Map(demo.riders.map((r) => [r.key, riderRows.find((x) => x.phone === r.phone)!.id]));

        for (const c of chunks(demo.deliveries, 40)) {
          must(await sb.from("deliveries").insert(c.map((d) => ({ ...d.row, track_token: d.track_token, rider_id: idByKey.get(d.riderKey) }))).select("id"));
        }
        for (const c of chunks(demo.snapshots, 300)) {
          must(await sb.from("eta_snapshots").insert(c).select("id"));
        }
        return json({ ok: true, riders: demo.riders.length, deliveries: demo.deliveries.length, rider_pin: DEMO_RIDER_PIN });
      }

      default:
        return fail("Unknown action");
    }
  });
}
