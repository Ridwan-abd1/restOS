"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Battery, BatteryCharging, BatteryLow, Bike, CheckCircle2, CloudOff, Loader2,
  LogOut, MapPin, Navigation, PackageCheck, Phone, ShoppingBag, Wifi,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ApiError, riderApi, riderSession, usePolling, type RiderSession } from "@/lib/delivery-client";
import type { RiderDelivery, RiderMe } from "@/lib/delivery-types";
import { useCurrency } from "@/lib/use-currency";
import { useI18n } from "@/lib/i18n/use-i18n";
import { useMounted } from "@/lib/use-mounted";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------------ */
/* Types & helpers                                                     */
/* ------------------------------------------------------------------ */

type PingPoint = {
  t: number;
  la: number;
  ln: number;
  ac: number | null;
  sp: number | null;
  hd: number | null;
  b: number | null;
  c: boolean | null;
  n: string;
  i: number;
};

type BatteryInfo = { level: number; charging: boolean };

type BatteryLike = BatteryInfo & {
  addEventListener: (ev: string, fn: () => void) => void;
  removeEventListener: (ev: string, fn: () => void) => void;
};

type NavigatorWithBattery = Navigator & { getBattery?: () => Promise<BatteryLike> };

const queueKey = (deliveryId: string) => `restoPingQueue:${deliveryId}`;

const connType = () => {
  const nav = navigator as Navigator & { connection?: { effectiveType?: string } };
  return nav.connection?.effectiveType ?? "";
};

/* 5s normally → 30s under 20% battery unplugged → 60s under 10% */
const targetIntervalMs = (bat: BatteryInfo | null) =>
  bat && !bat.charging && bat.level <= 0.1 ? 60000
    : bat && !bat.charging && bat.level <= 0.2 ? 30000
    : 5000;

