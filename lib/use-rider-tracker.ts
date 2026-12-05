"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from "react";
import { ApiError, riderApi } from "./delivery-client";
import { bearingDeg, haversineM, lerpPoint, project, type LatLng } from "./geo";
import { nextPingInterval, type PingContext } from "./eta";
import type { PingWire, RiderDelivery } from "./delivery-types";

/** Practice mode runs the trip this many times faster than real life. */
export const SIM_TIME_SCALE = 6;
const SIM_SPEED_MPS = 4.5;
const SIM_DRAIN_PER_MIN = 0.35; // % of battery per simulated minute (exaggerated so it is visible)

export interface TrackerInfo {
  gps: "off" | "starting" | "ok" | "denied" | "error";
  /** the reporting interval currently in use, in (real or simulated) seconds */
  intervalS: number | null;
  reason: string;
  battery: number | null;
  charging: boolean | null;
  net: string | null;
  sent: number;
  /** bytes of GPS data sent in this session (payload only) */
  bytes: number;
  queued: number;
  lastFixAt: number | null;
  wakeLock: boolean;
  error: string | null;
}

const IDLE: TrackerInfo = {
  gps: "off", intervalS: null, reason: "", battery: null, charging: null, net: null,
  sent: 0, bytes: 0, queued: 0, lastFixAt: null, wakeLock: false, error: null,
};

export function intervalReason(c: PingContext, interval: number): string {
  if (c.battery !== null && c.charging !== true && c.battery < 35) return `Saving battery (${c.battery}%)`;
  if (c.saveData || c.net === "slow-2g" || c.net === "2g" || c.net === "3g") return "Weak connection: saving data";
  if (c.stillCount >= 2) return "You are standing still";
  if (c.distToTargetM < 400) return "Close to the stop: reporting more often";
  return interval <= 30 ? "On the move" : "Far from the stop";
}

const r5 = (n: number) => Math.round(n * 1e5) / 1e5;
const r1 = (n: number) => Math.round(n * 10) / 10;

function getPosition(highAccuracy: boolean): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: highAccuracy,
      timeout: 20000,
      maximumAge: 8000,
    })
  );
}

