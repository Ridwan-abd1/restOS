import { PING_STEPS } from "./eta";

/* Pure functions: no database, no React. Fed with rows the API fetched. */

export interface AnDelivery {
  id: string;
  rider_id: string | null;
  status: string;
  created_at: string;
  assigned_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  eta_promised_at: string | null;
  distance_m: number;
  battery_start: number | null;
  battery_end: number | null;
  battery_min: number | null;
  ping_count: number;
  bytes_sent: number;
  simulated: boolean;
}
export interface AnSnapshot {
  delivery_id: string;
  computed_at: string;
  predicted_arrival: string;
}
export interface AnRider {
  id: string;
  name: string;
}

export interface RiderStats {
  id: string;
  name: string;
  deliveries: number;
  avgRideMin: number | null;
  avgSpeedKmh: number | null;
  etaMaeMin: number | null;
  drainPerHour: number | null;
  lowBatteryTrips: number;
}

export interface Analytics {
  totals: {
    delivered: number;
    avgRideMin: number | null;
    avgTotalMin: number | null;
    /** delivered no more than 5 minutes after the promised time */
    onTimePct: number | null;
    avgDataKb: number | null;
    avgDrainPerHour: number | null;
    lowBatteryTrips: number;
  };
  accuracy: {
    /** promised ETA vs real arrival: average size of the miss, in minutes */
    promisedMaeMin: number | null;
    /** share of deliveries where the promised ETA was within 5 minutes */
    within5Pct: number | null;
    /** + = usually arrives earlier than promised, - = usually later */
    biasMin: number | null;
    byTimeToArrival: { label: string; maeMin: number | null; n: number }[];
    /** accuracy of the promise, oldest third vs newest third: is the system learning? */
    trend: { first: number | null; last: number | null };
  };
  riders: RiderStats[];
  intervalMix: { interval: number; count: number; pct: number }[];
}

const ms = (iso: string | null) => (iso ? new Date(iso).getTime() : NaN);
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const r1 = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);

const BUCKETS = [
  { label: "30+ min before", min: 30, max: Infinity },
  { label: "15-30 min before", min: 15, max: 30 },
  { label: "5-15 min before", min: 5, max: 15 },
  { label: "Under 5 min before", min: 0, max: 5 },
];

/** Minutes the promise missed by. + = arrived earlier than promised. */
function promiseError(d: AnDelivery): number | null {
  const p = ms(d.eta_promised_at);
  const a = ms(d.delivered_at);
  return Number.isFinite(p) && Number.isFinite(a) ? (p - a) / 60000 : null;
}

function drainPerHour(d: AnDelivery): number | null {
  if (d.battery_start === null || d.battery_end === null) return null;
  const from = ms(d.assigned_at) || ms(d.picked_up_at);
  const hours = (ms(d.delivered_at) - from) / 3600000;
  if (!Number.isFinite(hours) || hours < 0.08) return null;
  const drain = (d.battery_start - d.battery_end) / hours;
  return drain >= 0 ? drain : null; // negative = it was charging
}

export function buildAnalytics(input: {
  deliveries: AnDelivery[];
  snapshots: AnSnapshot[];
  riders: AnRider[];
  pingIntervals: number[];
}): Analytics {
  const done = input.deliveries
    .filter((d) => d.status === "delivered" && !d.simulated && d.delivered_at && d.picked_up_at)
    .sort((a, b) => ms(a.delivered_at) - ms(b.delivered_at));

  const rideMin = (d: AnDelivery) => (ms(d.delivered_at) - ms(d.picked_up_at)) / 60000;
  const errs = done.map(promiseError).filter((x): x is number => x !== null);

  // accuracy by how close the rider was to arriving when the estimate was made
  const doneById = new Map(done.map((d) => [d.id, d]));
  const bucketErrs: number[][] = BUCKETS.map(() => []);
  for (const s of input.snapshots) {
    const d = doneById.get(s.delivery_id);
    if (!d) continue;
    const tta = (ms(d.delivered_at) - ms(s.computed_at)) / 60000;
    const e = Math.abs((ms(s.predicted_arrival) - ms(d.delivered_at)) / 60000);
    const bi = BUCKETS.findIndex((b) => tta >= b.min && tta < b.max);
    if (bi >= 0 && Number.isFinite(e)) bucketErrs[bi].push(e);
  }

  const third = Math.max(1, Math.floor(done.length / 3));
  const maeOf = (ds: AnDelivery[]) => avg(ds.map(promiseError).filter((x): x is number => x !== null).map(Math.abs));

  const riders: RiderStats[] = input.riders
    .map((r) => {
      const mine = done.filter((d) => d.rider_id === r.id);
      return {
        id: r.id,
        name: r.name,
        deliveries: mine.length,
        avgRideMin: r1(avg(mine.map(rideMin))),
        avgSpeedKmh: r1(avg(mine.map((d) => (d.distance_m / Math.max(1, rideMin(d) * 60)) * 3.6))),
        etaMaeMin: r1(maeOf(mine)),
        drainPerHour: r1(avg(mine.map(drainPerHour).filter((x): x is number => x !== null))),
        lowBatteryTrips: mine.filter((d) => d.battery_min !== null && d.battery_min < 20).length,
      };
    })
    .filter((r) => r.deliveries > 0)
    .sort((a, b) => b.deliveries - a.deliveries);

  const counts = PING_STEPS.map((s) => ({ interval: s, count: input.pingIntervals.filter((i) => i === s).length }));
  const totalPings = counts.reduce((a, c) => a + c.count, 0);

  return {
    totals: {
      delivered: done.length,
      avgRideMin: r1(avg(done.map(rideMin))),
      avgTotalMin: r1(avg(done.map((d) => (ms(d.delivered_at) - ms(d.created_at)) / 60000))),
      onTimePct: errs.length ? Math.round((errs.filter((e) => e >= -5).length / errs.length) * 100) : null,
      avgDataKb: r1(avg(done.map((d) => d.bytes_sent / 1024))),
      avgDrainPerHour: r1(avg(done.map(drainPerHour).filter((x): x is number => x !== null))),
      lowBatteryTrips: done.filter((d) => d.battery_min !== null && d.battery_min < 20).length,
    },
    accuracy: {
      promisedMaeMin: r1(avg(errs.map(Math.abs))),
      within5Pct: errs.length ? Math.round((errs.filter((e) => Math.abs(e) <= 5).length / errs.length) * 100) : null,
      biasMin: r1(avg(errs)),
      byTimeToArrival: BUCKETS.map((b, i) => ({ label: b.label, maeMin: r1(avg(bucketErrs[i])), n: bucketErrs[i].length })),
      trend: {
        first: done.length >= 6 ? r1(maeOf(done.slice(0, third))) : null,
        last: done.length >= 6 ? r1(maeOf(done.slice(-third))) : null,
      },
    },
    riders,
    intervalMix: counts.map((c) => ({ ...c, pct: totalPings ? Math.round((c.count / totalPings) * 100) : 0 })),
  };
}
