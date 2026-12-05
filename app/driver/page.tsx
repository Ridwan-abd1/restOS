"use client";

import { useCallback, useState } from "react";
import {
  BatteryCharging, BatteryLow, BatteryMedium, Bike, Check, KeyRound, LogOut, MapPin, Navigation,
  Package, Phone, Radio,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  ApiError, fmtTime, minutesFrom, riderApi, riderSession, usePolling, type RiderSession,
} from "@/lib/delivery-client";
import type { RiderDelivery, RiderMe } from "@/lib/delivery-types";
import { useRiderTracker, SIM_TIME_SCALE } from "@/lib/use-rider-tracker";
import { useCurrency } from "@/lib/use-currency";
import { useMounted } from "@/lib/use-mounted";
import { cn } from "@/lib/utils";

/* This page is for the rider's phone: big buttons, one thing at a time. */

export default function DriverPage() {
  const mounted = useMounted();
  return (
    <div className="mx-auto w-full max-w-md px-4 pb-20 pt-6">
      <div className="mb-6 flex items-center gap-3">
        <div className="glass-brand flex size-11 items-center justify-center rounded-2xl">
          <Bike className="size-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">RestoOS Rider</h1>
          <p className="text-xs text-muted-foreground">Your deliveries, one tap at a time</p>
        </div>
      </div>
      {mounted ? <DriverApp /> : <div className="glass-flat h-48 animate-pulse rounded-2xl" />}
    </div>
  );
}

function DriverApp() {
  const [session, setSession] = useState<RiderSession | null>(() => riderSession.get());
  if (!session) return <Login onLogin={(s) => { riderSession.set(s); setSession(s); }} />;
  return <Dashboard session={session} onLogout={() => { riderSession.clear(); setSession(null); }} />;
}

/* ------------------------------------------------------------------ */
/* Login                                                                */
/* ------------------------------------------------------------------ */

