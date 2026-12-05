"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Bike, Check, MapPin, Phone } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import DeliveryMap, { type MapMarker } from "@/components/delivery/delivery-map";
import { ApiError, fmtTime, trackApi, usePolling } from "@/lib/delivery-client";
import type { TrackView } from "@/lib/delivery-types";
import { formatRwf } from "@/lib/currency";
import { cn } from "@/lib/utils";

/* What the customer sees. Always RWF, never battery or other customers' data. */

interface Held {
  etaMs: number;
  phase: string;
}

export default function TrackPage() {
  const { token } = useParams<{ token: string }>();
  const [view, setView] = useState<TrackView | null>(null);
  const [error, setError] = useState<{ text: string; notFound: boolean } | null>(null);
  const [offset, setOffset] = useState(0); // server clock minus this phone's clock
  const [fetchedAt, setFetchedAt] = useState(0);
  const [held, setHeld] = useState<Held | null>(null);
  const [tick, setTick] = useState(() => Date.now());

  const finished = view?.status === "delivered" || view?.status === "cancelled";

  const load = useCallback(async () => {
    try {
      const v = await trackApi.view(token);
      setView(v);
      setError(null);
      setOffset(v.server_now - Date.now());
      setFetchedAt(Date.now());

      // Keep the shown ETA steady: only move it when it changed by 2+ minutes or the stage changed.
      const next = v.eta_at ? new Date(v.eta_at).getTime() : null;
      setHeld((prev) => {
        if (next === null) return null;
        if (!prev || prev.phase !== (v.eta_phase ?? "") || Math.abs(next - prev.etaMs) >= 2 * 60000) {
          return { etaMs: next, phase: v.eta_phase ?? "" };
        }
        return prev;
      });
    } catch (e) {
      setError({ text: e instanceof Error ? e.message : "Connection problem", notFound: e instanceof ApiError && e.status === 404 });
    }
  }, [token]);

  usePolling(load, 5000, !finished && !error?.notFound);

  useEffect(() => {
    const id = setInterval(() => setTick(Date.now()), 15000);
    return () => clearInterval(id);
  }, []);

  if (error?.notFound) {
    return (
      <Shell>
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-lg font-semibold text-white">We could not find this delivery</p>
            <p className="mt-1 text-sm text-muted-foreground">The link may be incomplete.</p>
            <Link href="/track" className="mt-4 inline-block text-sm text-brand-soft underline">Find it with your order number</Link>
          </CardContent>
        </Card>
      </Shell>
    );
  }

  if (!view) {
    return (
      <Shell>
        {error ? <p className="text-sm text-red-400">{error.text}</p> : <div className="glass-flat h-72 animate-pulse rounded-2xl" />}
      </Shell>
    );
  }

  const nowMs = tick + offset;
  const etaMin = held ? Math.max(0, Math.round((held.etaMs - nowMs) / 60000)) : null;
  const staleReport = view.rider_pos ? view.rider_pos.age_s + (tick - fetchedAt) / 1000 > view.rider_pos.interval_s * 2.5 + 20 : false;

  const headline =
    view.status === "delivered" ? "Delivered. Enjoy your meal!" :
    view.status === "cancelled" ? "This order was cancelled" :
    view.status === "picked_up" ? "Your order is on its way" :
    view.status === "assigned" ? "A rider is collecting your order" :
    "We are preparing your order";

  const markers: MapMarker[] = [
    { id: "rest", kind: "restaurant", lat: view.restaurant.lat, lng: view.restaurant.lng, label: "Restaurant" },
    { id: "dest", kind: "dest", lat: view.dest.lat, lng: view.dest.lng, label: "You" },
    ...(view.rider_pos
      ? [{
          id: "rider", kind: "rider" as const, lat: view.rider_pos.lat, lng: view.rider_pos.lng,
          label: view.rider?.first_name ?? "Rider", heading: view.rider_pos.heading, speed: view.rider_pos.speed,
          ageS: view.rider_pos.age_s, intervalS: view.rider_pos.interval_s,
        }]
      : []),
  ];

  const steps = [
    { label: "Order received", at: view.timeline.created_at, done: true },
    { label: "Rider assigned", at: view.timeline.assigned_at, done: !!view.timeline.assigned_at },
    { label: "Food ready", at: view.timeline.ready_at, done: !!view.timeline.ready_at },
    { label: "On the way", at: view.timeline.picked_up_at, done: !!view.timeline.picked_up_at },
    { label: "Delivered", at: view.timeline.delivered_at, done: !!view.timeline.delivered_at },
  ];

  return (
    <Shell>
      <div>
        <p className="text-sm text-muted-foreground">Hi {view.customer_first_name}, order #{view.order_number ?? "-"}</p>
        <h1 className="mt-1 text-2xl font-bold leading-tight text-white">{headline}</h1>
      </div>

      {!finished && (
        <Card className="glass-brand">
          <CardContent className="p-5 text-center">
            {held ? (
              <>
                <p className="text-sm text-muted-foreground">Estimated arrival</p>
                <p className="text-5xl font-bold tabular-nums text-white">{fmtTime(held.etaMs)}</p>
                <p className="mt-1 text-sm text-zinc-300">{etaMin === 0 ? "Any moment now" : `in about ${etaMin} min`}</p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">Working out your arrival time...</p>
            )}
          </CardContent>
        </Card>
      )}

      {!finished && <DeliveryMap markers={markers} className="h-72" />}
      {staleReport && !finished && <p className="-mt-2 text-center text-xs text-zinc-500">Waiting for the rider's phone to report. The dot is an estimate.</p>}

      {view.rider && !finished && (
        <Card>
          <CardContent className="flex items-center gap-4 p-4">
            <div className="glass-brand flex size-12 shrink-0 items-center justify-center rounded-2xl"><Bike className="size-6" /></div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-white">{view.rider.first_name}</p>
              <p className="text-xs text-muted-foreground">{view.rider.vehicle} · <span className="font-mono text-zinc-300">{view.rider.plate}</span></p>
            </div>
            <a href={`tel:+${view.rider.phone}`} className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 text-sm font-medium text-white hover:bg-white/10">
              <Phone className="size-4" /> Call
            </a>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-5">
          <ol className="space-y-4">
            {steps.map((s, i) => (
              <li key={s.label} className="flex items-center gap-3">
                <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border text-xs", s.done ? "glass-brand" : "border-white/15 text-zinc-600")}>
                  {s.done ? <Check className="size-3.5" /> : i + 1}
                </span>
                <span className={cn("flex-1 text-sm", s.done ? "text-white" : "text-zinc-500")}>{s.label}</span>
                <span className="text-xs tabular-nums text-zinc-500">{s.done ? fmtTime(s.at) : ""}</span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-3 p-5 text-sm">
          <p className="flex items-start gap-2 text-zinc-300"><MapPin className="mt-0.5 size-4 shrink-0 text-brand-soft" />{view.address}</p>
          <ul className="space-y-1 border-t border-white/10 pt-3 text-zinc-300">
            {view.items.map((i, k) => (<li key={k}>{i.quantity}x {i.name}</li>))}
          </ul>
          <div className="flex justify-between border-t border-white/10 pt-3 text-zinc-400">
            <span>Delivery fee</span><span className="tabular-nums">{formatRwf(view.delivery_fee)}</span>
          </div>
          <div className="flex justify-between font-semibold text-white">
            <span>Total</span><span className="tabular-nums">{formatRwf(view.total)}</span>
          </div>
        </CardContent>
      </Card>

      <p className="pb-4 text-center text-xs text-zinc-600">
        Updated {Math.max(0, Math.round((tick - fetchedAt) / 1000))}s ago
        {!finished && " · refreshes automatically"}
      </p>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto w-full max-w-md space-y-4 px-4 pb-16 pt-6">{children}</div>;
}