export function useRiderTracker(o: {
  token: string;
  delivery: RiderDelivery | null;
  enabled: boolean;
  simulate: boolean;
  simLowBattery: boolean;
  /** called when the server says this delivery is no longer ours */
  onStopped?: (why: string) => void;
}): TrackerInfo {
  const [info, setInfo] = useState<TrackerInfo>(IDLE);
  const stopped = useRef(o.onStopped);
  useEffect(() => {
    stopped.current = o.onStopped;
  });

  const d = o.delivery;
  const deliveryId = d?.id ?? null;
  const status = d?.status ?? null;

  useEffect(() => {
    if (!o.enabled || !d || (d.status !== "assigned" && d.status !== "picked_up")) return;

    const patch = (p: Partial<TrackerInfo>) => setInfo((prev) => ({ ...prev, ...p }));
    const nav: any = navigator;
    const simulate = o.simulate;

    const phase: PingContext["phase"] = d.status === "assigned" ? "to_pickup" : "to_customer";
    const pickup: LatLng = { lat: d.pickup_lat, lng: d.pickup_lng };
    const dest: LatLng = { lat: d.dest_lat, lng: d.dest_lng };
    const target = phase === "to_pickup" ? pickup : dest;

    let halted = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let wake: any = null;
    let batteryMgr: any = null;
    let still = 0;
    let sent = 0;
    let bytes = 0;
    let last: { lat: number; lng: number; t: number; hd: number } | null = null;

    const qKey = `restoPingQueue:${d.id}`;
    let queue: PingWire[] = [];
    try {
      queue = JSON.parse(localStorage.getItem(qKey) ?? "[]") as PingWire[];
    } catch {
      queue = [];
    }
    const saveQueue = () => {
      try {
        localStorage.setItem(qKey, JSON.stringify(queue));
      } catch {
        /* storage full or blocked: keep the queue in memory only */
      }
    };

    /* ---- practice route: a straight leg with a little sideways wobble ---- */
    const from: LatLng = phase === "to_pickup" ? project(pickup, 200, 1500) : pickup;
    const legLen = haversineM(from, target);
    const legHeading = bearingDeg(from, target);
    const simStart = Date.now();
    let simBatteryStart = o.simLowBattery ? 18 : 82;
    const simAt = () => {
      const simSeconds = ((Date.now() - simStart) / 1000) * SIM_TIME_SCALE;
      const dist = Math.min(legLen, simSeconds * SIM_SPEED_MPS);
      const base = lerpPoint(from, target, legLen > 0 ? dist / legLen : 1);
      const p = project(base, legHeading + 90, Math.sin(dist / 180) * 14);
      return { ...p, moving: dist < legLen, battery: Math.max(4, Math.round(simBatteryStart - (SIM_DRAIN_PER_MIN * simSeconds) / 60)) };
    };

    /* ---- keep the screen on (browsers pause GPS pages when the screen sleeps) ---- */
    const lockScreen = async () => {
      try {
        wake = await nav.wakeLock?.request("screen");
        patch({ wakeLock: !!wake });
      } catch {
        patch({ wakeLock: false });
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void lockScreen();
    };

    const flush = async () => {
      if (queue.length === 0 || halted) return;
      const batch = queue.slice(0, 20);
      const payload = JSON.stringify(batch);
      try {
        await riderApi.act(o.token, { action: "ping", delivery_id: d.id, pings: batch, bytes: payload.length, speedup: simulate ? SIM_TIME_SCALE : 1 });
        queue = queue.slice(batch.length);
        sent += batch.length;
        bytes += payload.length;
        saveQueue();
      } catch (e) {
        if (e instanceof ApiError && (e.status === 409 || e.status === 401 || e.status === 403)) {
          halted = true;
          queue = [];
          saveQueue();
          stopped.current?.(e.message);
          return;
        }
        saveQueue(); // offline or server hiccup: keep the points and try again later
      }
    };
    const onOnline = () => void flush();

    const tick = async () => {
      if (halted) return;
      try {
        let la: number, ln: number, ac = 10, sp = 0, hd = last?.hd ?? 0;
        let battery: number | null;
        let charging: boolean | null;

        if (simulate) {
          const s = simAt();
          la = s.lat;
          ln = s.lng;
          sp = s.moving ? SIM_SPEED_MPS : 0;
          hd = legHeading;
          battery = s.battery;
          charging = false;
        } else {
          const lowBattery = batteryMgr && batteryMgr.level < 0.15 && !batteryMgr.charging;
          const pos = await getPosition(!lowBattery);
          la = pos.coords.latitude;
          ln = pos.coords.longitude;
          ac = pos.coords.accuracy;
          const now = Date.now();
          if (Number.isFinite(pos.coords.speed as number)) sp = pos.coords.speed as number;
          else if (last && now > last.t) sp = haversineM(last, { lat: la, lng: ln }) / ((now - last.t) / 1000);
          if (Number.isFinite(pos.coords.heading as number)) hd = pos.coords.heading as number;
          else if (last && haversineM(last, { lat: la, lng: ln }) > 10) hd = bearingDeg(last, { lat: la, lng: ln });
          battery = batteryMgr ? Math.round(batteryMgr.level * 100) : null;
          charging = batteryMgr ? !!batteryMgr.charging : null;
        }

        // apparent speed in practice mode runs time-compressed so the map dot matches what is on screen
        const apparentSpeed = simulate ? sp * SIM_TIME_SCALE : sp;
        still = sp < 0.8 ? still + 1 : 0;
        last = { lat: la, lng: ln, t: Date.now(), hd };

        const conn = nav.connection;
        const net: string | null = conn?.effectiveType ?? null;
        const ctx: PingContext = {
          phase, speedMps: sp, distToTargetM: haversineM({ lat: la, lng: ln }, target),
          stillCount: still, battery, charging, net, saveData: !!conn?.saveData,
        };
        const interval = nextPingInterval(ctx);

        queue.push({
          t: Date.now(), la: r5(la), ln: r5(ln), ac: Math.round(ac), sp: r1(apparentSpeed), hd: Math.round(hd),
          ...(battery !== null ? { b: battery } : {}),
          ...(charging !== null ? { c: charging } : {}),
          ...(net ? { n: net } : {}),
          i: interval,
          ...(simulate ? { s: true } : {}),
        });
        if (queue.length > 200) queue.splice(0, queue.length - 200);
        saveQueue();
        await flush();

        patch({
          gps: "ok", intervalS: interval, reason: intervalReason(ctx, interval), battery, charging, net,
          sent, bytes, queued: queue.length, lastFixAt: Date.now(), error: null,
        });
        if (!halted) timer = setTimeout(tick, (simulate ? interval / SIM_TIME_SCALE : interval) * 1000);
      } catch (e) {
        if (halted) return;
        const code = (e as GeolocationPositionError)?.code;
        if (code === 1) {
          patch({ gps: "denied", error: "Location permission was denied. Allow location for this site in your browser settings." });
          return; // do not keep asking
        }
        patch({ gps: "error", error: code === 3 ? "Could not get a GPS fix. Move to open sky." : "Location problem. Retrying..." });
        timer = setTimeout(tick, 15000);
      }
    };

    // start: read battery first so the first report already knows it
    const ready: Promise<void> = nav.getBattery
      ? nav.getBattery().then((b: any) => { batteryMgr = b; }).catch(() => {})
      : Promise.resolve();
    void ready.then(() => {
      if (halted) return;
      if (simulate && batteryMgr && !o.simLowBattery) simBatteryStart = Math.round(batteryMgr.level * 100);
      patch({ gps: "starting", error: null });
      void lockScreen();
      void tick();
    });

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);

    return () => {
      halted = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      try {
        void wake?.release?.();
      } catch {
        /* already released */
      }
      setInfo(IDLE);
    };
    // The loop restarts only when sharing is switched, or the delivery or its stage changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [o.enabled, o.token, o.simulate, o.simLowBattery, deliveryId, status]);

  return info;
}
