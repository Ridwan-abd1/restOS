"use client";
import { useCallback, useState } from "react";
import {
  BatteryCharging, BatteryLow, BatteryMedium, Bike, Check, Clock, Copy, ExternalLink, MapPin, MessageCircle, Plus, Truck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader, PageShell } from "@/components/page-header";
import DeliveryMap, { type MapMarker } from "@/components/delivery/delivery-map";
import NewDeliveryDialog from "@/components/delivery/new-delivery-dialog";
import RidersPanel from "@/components/delivery/riders-panel";
import AnalyticsPanel from "@/components/delivery/analytics-panel";
import {
  ApiError, STAFF_KEY, fmtTime, getRestaurant, minutesFrom, saveRestaurant, staffApi, usePolling,
} from "@/lib/delivery-client";
import type { Analytics } from "@/lib/delivery-analytics";
import type { Delivery, LiveView, Rider } from "@/lib/delivery-types";
import { storage, type Order } from "@/lib/storage";
import { useCurrency } from "@/lib/use-currency";
import { useMounted } from "@/lib/use-mounted";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/use-i18n";

function syncLocalOrders(v: LiveView) {
  const riderName = new Map(v.riders.map((r) => [r.id, r.name]));
  const orders = storage.getOrders();
  for (const d of [...v.active, ...v.recent]) {
    if (!d.local_order_id) continue;
    const o = orders.find((x) => x.id === d.local_order_id);
    if (!o) continue;
    const patch: Partial<Order> = {};
    const driver = d.rider_id ? riderName.get(d.rider_id) : undefined;
    if (driver && o.driver_name !== driver) patch.driver_name = driver;
    if (d.status === "picked_up" && o.status !== "out_for_delivery" && o.status !== "delivered") {
      patch.status = "out_for_delivery";
      patch.delivery_status = "out_for_delivery";
    }
    if (d.status === "delivered" && o.status !== "delivered") {
      patch.status = "delivered";
      patch.delivery_status = "delivered";
      patch.delivered_at = d.delivered_at ?? new Date().toISOString();
    }
    if (Object.keys(patch).length > 0) storage.updateOrder(o.id, patch);
    if ((d.status === "pending" || d.status === "assigned") && !d.ready_at && o.status === "ready") {
      void staffApi.post({ action: "mark_ready", delivery_id: d.id }).catch(() => {});
    }
  }
}

const ageText = (s: number) => (s < 90 ? `${Math.round(s)}s` : `${Math.round(s / 60)} min`);

function lastSeenS(d: Delivery, now: number): number | null {
  return d.last_ping_at ? Math.max(0, (now - new Date(d.last_ping_at).getTime()) / 1000) : null;
}

function isStale(d: Delivery, now: number): boolean {
  const age = lastSeenS(d, now);
  return d.status === "picked_up" && age !== null && age > (d.last_interval_s ?? 30) * 2.5 + 20;
}

function riderTone(d: Delivery, now: number): "ok" | "warn" | "bad" {
  const b = d.last_battery;
  if (b !== null && b < 10 && d.last_charging !== true) return "bad";
  if ((b !== null && b < 20 && d.last_charging !== true) || isStale(d, now)) return "warn";
  return "ok";
}

function buildAlerts(v: LiveView, riderById: Map<string, Rider>) {
  const out: { level: "bad" | "warn"; text: string }[] = [];
  for (const d of v.active) {
    const who = d.rider_id ? riderById.get(d.rider_id)?.name ?? "Rider" : "";
    const b = d.last_battery;
    if (who && b !== null && b < 20 && d.last_charging !== true) {
      out.push({ level: b < 10 ? "bad" : "warn", text: `${who}'s phone is at ${b}%. Reporting has slowed to save battery.` });
    }
    if (who && isStale(d, v.server_now)) {
      out.push({ level: "warn", text: `No location from ${who} for ${ageText(lastSeenS(d, v.server_now) ?? 0)} (order #${d.order_number ?? "-"}).` });
    }
    if (d.status === "pending" && v.server_now - new Date(d.created_at).getTime() > 5 * 60000) {
      out.push({ level: "warn", text: `Order #${d.order_number ?? "-"} has waited ${ageText((v.server_now - new Date(d.created_at).getTime()) / 1000)} without a rider.` });
    }
  }
  return out;
}

