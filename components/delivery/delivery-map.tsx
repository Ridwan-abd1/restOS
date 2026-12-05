"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";
import { lerpPoint, project, type LatLng } from "@/lib/geo";
import { cn } from "@/lib/utils";

export interface MapMarker {
  id: string;
  kind: "rider" | "dest" | "restaurant";
  lat: number;
  lng: number;
  label?: string;
  /** rider markers: motion data lets the dot keep gliding between GPS reports */
  heading?: number;
  speed?: number;
  ageS?: number;
  intervalS?: number;
  tone?: "ok" | "warn" | "bad";
}

interface Props {
  markers: MapMarker[];
  center?: LatLng;
  zoom?: number;
  className?: string;
  /** tap the map to choose a point */
  onPick?: (p: LatLng) => void;
  /** zoom to show every marker when the set of markers changes */
  fitAll?: boolean;
}

interface Live {
  marker: any;
  kind: MapMarker["kind"];
  tone: string;
  target: LatLng;
  shown: LatLng;
  heading: number;
  speed: number;
  ageS0: number;
  intervalS: number;
  receivedAt: number;
  ease: { from: LatLng; start: number } | null;
}

const TONE: Record<string, string> = { ok: "#34d399", warn: "#fbbf24", bad: "#f87171" };

function iconHtml(kind: MapMarker["kind"], tone: string) {
  if (kind === "dest") return `<div style="font-size:28px;line-height:28px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))">📍</div>`;
  if (kind === "restaurant")
    return `<div style="width:32px;height:32px;border-radius:50%;background:rgba(24,24,27,.9);border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-size:16px;box-shadow:0 2px 8px rgba(0,0,0,.5)">🍽️</div>`;
  return `<div style="width:38px;height:38px;border-radius:50%;background:rgba(24,24,27,.92);border:3px solid ${TONE[tone] ?? TONE.ok};display:flex;align-items:center;justify-content:center;font-size:20px;box-shadow:0 0 0 6px ${(TONE[tone] ?? TONE.ok)}33,0 3px 10px rgba(0,0,0,.6)">🛵</div>`;
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * Where the rider is probably standing right now.
 * Between GPS reports we keep moving the dot along the last heading at the last speed
 * (for at most ~1.3 reporting intervals). When a new report arrives, the dot glides to the real
 * position over 1.5 seconds. That is how a 30-100 second reporting gap still looks live.
 */
function displayPos(s: Live, now: number): LatLng {
  const age = s.ageS0 + (now - s.receivedAt) / 1000;
  const travel = s.speed > 1 ? s.speed * Math.min(age, Math.min(90, s.intervalS * 1.3)) : 0;
  const base = travel > 0 ? project(s.target, s.heading, travel) : s.target;
  if (!s.ease) return base;
  const p = (now - s.ease.start) / 1500;
  if (p >= 1) {
    s.ease = null;
    return base;
  }
  return lerpPoint(s.ease.from, base, easeOut(p));
}

export default function DeliveryMap({ markers, center, zoom = 13, className, onPick, fitAll = true }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<{ sync: (m: MapMarker[]) => void } | null>(null);
  const latest = useRef({ markers, onPick });

  useEffect(() => {
    latest.current = { markers, onPick };
    api.current?.sync(markers);
  });

  useEffect(() => {
    let cancelled = false;
    let cleanup = () => {};

    (async () => {
      const L: any = (await import("leaflet")).default;
      if (cancelled || !box.current) return;

      const c = center ?? latest.current.markers[0] ?? { lat: -1.9441, lng: 30.0619 };
      const map = L.map(box.current, { zoomControl: true, attributionControl: true }).setView([c.lat, c.lng], zoom);
      map.attributionControl.setPrefix(false);
      L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
        maxZoom: 19,
        subdomains: "abcd",
        attribution: "&copy; OpenStreetMap contributors &copy; CARTO",
      }).addTo(map);

      map.on("click", (e: any) => latest.current.onPick?.({ lat: e.latlng.lat, lng: e.latlng.lng }));

      const live = new Map<string, Live>();
      let lastFitKey = "";

      const makeIcon = (kind: MapMarker["kind"], tone: string) =>
        L.divIcon({ html: iconHtml(kind, tone), className: "", iconSize: kind === "rider" ? [38, 38] : [32, 32], iconAnchor: kind === "dest" ? [14, 28] : [kind === "rider" ? 19 : 16, kind === "rider" ? 19 : 16] });

      const sync = (list: MapMarker[]) => {
        const now = performance.now();
        const ids = new Set(list.map((m) => m.id));

        for (const [id, s] of live) {
          if (!ids.has(id)) {
            s.marker.remove();
            live.delete(id);
          }
        }

        for (const m of list) {
          const tone = m.tone ?? "ok";
          const existing = live.get(m.id);
          if (!existing) {
            const marker = L.marker([m.lat, m.lng], { icon: makeIcon(m.kind, tone), keyboard: false }).addTo(map);
            if (m.label) marker.bindTooltip(m.label, { direction: "top", offset: [0, -14] });
            live.set(m.id, {
              marker, kind: m.kind, tone,
              target: { lat: m.lat, lng: m.lng }, shown: { lat: m.lat, lng: m.lng },
              heading: m.heading ?? 0, speed: m.speed ?? 0, ageS0: m.ageS ?? 0,
              intervalS: m.intervalS ?? 30, receivedAt: now, ease: null,
            });
            continue;
          }

          if (m.label) existing.marker.setTooltipContent?.(m.label);
          if (m.kind === "rider" && tone !== existing.tone) {
            existing.marker.setIcon(makeIcon("rider", tone));
            existing.tone = tone;
          }
          const moved = Math.abs(existing.target.lat - m.lat) > 1e-7 || Math.abs(existing.target.lng - m.lng) > 1e-7;
          if (m.kind === "rider" && moved) {
            existing.ease = { from: existing.shown, start: now };
            existing.target = { lat: m.lat, lng: m.lng };
            existing.heading = m.heading ?? existing.heading;
            existing.speed = m.speed ?? 0;
            existing.ageS0 = m.ageS ?? 0;
            existing.intervalS = m.intervalS ?? 30;
            existing.receivedAt = now;
          } else if (m.kind !== "rider") {
            existing.marker.setLatLng([m.lat, m.lng]);
          }
        }

        const key = [...ids].sort().join("|");
        if (latest.current.onPick === undefined && list.length > 0 && key !== lastFitKey && fitAll) {
          lastFitKey = key;
          if (list.length === 1) map.setView([list[0].lat, list[0].lng], Math.max(map.getZoom(), 14));
          else map.fitBounds(L.latLngBounds(list.map((m) => [m.lat, m.lng])), { padding: [50, 50], maxZoom: 16 });
        }
      };

      const timer = setInterval(() => {
        const now = performance.now();
        for (const s of live.values()) {
          if (s.kind !== "rider") continue;
          s.shown = displayPos(s, now);
          s.marker.setLatLng([s.shown.lat, s.shown.lng]);
        }
      }, 500);

      if (latest.current.onPick) box.current.style.cursor = "crosshair";
      api.current = { sync };
      sync(latest.current.markers);
      setTimeout(() => map.invalidateSize(), 150);

      cleanup = () => {
        clearInterval(timer);
        api.current = null;
        map.remove();
      };
    })();

    return () => {
      cancelled = true;
      cleanup();
    };
    // the map is created once; markers are pushed in through api.current.sync
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={box} className={cn("z-0 h-80 w-full overflow-hidden rounded-2xl border border-white/10", className)} style={{ background: "#0b0f0e" }} />;
}