const readStoredQueue = (deliveryId: string): PingPoint[] => {
  try {
    const raw = localStorage.getItem(queueKey(deliveryId));
    if (!raw) return [];
    const arr = JSON.parse(raw) as PingPoint[];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
};

const STATUS_STYLE: Record<string, string> = {
  pending: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
  assigned: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
  picked_up: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400",
  delivered: "bg-emerald-500/20 text-emerald-700 dark:text-emerald-300",
  cancelled: "bg-red-500/15 text-red-600 dark:text-red-400",
};

const statusLabel = (s: string, ar: boolean) =>
  s === "pending" ? (ar ? "قيد التحضير" : "Preparing")
    : s === "assigned" ? (ar ? "بانتظار الاستلام" : "Waiting for pickup")
    : s === "picked_up" ? (ar ? "في الطريق" : "On the way")
    : s === "delivered" ? (ar ? "تم التوصيل" : "Delivered")
    : s === "cancelled" ? (ar ? "ملغي" : "Cancelled")
    : s;

/* ------------------------------------------------------------------ */
/* The GPS engine: watch → queue → flush. Survives offline.            */
/* ------------------------------------------------------------------ */

function usePingEngine(
  deliveryId: string,
  status: string,
  magicToken: string | null,
  riderToken: string | null,
  onEta: (etaMs: number) => void
) {
  const [online, setOnline] = useState(() => (typeof navigator === "undefined" ? true : navigator.onLine));
  const [queue, setQueue] = useState<PingPoint[]>(() => readStoredQueue(deliveryId));
  const [sent, setSent] = useState(0);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [battery, setBattery] = useState<BatteryInfo | null>(null);

  const argsRef = useRef({ deliveryId, status, magicToken, riderToken, onEta });
  useEffect(() => {
    argsRef.current = { deliveryId, status, magicToken, riderToken, onEta };
  });

  const queueRef = useRef<PingPoint[]>(queue);
  useEffect(() => {
    queueRef.current = queue;
    try {
      localStorage.setItem(queueKey(deliveryId), JSON.stringify(queue));
    } catch {
      /* storage full — points stay in memory */
    }
  }, [queue, deliveryId]);

  const batteryRef = useRef<BatteryInfo | null>(null);
  const lastPingAt = useRef(0);
  const flushing = useRef(false);

  const active = status === "assigned" || status === "picked_up";

  /* Battery: sample once, then listen for changes */
  useEffect(() => {
    const nav = navigator as NavigatorWithBattery;
    if (!nav.getBattery) return;
    let bat: BatteryLike | null = null;
    let cancelled = false;
    const update = () => {
      if (!bat) return;
      const info: BatteryInfo = { level: bat.level, charging: bat.charging };
      batteryRef.current = info;
      setBattery(info);
    };
    nav.getBattery()
      .then((b) => {
        if (cancelled) return;
        bat = b;
        update();
        b.addEventListener("levelchange", update);
        b.addEventListener("chargingchange", update);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      if (bat) {
        bat.removeEventListener("levelchange", update);
        bat.removeEventListener("chargingchange", update);
      }
    };
  }, []);

  /* Online / offline (initial value comes from the useState initializer) */
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  /* Send what we have (max 30 points per request, matching the server limit) */
  const flush = useCallback(async () => {
    const a = argsRef.current;
    if (flushing.current || queueRef.current.length === 0 || !navigator.onLine) return;
    if (a.status !== "assigned" && a.status !== "picked_up") return;
    flushing.current = true;
    const batch = queueRef.current.slice(0, 30);
    const body = { action: "ping", delivery_id: a.deliveryId, pings: batch, bytes: batch.length * 110 };
    try {
      const res = a.magicToken
        ? await riderApi.magic<{ ok: true; eta?: number }>(a.magicToken, body)
        : a.riderToken
          ? await riderApi.act<{ ok: true; eta?: number }>(a.riderToken, body)
          : null;
      if (res) {
        const rest = queueRef.current.slice(batch.length);
        queueRef.current = rest;
        setQueue(rest);
        setSent((s) => s + batch.length);
        if (res.eta) a.onEta(res.eta);
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        queueRef.current = []; // delivery was finished/cancelled — stop retrying
        setQueue([]);
      }
    } finally {
      flushing.current = false;
    }
  }, []);

  /* GPS: one point per interval slot */
  useEffect(() => {
    if (!active) return;
    if (!("geolocation" in navigator)) return; // shown as a note at render time
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const now = Date.now();
        const target = targetIntervalMs(batteryRef.current);
        if (lastPingAt.current && now - lastPingAt.current < target - 1500) return;
        const bat = batteryRef.current;
        const interval = lastPingAt.current
          ? Math.max(1, Math.round((now - lastPingAt.current) / 1000))
          : Math.round(target / 1000);
        const point: PingPoint = {
          t: now,
          la: pos.coords.latitude,
          ln: pos.coords.longitude,
          ac: pos.coords.accuracy != null ? Math.round(pos.coords.accuracy) : null,
          sp: pos.coords.speed != null ? Math.round(pos.coords.speed * 10) / 10 : null,
          hd: pos.coords.heading != null ? Math.round(pos.coords.heading) : null,
          b: bat ? Math.round(bat.level * 100) : null,
          c: bat ? bat.charging : null,
          n: connType(),
          i: interval,
        };
        lastPingAt.current = now;
        const next = [...queueRef.current, point];
        queueRef.current = next;
        setQueue(next);
        if (next.length >= 5) void flush();
      },
      (err) =>
        setGpsError(
          err.code === 1
            ? "Location permission is needed so the restaurant can follow the delivery."
            : "GPS is not responding. Move to an open area and retry."
        ),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 }
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [active, flush]);

  /* Flush tick + retry the moment the network returns */
  useEffect(() => {
    if (!active) return;
    const tick = () => void flush();
    const id = setInterval(tick, 10000);
    window.addEventListener("online", tick);
    return () => {
      clearInterval(id);
      window.removeEventListener("online", tick);
    };
  }, [active, flush]);

  return { online, queued: queue.length, sent, gpsError, battery, active };
}

/* ------------------------------------------------------------------ */
/* One delivery, full screen, giant buttons                            */
/* ------------------------------------------------------------------ */

function ActiveDelivery({
  delivery,
  auth,
  onChanged,
  ar,
}: {
  delivery: RiderDelivery;
  auth: { magic?: string; rider?: string };
  onChanged: () => void;
  ar: boolean;
}) {
  const fmt = useCurrency();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [etaOverride, setEtaOverride] = useState<number | null>(null);
  
  // ✅ FIX: Keep time in state so the render phase stays pure.
  // The initializer `() => Date.now()` is allowed because it only runs once on mount.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    // Tick the clock every 30 seconds so the ETA countdown updates
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  // Use Date.parse instead of new Date() to be extra safe with the compiler
  const etaMs = etaOverride ?? (delivery.eta_at ? Date.parse(delivery.eta_at) : null);

  const engine = usePingEngine(delivery.id, delivery.status, auth.magic ?? null, auth.rider ?? null, setEtaOverride);
  const gpsUnsupported = typeof navigator !== "undefined" && !("geolocation" in navigator);

  const act = async (action: "picked_up" | "delivered") => {
    // ... (keep the rest of the act function exactly the same)
    setBusy(true);
    setErr(null);
    try {
      const body = { action, delivery_id: delivery.id };
      if (auth.magic) await riderApi.magic(auth.magic, body);
      else if (auth.rider) await riderApi.act(auth.rider, body);
      onChanged();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const etaMin = etaMs ? Math.max(0, Math.round((etaMs - now) / 60000)) : null;
  const navUrl = `https://www.google.com/maps/dir/?api=1&destination=${delivery.dest_lat},${delivery.dest_lng}`;
  const done = delivery.status === "delivered";
  const cancelled = delivery.status === "cancelled";

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className={cn("inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold", STATUS_STYLE[delivery.status] ?? "glass")}>
          {statusLabel(delivery.status, ar)}
        </span>
        {etaMin !== null && !done && !cancelled && (
          <span className="text-xs font-bold text-muted-foreground">
            {ar ? "الوصول خلال" : "ETA"} ≈ {etaMin} {ar ? "دقيقة" : "min"}
          </span>
        )}
      </div>

      <Card className="glass border-0">
        <CardContent className="space-y-3 p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-lg font-black">{delivery.customer_name}</div>
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="size-3.5 shrink-0" /> {delivery.address}
              </div>
            </div>
            {delivery.customer_phone && (
              <Button
                size="sm"
                variant="outline"
                className="shrink-0"
                onClick={() => { window.location.href = `tel:${delivery.customer_phone}`; }}
              >
                <Phone className="size-4" /> {ar ? "اتصال" : "Call"}
              </Button>
            )}
          </div>
          {delivery.items.length > 0 && (
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <ShoppingBag className="size-3.5 shrink-0" />
              {delivery.items.map((i) => `${i.quantity}× ${i.name}`).join(" · ")}
            </div>
          )}
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">{ar ? "الإجمالي" : "Total"}</span>
            <span className="font-black">{fmt.money(delivery.total)}</span>
          </div>
        </CardContent>
      </Card>

      {/* GPS engine status */}
      <div className="glass rounded-xl px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className={cn("inline-flex items-center gap-1 font-bold", engine.online ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400")}>
            {engine.online ? <Wifi className="size-3.5" /> : <CloudOff className="size-3.5" />}
            {engine.online ? (ar ? "متصل" : "Online") : ar ? "غير متصل — النقاط محفوظة" : "Offline — points saved"}
          </span>
          <span className="text-muted-foreground">{ar ? "في الانتظار" : "queued"}: {engine.queued}</span>
          <span className="text-muted-foreground">{ar ? "أُرسلت" : "sent"}: {engine.sent}</span>
          {engine.battery && (
            <span className={cn("inline-flex items-center gap-1", engine.battery.level <= 0.2 && !engine.battery.charging ? "text-red-500" : "text-muted-foreground")}>
              {engine.battery.charging ? <BatteryCharging className="size-3.5" /> : engine.battery.level <= 0.2 ? <BatteryLow className="size-3.5" /> : <Battery className="size-3.5" />}
              {Math.round(engine.battery.level * 100)}%
            </span>
          )}
        </div>
        {engine.gpsError && <div className="mt-1 font-bold text-amber-600 dark:text-amber-400">{engine.gpsError}</div>}
        {engine.active && gpsUnsupported && (
          <div className="mt-1 font-bold text-amber-600 dark:text-amber-400">GPS is not available on this device.</div>
        )}
      </div>

      {err && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm font-medium text-red-600 dark:text-red-400">
          {err}
        </div>
      )}

      {done ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-5 text-center">
          <CheckCircle2 className="mx-auto mb-1 size-9 text-emerald-600 dark:text-emerald-400" />
          <div className="text-lg font-black">{ar ? "تم التوصيل — أحسنت!" : "Delivered — well done!"}</div>
        </div>
      ) : cancelled ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-5 text-center font-bold text-red-600 dark:text-red-400">
          {ar ? "أُلغيت هذه الرحلة." : "This delivery was cancelled."}
        </div>
      ) : (
        <div className="space-y-2">
          <Button variant="outline" className="w-full" onClick={() => window.open(navUrl, "_blank", "noopener")}>
            <Navigation className="size-4" /> {ar ? "فتح الملاحة" : "Open navigation"}
          </Button>
          {delivery.status === "assigned" && (
            <Button size="lg" disabled={busy} onClick={() => void act("picked_up")} className="w-full py-6 text-base font-black">
              {busy ? <Loader2 className="size-5 animate-spin" /> : <PackageCheck className="size-5" />}
              {ar ? "استلمت الطلب" : "I PICKED IT UP"}
            </Button>
          )}
          {delivery.status === "picked_up" && (
            <Button size="lg" disabled={busy} onClick={() => void act("delivered")} className="w-full py-6 text-base font-black">
              {busy ? <Loader2 className="size-5 animate-spin" /> : <CheckCircle2 className="size-5" />}
              {ar ? "تم التوصيل" : "I DELIVERED IT"}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Magic mode: one link, one delivery, zero login                      */
/* ------------------------------------------------------------------ */

function MagicDriver({ token, ar }: { token: string; ar: boolean }) {
  const [delivery, setDelivery] = useState<RiderDelivery | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await riderApi.magicView(token);
      setDelivery(res.delivery);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load this delivery.");
    }
  }, [token]);

  /* usePolling fires immediately on mount — that is our first load */
  usePolling(load, 45000, !delivery || (delivery.status !== "delivered" && delivery.status !== "cancelled"));

  if (err && !delivery) {
    return (
      <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-center">
        <div className="text-lg font-black text-red-600 dark:text-red-400">{ar ? "الرابط غير صالح" : "Link not valid"}</div>
        <div className="mt-1 text-sm text-muted-foreground">{err}</div>
      </div>
    );
  }
  if (!delivery) {
    return (
      <div className="flex items-center justify-center gap-2 p-10 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" /> {ar ? "جارٍ التحميل…" : "Loading…"}
      </div>
    );
  }
  return <ActiveDelivery key={delivery.id} delivery={delivery} auth={{ magic: token }} onChanged={() => void load()} ar={ar} />;
}

