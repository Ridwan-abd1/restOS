import { haversineM, type LatLng } from "./geo";

/* ------------------------------------------------------------------ */
/* ETA                                                                  */
/* Starting guesses live here. The system LEARNS better values from     */
/* finished deliveries (see learnSpeed) and the Analytics tab shows     */
/* how accurate it is.                                                  */
/* ------------------------------------------------------------------ */

/** Starting guess for effective straight-line speed in a city: about 14 km/h. */
export const DEFAULT_SPEED_MPS = 3.9;
export const HANDOVER_BUFFER_S = 120; // rider collects the order
export const DROPOFF_BUFFER_S = 90; // finding the door, handing over
export const DEFAULT_TO_PICKUP_S = 300; // when no rider is assigned yet

export interface EtaInput {
  status: "pending" | "assigned" | "picked_up";
  now: number; // epoch ms
  createdAt: number;
  prepMinutes: number;
  readyAt: number | null;
  pickup: LatLng;
  dest: LatLng;
  rider: LatLng | null;
  speedMps: number;
  /** 1 normally. Demo simulation runs faster so a trip finishes in minutes. */
  speedup?: number;
}

export interface EtaResult {
  arrivalAt: number;
  remainingM: number;
  phase: "preparing" | "to_pickup" | "to_customer";
}

export function estimateEta(i: EtaInput): EtaResult {
  const v = Math.max(0.5, i.speedMps) * Math.max(1, i.speedup ?? 1);
  const buffers = (n: number) => n / Math.max(1, i.speedup ?? 1);

  if (i.status === "picked_up") {
    const from = i.rider ?? i.pickup;
    const remainingM = haversineM(from, i.dest);
    const s = remainingM / v + buffers(DROPOFF_BUFFER_S);
    return { arrivalAt: i.now + s * 1000, remainingM, phase: "to_customer" };
  }

  const readyAtMs = i.readyAt ?? i.createdAt + i.prepMinutes * 60000;
  const waitReadyS = Math.max(0, (readyAtMs - i.now) / 1000);
  const toPickupM = i.rider ? haversineM(i.rider, i.pickup) : 0;
  const toPickupS = i.rider ? toPickupM / v : buffers(DEFAULT_TO_PICKUP_S);
  const rideM = haversineM(i.pickup, i.dest);
  const startS = Math.max(waitReadyS, toPickupS) + buffers(HANDOVER_BUFFER_S);
  const s = startS + rideM / v + buffers(DROPOFF_BUFFER_S);
  return {
    arrivalAt: i.now + s * 1000,
    remainingM: toPickupM + rideM,
    phase: waitReadyS > toPickupS ? "preparing" : "to_pickup",
  };
}

/* ------------------------------------------------------------------ */
/* Learning                                                             */
/* ------------------------------------------------------------------ */

export interface TripSample {
  distance_m: number; // straight line pickup -> destination
  ride_s: number; // picked up -> delivered
  hour: number; // local hour the trip started
}

export const isPeakHour = (h: number) => (h >= 11 && h < 14) || (h >= 17 && h < 20);

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * Effective speed = straight-line distance / ride time (it already includes
 * detours, junctions and stops). Blends what we learned with the prior:
 * few trips -> mostly the prior, many trips -> mostly the data.
 */
export function learnSpeed(
  samples: TripSample[],
  hour: number,
  prior: number = DEFAULT_SPEED_MPS
): { speedMps: number; n: number } {
  const valid = samples
    .filter((s) => s.ride_s >= 60 && s.distance_m > 100)
    .map((s) => ({ v: s.distance_m / s.ride_s, peak: isPeakHour(s.hour) }))
    .filter((s) => s.v >= 0.8 && s.v <= 15);

  const sameBucket = valid.filter((s) => s.peak === isPeakHour(hour));
  const pool = sameBucket.length >= 5 ? sameBucket : valid;
  if (pool.length === 0) return { speedMps: prior, n: 0 };

  const w = pool.length / (pool.length + 5);
  return { speedMps: w * median(pool.map((p) => p.v)) + (1 - w) * prior, n: pool.length };
}

/* ------------------------------------------------------------------ */
/* Adaptive GPS reporting: saves the rider's battery and data           */
/* ------------------------------------------------------------------ */

/** The only reporting intervals used, in seconds. */
export const PING_STEPS = [10, 30, 60, 100] as const;

export interface PingContext {
  phase: "to_pickup" | "to_customer";
  speedMps: number;
  distToTargetM: number;
  /** consecutive reports where the rider hardly moved */
  stillCount: number;
  battery: number | null; // 0-100, null if the browser can't tell
  charging: boolean | null;
  /** navigator.connection.effectiveType, if available */
  net: string | null;
  saveData: boolean;
}

const stepAtLeast = (s: number) => PING_STEPS.find((x) => x >= s) ?? PING_STEPS[PING_STEPS.length - 1];
const bump = (s: number) => PING_STEPS[Math.min(PING_STEPS.length - 1, PING_STEPS.indexOf(s as 10) + 1)];

/** How many seconds to wait before the next GPS report. */
export function nextPingInterval(c: PingContext): number {
  // 1. closer to the target = more frequent
  let s: number = c.distToTargetM < 400 ? 10 : c.distToTargetM < 1500 ? 30 : c.phase === "to_customer" ? 30 : 60;

  // 2. not moving = rarely
  if (c.speedMps < 0.8 || c.stillCount >= 2) s = Math.max(s, 60);
  if (c.stillCount >= 4) s = 100;

  // 3. low battery (unless charging) = rarely
  if (c.battery !== null && c.charging !== true) {
    if (c.battery < 10) s = 100;
    else if (c.battery < 20) s = Math.max(s, 60);
    else if (c.battery < 35) s = Math.max(s, 30);
  }

  // 4. weak connection or data saver = one step slower
  let step = stepAtLeast(s);
  const slow = c.net === "slow-2g" || c.net === "2g" || c.net === "3g";
  if ((slow || c.saveData) && step < 100) step = bump(step);
  return step;
}

/** Local hour in Kigali (UTC+2, no daylight saving), whatever the server's timezone. */
export const kigaliHour = (ms: number) => (new Date(ms).getUTCHours() + 2) % 24;
