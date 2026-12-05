import { project, haversineM, lerpPoint, type LatLng } from "./geo";
import { DEFAULT_SPEED_MPS, estimateEta, kigaliHour, learnSpeed, type TripSample } from "./eta";

/**
 * Builds ~70 finished demo deliveries over the last 14 days.
 * The trips are simulated, but every ETA in them is produced by the REAL estimator,
 * which learns from the earlier simulated trips, so the accuracy charts show
 * how the algorithm behaves, not made-up numbers.
 */

export interface DemoRider {
  key: string;
  name: string;
  phone: string;
  plate: string;
  vehicle: string;
  /** the rider's true average speed in the simulation (m/s) */
  trueSpeed: number;
  drainPerHour: number;
}

const RIDERS: DemoRider[] = [
  { key: "r1", name: "Eric Niyonzima", phone: "250788000101", plate: "RE 482C", vehicle: "motorbike", trueSpeed: 4.8, drainPerHour: 7 },
  { key: "r2", name: "Aline Uwase", phone: "250788000102", plate: "RE 117K", vehicle: "motorbike", trueSpeed: 4.2, drainPerHour: 9 },
  { key: "r3", name: "Patrick Habimana", phone: "250788000103", plate: "RE 905B", vehicle: "scooter", trueSpeed: 3.7, drainPerHour: 12 },
  { key: "r4", name: "Diane Mukamana", phone: "250788000104", plate: "RE 336M", vehicle: "motorbike", trueSpeed: 4.5, drainPerHour: 8 },
  { key: "r5", name: "Samuel Nshuti", phone: "250788000105", plate: "RE 771D", vehicle: "bicycle", trueSpeed: 2.8, drainPerHour: 15 },
];

const NAMES = ["Claude M.", "Grace U.", "Jean B.", "Sandra K.", "Olivier N.", "Beatrice T.", "Kevin R.", "Alice H."];
const DISHES = ["Wagyu Beef Burger", "Truffle Fries", "Spicy Tuna Roll", "Caesar Salad", "Margherita Pizza", "Chocolate Lava Cake"];
const HOURS = [12, 12, 13, 13, 14, 16, 18, 19, 19, 20, 20, 21];

export interface DemoDelivery {
  id: string;
  track_token: string;
  riderKey: string;
  row: Record<string, unknown>;
}