function BatteryPill({ pct, charging }: { pct: number | null; charging: boolean | null }) {
  const { t } = useI18n();
  if (pct === null) return <span className="text-xs text-zinc-500">{t("delivery.batteryUnknown")}</span>;
  const Icon = charging ? BatteryCharging : pct < 20 ? BatteryLow : BatteryMedium;
  const tone = charging ? "text-brand-soft" : pct < 10 ? "text-red-400" : pct < 35 ? "text-amber-400" : "text-zinc-300";
  return (
    <span className={cn("inline-flex items-center gap-1 text-xs font-medium tabular-nums", tone)}>
      <Icon className="size-3.5" /> {pct}%
    </span>
  );
}

const selectCls = "glass-input h-8 rounded-lg px-2 text-sm [&>option]:bg-popover [&>option]:text-foreground";

function DeliveryCard({
  d, rider, riders, now, busy, onAssign, onReady, onCancel, onDeliver, onCopy, onCopyRider,
}: {
  d: Delivery;
  rider?: Rider;
  riders: Rider[];
  now: number;
  busy: boolean;
  onAssign: (riderId: string) => void;
  onReady: () => void;
  onCancel: () => void;
  onDeliver: () => void;
  onCopy: () => void;
  onCopyRider: () => void;   // ← ADD THIS LINE
}) {
  const { money } = useCurrency();
  const { t, locale } = useI18n();
  const eta = minutesFrom(d.eta_at, now);
  const seen = lastSeenS(d, now);

  const getStatusLabel = (status: string) => {
    switch (status) {
      case "pending": return t("delivery.needsRider");
      case "assigned": return t("delivery.riderAssigned");
      case "picked_up": return t("delivery.onTheWay");
      case "delivered": return t("orders.delivered");
      case "cancelled": return t("common.cancel");
      default: return status;
    }
  };

  return (
    <div className="glass-flat space-y-3 rounded-2xl p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-white">
            #{d.order_number ?? "-"} <span className="font-normal text-zinc-300">{d.customer_name}</span>
          </p>
          <p className="mt-0.5 flex items-start gap-1 text-xs text-muted-foreground">
            <MapPin className="mt-0.5 size-3 shrink-0" /> <span className="line-clamp-2">{d.address}</span>
          </p>
        </div>
        <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", d.status === "picked_up" ? "glass-brand" : "bg-white/10 text-zinc-300")}>
          {getStatusLabel(d.status)}
        </span>
      </div>
      <p className="line-clamp-1 text-xs text-zinc-400">
        {d.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")} · {money(d.total)}
      </p>
      {d.status !== "delivered" && d.status !== "cancelled" && (
        <p className="flex items-center gap-1.5 text-sm text-zinc-200">
          <Clock className="size-3.5 text-brand-soft" />
          {d.eta_at ? (
            <>
              ETA <span className="font-semibold text-white">{fmtTime(d.eta_at)}</span>
              {eta !== null && <span className="text-muted-foreground"> ({t("delivery.inMin")} {eta} {t("delivery.min")})</span>}
            </>
          ) : (
            t("delivery.etaPending")
          )}
          {!d.ready_at && d.status !== "picked_up" && <span className="ml-1 text-xs text-amber-400">{t("delivery.foodNotReady")}</span>}
        </p>
      )}
      {rider && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-300">
          <span className="font-medium text-white">{rider.name}</span>
          <span className="font-mono text-zinc-400">{rider.plate}</span>
          <BatteryPill pct={d.last_battery} charging={d.last_charging} />
          {seen !== null ? (
            <span className={cn(isStale(d, now) ? "text-amber-400" : "text-zinc-500")}>
              {t("delivery.seenAgo")} {ageText(seen)} {t("delivery.ago")} · {t("delivery.every")} {d.last_interval_s ?? "-"}s
            </span>
          ) : (
            <span className="text-zinc-500">{t("delivery.noLocationYet")}</span>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {(d.status === "pending" || d.status === "assigned") && (
          <select
            className={selectCls}
            value={d.rider_id ?? ""}
            disabled={busy}
            onChange={(e) => e.target.value && onAssign(e.target.value)}
            aria-label={t("delivery.assignRider")}
          >
            <option value="">{d.status === "pending" ? t("delivery.assignRider") : t("delivery.changeRider")}</option>
            {riders.map((r) => (
              <option key={r.id} value={r.id}>{r.name} · {r.plate}</option>
            ))}
          </select>
        )}
        {(d.status === "pending" || d.status === "assigned") && !d.ready_at && (
          <Button size="sm" variant="outline" disabled={busy} onClick={onReady} className="gap-1">
            <Check className="size-3.5" /> {t("delivery.foodReady")}
          </Button>
        )}
        {(d.status === "picked_up" || d.status === "assigned") && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={onDeliver}>{t("delivery.markDelivered")}</Button>
        )}
        {(d.status === "pending" || d.status === "assigned") && (
          <Button size="sm" variant="ghost" disabled={busy} onClick={onCancel} className="text-red-400">{t("delivery.cancel")}</Button>
        )}
        <Button size="sm" variant="ghost" onClick={onCopy} className="gap-1">
          <Copy className="size-3.5" /> {t("delivery.link")}
        </Button>
        {(d.status === "assigned" || d.status === "picked_up") && (
          <Button size="sm" variant="ghost" onClick={onCopyRider} className="gap-1">
            <Bike className="size-3.5" /> {locale === "ar" ? "رابط السائق" : "Rider link"}
          </Button>
        )}
        
        <a href={`/track/${d.track_token}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white">
          <ExternalLink className="size-3.5" /> {t("delivery.open")}
        </a>
      </div>
    </div>
  );
}

function LocalPosDeliveries() {
  const { t } = useI18n();
  const localOrders = storage.getOrders().filter((o) => o.type === "delivery" && o.status !== "delivered");
  if (localOrders.length === 0) return null;

  return (
    <div className="space-y-3">
      <h3 className="flex items-center justify-between text-sm font-semibold text-zinc-300">
        {t("delivery.localPosDeliveries")}
        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs text-amber-300 tabular-nums">{localOrders.length}</span>
      </h3>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {localOrders.map((o) => (
          <div key={o.id} className="glass-flat space-y-2 rounded-2xl border border-amber-400/20 p-4">
            <div className="flex items-start justify-between">
              <p className="font-semibold text-white">#{o.order_number} {o.customer_name}</p>
              <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[11px] font-medium text-amber-300">{o.status}</span>
            </div>
            {o.delivery_address && (
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <MapPin className="size-3" /> {o.delivery_address}
              </p>
            )}
            <p className="text-xs text-zinc-400">
              {o.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")} · {o.total} RWF
            </p>
            <div className="flex gap-3 border-t border-white/5 pt-2">
              <a href={`/track/${o.order_number}`} target="_blank" className="text-xs text-brand-soft underline">
                {t("orders.track")}
              </a>
              {o.customer_phone && (
                <a
                  href={`https://wa.me/${o.customer_phone.replace(/\D/g, "")}`}
                  target="_blank"
                  className="flex items-center gap-1 text-xs text-emerald-400 underline"
                >
                  <MessageCircle className="size-3" /> {t("orders.whatsapp")}
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DeliveryPage() {
  const mounted = useMounted();
  const { t } = useI18n();
  if (!mounted) {
    return (
      <>
        <PageHeader icon={Truck} title={t("delivery.title")} description={t("delivery.description")} />
        <PageShell>
          <div className="glass-flat h-72 animate-pulse rounded-2xl" />
        </PageShell>
      </>
    );
  }
  return <DeliveryBody />;
}

function DeliveryBody() {
  const [tab, setTab] = useState<"live" | "riders" | "analytics">("live");
  const [live, setLive] = useState<LiveView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needPass, setNeedPass] = useState(false);
  const [pass, setPass] = useState("");
  const [restaurant, setRestaurant] = useState(() => getRestaurant());
  const [showNew, setShowNew] = useState(false);
  const [showLoc, setShowLoc] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [anError, setAnError] = useState<string | null>(null);
  const [anBusy, setAnBusy] = useState(false);
  const { t, locale } = useI18n();

  const refresh = useCallback(async () => {
    try {
      const v = await staffApi.live();
      setLive(v);
      setError(null);
      setNeedPass(false);
      syncLocalOrders(v);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) setNeedPass(true);
      else setError(e instanceof Error ? e.message : "Could not load deliveries");
    }
  }, []);

  const loadAnalytics = useCallback(async () => {
    try {
      setAnalytics(await staffApi.analytics());
      setAnError(null);
    } catch (e) {
      setAnError(e instanceof Error ? e.message : "Could not load analytics");
    }
  }, []);

  usePolling(refresh, 5000, !needPass);
  usePolling(loadAnalytics, 30000, tab === "analytics" && !needPass);

  const act = async (id: string, body: Record<string, unknown>) => {
    setBusyId(id);
    try {
      await staffApi.post(body);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setBusyId(null);
    }
  };

  const demo = async (action: "seed_demo" | "reset_demo") => {
    setAnBusy(true);
    try {
      await staffApi.post({ action, restaurant_lat: restaurant.lat, restaurant_lng: restaurant.lng });
      await Promise.all([loadAnalytics(), refresh()]);
    } catch (e) {
      setAnError(e instanceof Error ? e.message : "Action failed");
    } finally {
      setAnBusy(false);
    }
  };

  const copyLink = async (token: string) => {
    const url = `${location.origin}/track/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice(t("delivery.trackingLinkCopied"));
    } catch {
      setNotice(url);
    }
  };
  const copyRiderLink = async (id: string, token: string) => {
    const url = `${location.origin}/driver/${id}?t=${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice(locale === "ar" ? "تم نسخ رابط السائق — أرسله للسائق الآن" : "Rider link copied — send it to the rider now");
    } catch {
      setNotice(url);
    }
  };
  const savePass = () => {
    localStorage.setItem(STAFF_KEY, pass);
    setNeedPass(false);
    void refresh();
  };

  const riderById = new Map((live?.riders ?? []).map((r) => [r.id, r]));
  const activeRiders = (live?.riders ?? []).filter((r) => r.active);
  const now = live?.server_now ?? 0;
  const alerts = live ? buildAlerts(live, riderById) : [];
  const markers: MapMarker[] = live
    ? [
        { id: "restaurant", kind: "restaurant", lat: restaurant.lat, lng: restaurant.lng, label: "Restaurant" },
        ...live.active.flatMap((d): MapMarker[] => {
          const list: MapMarker[] = [
            { id: `dest-${d.id}`, kind: "dest", lat: d.dest_lat, lng: d.dest_lng, label: `#${d.order_number ?? "-"} ${d.customer_name}` },
          ];
          if (d.last_lat !== null && d.last_lng !== null && (d.status === "assigned" || d.status === "picked_up")) {
            const age = lastSeenS(d, now) ?? 0;
            list.push({
              id: `rider-${d.id}`,
              kind: "rider",
              lat: d.last_lat,
              lng: d.last_lng,
              label: `${d.rider_id ? riderById.get(d.rider_id)?.name ?? "Rider" : "Rider"}${d.last_battery !== null ? ` · ${d.last_battery}%` : ""}`,
              heading: d.last_heading ?? 0,
              speed: d.last_speed ?? 0,
              ageS: age,
              intervalS: d.last_interval_s ?? 30,
              tone: riderTone(d, now),
            });
          }
          return list;
        }),
      ]
    : [];

  const column = (status: Delivery["status"], titleKey: string) => {
    const items = (live?.active ?? []).filter((d) => d.status === status);
    if (items.length === 0) return null;
    return (
      <div key={status} className="space-y-3">
        <h3 className="flex items-center justify-between text-sm font-semibold text-zinc-300">
          {t(titleKey)} <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs tabular-nums">{items.length}</span>
        </h3>
        {items.map((d) => (
          <DeliveryCard
            key={d.id}
            d={d}
            now={now}
            busy={busyId === d.id}
            rider={d.rider_id ? riderById.get(d.rider_id) : undefined}
            riders={activeRiders}
            onAssign={(riderId) => act(d.id, { action: "assign", delivery_id: d.id, rider_id: riderId })}
            onReady={() => act(d.id, { action: "mark_ready", delivery_id: d.id })}
            onCancel={() => confirm(t("delivery.confirmCancel")) && act(d.id, { action: "cancel", delivery_id: d.id })}
            onDeliver={() =>
              confirm(t("delivery.confirmDelivered")) &&
              act(d.id, { action: "set_status", delivery_id: d.id, status: "delivered" })
            }
            onCopy={() => copyLink(d.track_token)}
            onCopyRider={() => copyRiderLink(d.id, d.track_token)}
          />
        ))}
      </div>
    );
  };

  const hasServerDeliveries = (live?.active ?? []).length > 0;

  return (
    <>
      <PageHeader
        icon={Truck}
        title={t("delivery.title")}
        description={t("delivery.description")}
        actions={
          <>
            <Button variant="outline" onClick={() => setShowLoc((v) => !v)} className="gap-2">
              <MapPin className="size-4" /> {t("delivery.restaurantLocation")}
            </Button>
            <Button size="lg" onClick={() => setShowNew(true)} className="gap-2">
              <Plus className="size-4" /> {t("delivery.newDelivery")}
            </Button>
          </>
        }
      />
      <PageShell className="space-y-6">
        {needPass ? (
          <Card>
            <CardContent className="max-w-md p-6">
              <h2 className="mb-2 text-lg font-semibold text-white">{t("delivery.staffPasscode")}</h2>
              <p className="mb-4 text-sm text-muted-foreground">
                {t("delivery.passcodeDescription")}
              </p>
              <div className="flex gap-2">
                <Input
                  type="password"
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && savePass()}
                  placeholder={t("delivery.passcodePlaceholder")}
                />
                <Button size="lg" onClick={savePass}>{t("delivery.unlock")}</Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            {error && (
              <div className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-300">
                {error}
                {/relation|does not exist|schema cache/i.test(error) && (
                  <p className="mt-2">{t("delivery.dbMissing")}</p>
                )}
              </div>
            )}
            {notice && (
              <div className="glass-brand flex items-center justify-between gap-3 rounded-xl p-3 text-sm">
                <span className="break-all">{notice}</span>
                <Button size="sm" variant="ghost" onClick={() => setNotice(null)}>{t("common.ok")}</Button>
              </div>
            )}
            {showLoc && (
              <Card>
                <CardContent className="p-6">
                  <p className="mb-3 text-sm text-muted-foreground">
                    {t("delivery.mapInstructions")}
                  </p>
                  <DeliveryMap
                    markers={[{ id: "restaurant", kind: "restaurant", lat: restaurant.lat, lng: restaurant.lng, label: "Restaurant" }]}
                    center={restaurant}
                    zoom={14}
                    onPick={(p) => {
                      saveRestaurant(p);
                      setRestaurant(p);
                    }}
                    className="h-72"
                  />
                </CardContent>
              </Card>
            )}
            <div role="tablist" className="inline-flex rounded-xl border border-white/10 bg-black/25 p-1">
              {(["live", "riders", "analytics"] as const).map((tabKey) => (
                <button
                  key={tabKey}
                  type="button"
                  role="tab"
                  aria-selected={tab === tabKey}
                  onClick={() => setTab(tabKey)}
                  className={cn(
                    "rounded-lg border px-4 py-1.5 text-sm font-medium capitalize transition-colors",
                    tab === tabKey ? "glass-brand" : "border-transparent text-zinc-400 hover:text-white"
                  )}
                >
                  {tabKey === "live" ? `${t("delivery.live")}${live ? ` (${live.active.length})` : ""}` : t(`delivery.${tabKey}`)}
                </button>
              ))}
            </div>
            {tab === "live" && (
              <>
                <div className="flex justify-end">
                  <a
                    href="/orders"
                    className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-zinc-300 hover:bg-white/10"
                  >
                    {t("delivery.viewAllOrders")}
                  </a>
                </div>
                <LocalPosDeliveries />
                {alerts.length > 0 && (
                  <div className="space-y-2">
                    {alerts.map((a, i) => (
                      <div
                        key={i}
                        className={cn(
                          "rounded-xl border p-3 text-sm",
                          a.level === "bad" ? "border-red-400/30 bg-red-500/10 text-red-200" : "border-amber-400/30 bg-amber-500/10 text-amber-200"
                        )}
                      >
                        {a.text}
                      </div>
                    ))}
                  </div>
                )}
                <DeliveryMap markers={markers} center={restaurant} zoom={13} className="h-96" />
                {live && live.riders.length === 0 && (
                  <p className="text-sm text-amber-300">{t("delivery.noRiders")}</p>
                )}
                {hasServerDeliveries && (
                  <div className="grid gap-6 lg:grid-cols-3">
                    {column("pending", "delivery.needsRider")}
                    {column("assigned", "delivery.riderAssigned")}
                    {column("picked_up", "delivery.onTheWay")}
                  </div>
                )}
                {live && live.recent.length > 0 && (
                  <div>
                    <h3 className="mb-3 text-sm font-semibold text-zinc-300">{t("delivery.recentlyFinished")}</h3>
                    <div className="space-y-2">
                      {live.recent.slice(0, 8).map((d) => {
                        const getStatusLabel = (status: string) => {
                          switch (status) {
                            case "pending": return t("delivery.needsRider");
                            case "assigned": return t("delivery.riderAssigned");
                            case "picked_up": return t("delivery.onTheWay");
                            case "delivered": return t("orders.delivered");
                            case "cancelled": return t("common.cancel");
                            default: return status;
                          }
                        };
                        return (
                          <div key={d.id} className="glass-flat flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl px-4 py-2.5 text-sm">
                            <span className="font-medium text-white">#{d.order_number ?? "-"} {d.customer_name}</span>
                            <span className="text-zinc-400">{d.rider_id ? riderById.get(d.rider_id)?.name : "-"}</span>
                            <span className={d.status === "delivered" ? "text-brand-soft" : "text-zinc-500"}>{getStatusLabel(d.status)}</span>
                            <span className="ml-auto text-xs text-zinc-500">
                              {fmtTime(d.delivered_at ?? d.cancelled_at)}
                              {d.is_demo ? " · demo" : ""}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            )}
            {tab === "riders" && <RidersPanel riders={live?.riders ?? []} onChanged={refresh} />}
            {tab === "analytics" && (
              <AnalyticsPanel
                data={analytics}
                error={anError}
                busy={anBusy}
                onSeed={() => demo("seed_demo")}
                onReset={() => demo("reset_demo")}
              />
            )}
          </>
        )}
      </PageShell>
      {showNew && (
        <NewDeliveryDialog
          restaurant={restaurant}
          onClose={() => setShowNew(false)}
          onCreated={(d) => {
            setShowNew(false);
            setNotice(`${t("delivery.deliveryCreated")}${d.order_number ?? ""} ${t("delivery.createdAssignBelow")} ${location.origin}/track/${d.track_token}`);
            void refresh();
          }}
        />
      )}
    </>
  );
}