function Login({ onLogin }: { onLogin: (s: RiderSession) => void }) {
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      onLogin(await riderApi.login(phone, pin));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not sign in");
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardContent className="space-y-4 p-6">
        <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
          <KeyRound className="size-5 text-brand-soft" /> Sign in
        </h2>
        <label className="block text-sm text-muted-foreground">
          Phone number
          <Input className="mt-1.5 h-12 text-lg" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="078 123 4567" />
        </label>
        <label className="block text-sm text-muted-foreground">
          4-digit PIN
          <Input
            className="mt-1.5 h-12 text-center text-2xl tracking-[0.5em]"
            type="password" inputMode="numeric" maxLength={4} value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            onKeyDown={(e) => e.key === "Enter" && pin.length === 4 && submit()}
          />
        </label>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <Button className="h-12 w-full text-base" disabled={busy || phone.trim().length < 9 || pin.length !== 4} onClick={submit}>
          {busy ? "Signing in..." : "Sign in"}
        </Button>
        <p className="text-xs text-zinc-500">Your manager gives you the PIN when you are registered.</p>
      </CardContent>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                            */
/* ------------------------------------------------------------------ */

function BatteryPill({ pct, charging }: { pct: number | null; charging: boolean | null }) {
  if (pct === null) return <span className="text-xs text-zinc-500">battery unknown on this browser</span>;
  const Icon = charging ? BatteryCharging : pct < 20 ? BatteryLow : BatteryMedium;
  return (
    <span className={cn("inline-flex items-center gap-1 text-sm font-semibold tabular-nums", charging ? "text-brand-soft" : pct < 20 ? "text-red-400" : pct < 35 ? "text-amber-400" : "text-zinc-200")}>
      <Icon className="size-4" /> {pct}%
    </span>
  );
}

function Dashboard({ session, onLogout }: { session: RiderSession; onLogout: () => void }) {
  const { money } = useCurrency();
  const [me, setMe] = useState<RiderMe | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [practice, setPractice] = useState(false);
  const [lowBattery, setLowBattery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const refresh = useCallback(async () => {
    try {
      setMe(await riderApi.me(session.token));
      setError(null);
      setNow(Date.now());
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) onLogout();
      else setError(e instanceof Error ? e.message : "Connection problem");
    }
  }, [session.token, onLogout]);

  usePolling(refresh, 10000);

  const current: RiderDelivery | null = me ? me.active.find((d) => d.status === "picked_up") ?? me.active[0] ?? null : null;

  const tracker = useRiderTracker({
    token: session.token,
    delivery: current,
    enabled: sharing,
    simulate: practice,
    simLowBattery: lowBattery,
    onStopped: () => {
      setSharing(false);
      void refresh();
    },
  });

  const act = async (action: "picked_up" | "delivered") => {
    if (!current) return;
    if (action === "delivered" && !confirm("Confirm: the customer has received the order?")) return;
    setBusy(true);
    try {
      await riderApi.act(session.token, { action, delivery_id: current.id });
      if (action === "delivered") setSharing(false);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  const goingToPickup = current?.status === "assigned";
  const target = current ? (goingToPickup ? { lat: current.pickup_lat, lng: current.pickup_lng } : { lat: current.dest_lat, lng: current.dest_lng }) : null;
  const eta = minutesFrom(current?.eta_at, now);

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="truncate font-semibold text-white">{session.rider.name}</p>
            <p className="text-xs text-muted-foreground">
              <span className="font-mono text-zinc-300">{session.rider.plate}</span> · {session.rider.vehicle}
            </p>
          </div>
          <div className="text-right text-xs text-muted-foreground">
            <p className="tabular-nums"><span className="text-base font-bold text-white">{me?.today.delivered ?? 0}</span> today</p>
            <p className="tabular-nums">{me?.today.km ?? 0} km</p>
          </div>
          <Button variant="ghost" size="icon" onClick={onLogout} aria-label="Sign out"><LogOut className="size-4" /></Button>
        </CardContent>
      </Card>

      {error && <p className="rounded-xl border border-red-400/30 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

      {!me ? (
        <div className="glass-flat h-40 animate-pulse rounded-2xl" />
      ) : !current ? (
        <Card>
          <CardContent className="p-8 text-center">
            <Package className="mx-auto mb-3 size-10 text-zinc-500" />
            <p className="font-semibold text-white">No delivery yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Keep this page open. A new order will appear here by itself.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardContent className="space-y-4 p-5">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">Order #{current.order_number ?? "-"}</p>
                <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", goingToPickup ? "bg-white/10 text-zinc-300" : "glass-brand")}>
                  {goingToPickup ? "Go to the restaurant" : "Deliver to customer"}
                </span>
              </div>

              <div>
                <p className="text-2xl font-bold leading-tight text-white">{current.customer_name}</p>
                <p className="mt-1 flex items-start gap-1.5 text-base text-zinc-200"><MapPin className="mt-1 size-4 shrink-0 text-brand-soft" />{current.address}</p>
              </div>

              <ul className="space-y-1 text-sm text-zinc-300">
                {current.items.map((i, k) => (<li key={k}>{i.quantity}x {i.name}</li>))}
              </ul>

              <div className="flex items-center justify-between border-t border-white/10 pt-3 text-sm">
                <span className="text-muted-foreground">Order total</span>
                <span className="font-semibold tabular-nums text-white">{money(current.total)}</span>
              </div>

              {current.eta_at && (
                <p className="text-sm text-muted-foreground">
                  Customer expects you by <span className="font-semibold text-white">{fmtTime(current.eta_at)}</span>
                  {eta !== null && ` (in ${eta} min)`}
                </p>
              )}
              {goingToPickup && !current.ready_at && <p className="text-sm text-amber-400">The kitchen is still cooking. You will be told when it is ready.</p>}

              <div className="grid grid-cols-2 gap-3">
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${target?.lat},${target?.lng}&travelmode=driving`}
                  target="_blank" rel="noreferrer"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 font-medium text-white transition-colors hover:bg-white/10"
                >
                  <Navigation className="size-4" /> Navigate
                </a>
                <a
                  href={`tel:+${current.customer_phone}`}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 font-medium text-white transition-colors hover:bg-white/10"
                >
                  <Phone className="size-4" /> Call customer
                </a>
              </div>

              <Button className="h-14 w-full text-base" disabled={busy} onClick={() => act(goingToPickup ? "picked_up" : "delivered")}>
                <Check className="size-5" /> {goingToPickup ? "I picked up the order" : "Delivered to customer"}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-3 p-5">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-semibold text-white"><Radio className="size-4 text-brand-soft" /> Share my location</h3>
                <button
                  type="button" role="switch" aria-checked={sharing} aria-label="Share my location"
                  onClick={() => setSharing((v) => !v)}
                  className={cn("relative h-8 w-14 shrink-0 rounded-full border transition-colors", sharing ? "border-brand/50 bg-brand/40" : "border-white/15 bg-white/10")}
                >
                  <span className={cn("absolute top-0.5 size-6 rounded-full bg-white shadow transition-all", sharing ? "left-7" : "left-0.5")} />
                </button>
              </div>

              {!sharing ? (
                <p className="text-sm text-muted-foreground">
                  Turn this on so the customer and the restaurant can follow you. It reports only during this delivery, and slows down by itself to save your battery and data. Keep this screen open.
                </p>
              ) : (
                <div className="space-y-2 text-sm">
                  {tracker.gps === "denied" || tracker.error ? (
                    <p className="text-amber-300">{tracker.error}</p>
                  ) : tracker.gps === "starting" ? (
                    <p className="text-muted-foreground">Finding your location...</p>
                  ) : (
                    <p className="text-brand-soft">Location is being shared{practice ? " (practice mode)" : ""}</p>
                  )}
                  <div className="glass-flat grid grid-cols-2 gap-x-4 gap-y-2 rounded-xl p-3 text-xs">
                    <span className="text-muted-foreground">Battery</span>
                    <span className="text-right"><BatteryPill pct={tracker.battery} charging={tracker.charging} /></span>
                    <span className="text-muted-foreground">Reporting every</span>
                    <span className="text-right font-semibold tabular-nums text-white">{tracker.intervalS ? `${tracker.intervalS}s` : "-"}</span>
                    <span className="text-muted-foreground">Why</span>
                    <span className="text-right text-zinc-300">{tracker.reason || "-"}</span>
                    <span className="text-muted-foreground">Reports sent</span>
                    <span className="text-right tabular-nums text-zinc-300">{tracker.sent}{tracker.queued > 0 ? ` (+${tracker.queued} waiting)` : ""}</span>
                    <span className="text-muted-foreground">Data used</span>
                    <span className="text-right tabular-nums text-zinc-300">{(tracker.bytes / 1024).toFixed(1)} KB</span>
                    <span className="text-muted-foreground">Screen stays on</span>
                    <span className="text-right text-zinc-300">{tracker.wakeLock ? "yes" : "not available"}</span>
                  </div>
                </div>
              )}

              <details className="text-xs text-zinc-500">
                <summary className="cursor-pointer select-none">Practice mode (for demos, no real GPS)</summary>
                <div className="mt-2 space-y-2">
                  <label className="flex items-center gap-2 text-zinc-300">
                    <input type="checkbox" checked={practice} disabled={sharing} onChange={(e) => setPractice(e.target.checked)} />
                    Simulate the trip, {SIM_TIME_SCALE}x faster
                  </label>
                  <label className="flex items-center gap-2 text-zinc-300">
                    <input type="checkbox" checked={lowBattery} disabled={sharing || !practice} onChange={(e) => setLowBattery(e.target.checked)} />
                    Pretend the battery is low (18%)
                  </label>
                  <p>Change these before switching location sharing on. Practice trips are marked as simulated and never used for learning.</p>
                </div>
              </details>
            </CardContent>
          </Card>

          {me.active.length > 1 && (
            <p className="text-center text-xs text-muted-foreground">{me.active.length - 1} more order{me.active.length > 2 ? "s" : ""} waiting after this one.</p>
          )}
        </>
      )}
    </div>
  );
}