/* ------------------------------------------------------------------ */
/* Pro mode: phone + PIN login, then the rider's own dashboard         */
/* ------------------------------------------------------------------ */

function RiderLogin({ onLogin, ar }: { onLogin: (s: RiderSession) => void; ar: boolean }) {
  const [phone, setPhone] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setErr(null);
    try {
      const s = await riderApi.login(phone, pin);
      riderSession.set(s);
      onLogin(s);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Login failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="glass border-0">
      <CardContent className="space-y-3 p-5">
        <div className="flex items-center gap-2 text-lg font-black">
          <Bike className="size-5" /> {ar ? "دخول السائقين" : "Rider sign in"}
        </div>
        <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={ar ? "رقم الهاتف" : "Phone number"} inputMode="tel" />
        <Input
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
          placeholder={ar ? "الرمز السري (4 أرقام)" : "PIN (4 digits)"}
          inputMode="numeric"
          type="password"
        />
        {err && <div className="text-sm font-bold text-red-600 dark:text-red-400">{err}</div>}
        <Button
          size="lg"
          disabled={busy || pin.length !== 4 || phone.trim().length < 9}
          onClick={() => void submit()}
          className="w-full font-black"
        >
          {busy ? <Loader2 className="size-5 animate-spin" /> : null}
          {ar ? "دخول" : "Sign in"}
        </Button>
      </CardContent>
    </Card>
  );
}