export function buildDemoData(opts: {
  now: number;
  restaurant: LatLng;
  rand: () => number;
  uuid: () => string;
  token: () => string;
  count?: number;
}): { riders: DemoRider[]; deliveries: DemoDelivery[]; snapshots: Record<string, unknown>[] } {
  const { now, restaurant: rest, rand, uuid, token } = opts;
  const count = opts.count ?? 70;
  const iso = (ms: number) => new Date(ms).toISOString();

  // trips, oldest first so learning can build up
  const trips = Array.from({ length: count }, (_, i) => {
    const dayOffset = Math.floor(i / 5);
    const hour = HOURS[Math.floor(rand() * HOURS.length)];
    const day = new Date(now - dayOffset * 86400000);
    day.setUTCHours(hour - 2, Math.floor(rand() * 60), 0, 0); // hour is Kigali local time
    let created = day.getTime();
    if (created > now - 2 * 3600000) created -= 86400000;
    return { i, created };
  }).sort((a, b) => a.created - b.created);

  const global: TripSample[] = [];
  const byRider = new Map<string, TripSample[]>();
  const deliveries: DemoDelivery[] = [];
  const snapshots: Record<string, unknown>[] = [];

  trips.forEach((t, n) => {
    const rider = RIDERS[t.i % RIDERS.length];
    const id = uuid();
    const dist = 800 + rand() * 4200;
    const dest = project(rest, rand() * 360, dist);
    const distance = Math.round(haversineM(rest, dest));
    const prep = 10 + Math.floor(rand() * 9);
    const prepActual = prep + (rand() - 0.4) * 6;
    const hour = kigaliHour(t.created);
    const peak = (hour >= 11 && hour < 14) || (hour >= 17 && hour < 20);
    const speed = rider.trueSpeed * (peak ? 0.82 : 1) * (0.85 + rand() * 0.3);

    const assigned = t.created + (30 + rand() * 60) * 1000;
    const ready = t.created + prepActual * 60000;
    const toPickupS = 120 + rand() * 300;
    const pickedUp = Math.max(ready, assigned + toPickupS * 1000) + (60 + rand() * 90) * 1000;
    const rideS = Math.max(120, distance / speed);
    const delivered = pickedUp + rideS * 1000 + (60 + rand() * 60) * 1000;

    // what the estimator knew at each moment: learned from EARLIER trips only
    const globalSpeed = learnSpeed(global, hour).speedMps;
    const riderSpeed = learnSpeed(byRider.get(rider.key) ?? [], hour, globalSpeed).speedMps;
    const base = { createdAt: t.created, prepMinutes: prep, pickup: rest, dest };

    const snap = (at: number, e: ReturnType<typeof estimateEta>) =>
      snapshots.push({ delivery_id: id, computed_at: iso(at), predicted_arrival: iso(e.arrivalAt), remaining_m: Math.round(e.remainingM), phase: e.phase, method: "v1-learned" });

    const promised = estimateEta({ ...base, status: "pending", now: t.created, readyAt: null, rider: null, speedMps: globalSpeed });
    snap(t.created, promised);
    snap(assigned, estimateEta({ ...base, status: "assigned", now: assigned, readyAt: null, rider: rest, speedMps: riderSpeed }));
    snap(pickedUp, estimateEta({ ...base, status: "picked_up", now: pickedUp, readyAt: ready, rider: rest, speedMps: riderSpeed }));
    for (const f of [0.25, 0.5, 0.75]) {
      const at = pickedUp + f * rideS * 1000;
      snap(at, estimateEta({ ...base, status: "picked_up", now: at, readyAt: ready, rider: lerpPoint(rest, dest, f), speedMps: riderSpeed }));
    }

    const hours = (delivered - assigned) / 3600000;
    // one rider's phone is usually low, so the battery alerts have something to show
    const start = rider.key === "r5" ? 28 + Math.floor(rand() * 40) : 55 + Math.floor(rand() * 45);
    const end = Math.max(3, Math.round(start - rider.drainPerHour * hours * (0.8 + rand() * 0.4)));
    const pings = Math.max(4, Math.round(((delivered - pickedUp) / 1000 / 38) * (0.85 + rand() * 0.3)));

    deliveries.push({
      id,
      track_token: token(),
      riderKey: rider.key,
      row: {
        id,
        order_number: 2000 + n,
        customer_name: NAMES[Math.floor(rand() * NAMES.length)],
        customer_phone: "2507" + String(10000000 + Math.floor(rand() * 89999999)),
        address: `Demo address ${n + 1}, Kigali`,
        dest_lat: dest.lat,
        dest_lng: dest.lng,
        pickup_lat: rest.lat,
        pickup_lng: rest.lng,
        distance_m: distance,
        items: [{ name: DISHES[Math.floor(rand() * DISHES.length)], quantity: 1 + Math.floor(rand() * 3) }],
        total: 12000 + Math.floor(rand() * 48000),
        delivery_fee: 1500 + Math.floor(rand() * 2) * 1500,
        prep_minutes: prep,
        status: "delivered",
        created_at: iso(t.created),
        assigned_at: iso(assigned),
        ready_at: iso(ready),
        picked_up_at: iso(pickedUp),
        delivered_at: iso(delivered),
        eta_promised_at: iso(promised.arrivalAt),
        battery_start: start,
        battery_end: end,
        battery_min: end,
        ping_count: pings,
        bytes_sent: pings * 105,
        path_m: Math.round(distance * (1.25 + rand() * 0.2)),
        simulated: false,
        is_demo: true,
      },
    });

    const sample = { distance_m: distance, ride_s: rideS, hour };
    global.push(sample);
    byRider.set(rider.key, [...(byRider.get(rider.key) ?? []), sample]);
  });

  return { riders: RIDERS, deliveries, snapshots };
}

export const DEMO_RIDER_PIN = "1234";
export { DEFAULT_SPEED_MPS };
