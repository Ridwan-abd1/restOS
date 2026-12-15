// @ts-nocheck
import { db, fail, handle, json } from "@/lib/server/delivery-server";
import { firstName, normalizePhone, type Delivery, type TrackView } from "@/lib/delivery-types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Row = Delivery & { rider: { name: string; plate: string; vehicle: string; phone: string } | null };

/* GET /api/track?token=...  ->  what a customer is allowed to see (no battery, no other customers) */
export async function GET(req: Request) {
  return handle(async () => {
    const token = new URL(req.url).searchParams.get("token") ?? "";
    if (token.length < 16) return fail("Tracking link not found.", 404);

    const { data, error } = await db()
      .from("deliveries")
      .select("*, rider:riders(name,plate,vehicle,phone)")
      .eq("track_token", token)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return fail("Tracking link not found.", 404);

    const d = data as Row;
    const now = Date.now();
    const onTheRoad = d.status === "picked_up" && d.last_lat !== null && d.last_lng !== null;

    const view: TrackView = {
      server_now: now,
      status: d.status,
      order_number: d.order_number,
      customer_first_name: firstName(d.customer_name),
      address: d.address,
      dest: { lat: d.dest_lat, lng: d.dest_lng },
      restaurant: { lat: d.pickup_lat, lng: d.pickup_lng },
      items: d.items,
      total: d.total,
      delivery_fee: d.delivery_fee,
      rider: d.rider && d.status !== "pending" && d.status !== "cancelled"
        ? { first_name: firstName(d.rider.name), plate: d.rider.plate, vehicle: d.rider.vehicle, phone: d.rider.phone }
        : null,
      rider_pos: onTheRoad
        ? {
            lat: d.last_lat as number,
            lng: d.last_lng as number,
            speed: d.last_speed ?? 0,
            heading: d.last_heading ?? 0,
            age_s: d.last_ping_at ? Math.max(0, (now - new Date(d.last_ping_at).getTime()) / 1000) : 0,
            interval_s: d.last_interval_s ?? 30,
          }
        : null,
      eta_at: d.status === "delivered" || d.status === "cancelled" ? null : d.eta_at,
      eta_phase: d.eta_phase,
      timeline: {
        created_at: d.created_at,
        assigned_at: d.assigned_at,
        ready_at: d.ready_at,
        picked_up_at: d.picked_up_at,
        delivered_at: d.delivered_at,
      },
    };
    return json(view);
  });
}

/* POST {order_number, phone}  ->  {token}: lets a customer find their delivery without the link */
export async function POST(req: Request) {
  return handle(async () => {
    const b = (await req.json().catch(() => ({}))) as { order_number?: unknown; phone?: unknown };
    const orderNumber = Number(b.order_number);
    const phone = normalizePhone(String(b.phone ?? ""));
    if (!Number.isInteger(orderNumber) || phone.length < 9) return fail("Enter your order number and phone number.");

    const { data, error } = await db()
      .from("deliveries")
      .select("track_token")
      .eq("order_number", orderNumber)
      .eq("customer_phone", phone)
      .order("created_at", { ascending: false })
      .limit(1);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) return fail("We could not find a delivery with those details.", 404);
    return json({ token: data[0].track_token });
  });
}