function ProDriver({ deliveryId, ar }: { deliveryId: string; ar: boolean }) {
  const router = useRouter();
  const [session, setSession] = useState<RiderSession | null>(() => riderSession.get());
  const [me, setMe] = useState<RiderMe | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadMe = useCallback(async (token: string) => {
    try {
      setMe(await riderApi.me(token));
      setErr(null);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        riderSession.clear();
        setSession(null);
        setMe(null);
      } else {
        setErr(e instanceof Error ? e.message : "Could not load your deliveries.");
      }
    }
  }, []);

  /* usePolling fires immediately when `enabled` flips true (login / mount
     with a saved session), so no separate loading effect is needed */
  usePolling(() => {
    const s = riderSession.get();
    if (s) void loadMe(s.token);
  }, 30000, !!session);

  if (!session) return <RiderLogin onLogin={setSession} ar={ar} />;

  const current = deliveryId ? me?.active.find((d) => d.id === deliveryId) ?? null : null;

  if (current) {
    return (
      <div className="space-y-3">
        <Button variant="ghost" size="sm" onClick={() => router.push("/driver")} className="gap-1 text-muted-foreground">
          ← {ar ? "رجوع" : "Back"}
        </Button>
        <ActiveDelivery
          key={current.id}
          delivery={current}
          auth={{ rider: session.token }}
          onChanged={() => void loadMe(session.token)}
          ar={ar}
        />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="glass flex items-center justify-between rounded-xl px-4 py-3">
        <div>
          <div className="font-black">{me?.rider.name ?? session.rider.name}</div>
          <div className="text-xs text-muted-foreground">{me?.rider.plate || session.rider.plate}</div>
        </div>
        <Button variant="ghost" size="sm" onClick={() => { riderSession.clear(); setSession(null); setMe(null); }} className="gap-1 text-muted-foreground">
          <LogOut className="size-3.5" /> {ar ? "خروج" : "Log out"}
        </Button>
      </div>

      {me && (
        <div className="glass rounded-xl px-4 py-3 text-sm">
          <span className="font-black">{ar ? "اليوم" : "Today"}:</span>{" "}
          <span className="font-bold">{me.today.delivered}</span> {ar ? "توصيلات" : "delivered"} ·{" "}
          <span className="font-bold">{me.today.km}</span> {ar ? "كم" : "km"}
        </div>
      )}

      {err && <div className="text-sm font-bold text-red-600 dark:text-red-400">{err}</div>}

      {me && me.active.length === 0 && (
        <div className="rounded-xl border border-dashed border-foreground/15 p-8 text-center text-muted-foreground">
          {ar ? "لا توجد توصيلات نشطة الآن." : "No active deliveries right now."}
        </div>
      )}

      {me?.active.map((d) => (
        <button key={d.id} onClick={() => router.push(`/driver/${d.id}`)} className="glass glass-hover w-full rounded-xl px-4 py-3 text-start">
          <div className="flex items-center justify-between">
            <span className="font-black">{d.customer_name}</span>
            <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold", STATUS_STYLE[d.status] ?? "glass")}>
              {statusLabel(d.status, ar)}
            </span>
          </div>
          <div className="mt-0.5 flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="size-3.5 shrink-0" /> {d.address}
          </div>
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page shell: ?t=<token> → magic mode, otherwise pro mode             */
/* ------------------------------------------------------------------ */

export default function DriverPage() {
  const params = useParams<{ orderId?: string }>();
  const mounted = useMounted();
  const { locale } = useI18n();
  const ar = locale === "ar";

  if (!mounted) return null;

  const magicToken = new URLSearchParams(window.location.search).get("t")?.trim() ?? "";
  const deliveryId = params.orderId ?? "";

  return (
    <main className="mx-auto w-full max-w-md space-y-4 p-4 pb-24">
      <header className="flex items-center gap-2 pt-2">
        <span className="grid size-9 place-items-center rounded-xl bg-black text-white dark:bg-white dark:text-black">
          <Bike className="size-5" />
        </span>
        <div>
          <h1 className="text-xl font-black leading-tight">{ar ? "التوصيل" : "Delivery"}</h1>
          <p className="text-xs text-muted-foreground">{ar ? "رحلة التوصيل الحالية" : "Your current delivery run"}</p>
        </div>
      </header>
      {magicToken.length >= 16 ? <MagicDriver token={magicToken} ar={ar} /> : <ProDriver deliveryId={deliveryId} ar={ar} />}
    </main>
  );
}