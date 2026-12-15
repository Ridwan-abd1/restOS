"use client";
import { useState, useEffect, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { Phone, MapPin, Package, CheckCircle2, Navigation, AlertTriangle } from "lucide-react";
import { storage } from "@/lib/storage";
import { staffApi, STAFF_KEY } from "@/lib/delivery-client";
import { useI18n } from "@/lib/i18n/use-i18n";

// ── Proper Battery API types (removes `any`) ──
interface BatteryManager extends EventTarget {
  level: number;
  charging: boolean;
  addEventListener(type: "levelchange" | "chargingchange", listener: () => void): void;
}
interface NavigatorWithBattery extends Navigator {
  getBattery?: () => Promise<BatteryManager>;
}

type OrderStatus = "new" | "cooking" | "ready" | "out_for_delivery" | "delivered";

export default function DriverOrderPage() {
  const { t } = useI18n();
  const params = useParams();
  const orderId = params.orderId as string;
  const router = useRouter();

  const statusLabel = (s: OrderStatus) => {
    const map: Record<OrderStatus, string> = {
      new: t("orders.new"),
      cooking: t("orders.cooking"),
      ready: t("orders.ready"),
      out_for_delivery: t("orders.outForDelivery"),
      delivered: t("orders.delivered"),
    };
    return map[s];
  };

  const [order, setOrder] = useState(() => storage.getOrders().find((o) => o.id === orderId));
  const [status, setStatus] = useState<OrderStatus>(order?.status ?? "new");
  
  // Derive geolocation support on mount to avoid sync setState in effect
  const [geoSupported] = useState(() => typeof navigator !== "undefined" && !!navigator.geolocation);
  const [gpsError, setGpsError] = useState<string | null>(null);
  
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [passcode, setPasscode] = useState("");
  const [needPass, setNeedPass] = useState(false);
  const lastPing = useRef(0);

  // DERIVED: GPS is active when out for delivery
  const gpsActive = status === "out_for_delivery";
  const isPickedUp = status === "out_for_delivery" || status === "delivered";
  const isDelivered = status === "delivered";
  
  // The actual error to display (either derived from geoSupported, or from watchPosition callback)
  const displayGpsError = !geoSupported ? t("driver.geoNotSupported") : gpsError;

  // Battery level (properly typed, no `any`)
  useEffect(() => {
    const nav = navigator as NavigatorWithBattery;
    if (!nav.getBattery) return;
    let mounted = true;
    
    nav.getBattery().then((bat: BatteryManager) => {
      if (!mounted) return;
      setBatteryLevel(Math.round(bat.level * 100));
      bat.addEventListener("levelchange", () => {
        if (mounted) setBatteryLevel(Math.round(bat.level * 100));
      });
    }).catch(() => { /* battery API not available */ });
    
    return () => { mounted = false; };
  }, []);

  // GPS TRACKING
  useEffect(() => {
    if (!gpsActive) return;
    if (!geoSupported) return; // Handled by derived state, no sync setState!

    const watchId = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude, heading, speed } = position.coords;
        const now = Date.now();
        if (now - lastPing.current > 5000) {
          lastPing.current = now;
          const pingData = {
            action: "ping",
            delivery_id: orderId,
            lat: latitude,
            lng: longitude,
            heading: heading ?? 0,
            speed: speed ?? 0,
            battery: batteryLevel,
          };
          staffApi.post(pingData).catch((err: unknown) => {
            if ((err as { status?: number }).status === 401) setNeedPass(true);
          });
        }
      },
      (err) => { 
        // This is inside an async callback, so the linter allows setState here
        setGpsError(err.message); 
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
    
    return () => navigator.geolocation.clearWatch(watchId);
  }, [gpsActive, orderId, batteryLevel, geoSupported, t]);

  if (!order) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-white">{t("order.notFound")}</h1>
        <p className="text-zinc-400 mt-2">{t("driver.linkExpired")}</p>
      </div>
    );
  }

  const updateStatus = async (newStatus: OrderStatus) => {
    setStatus(newStatus);
    storage.updateOrder(order.id, {
      status: newStatus,
      delivery_status: newStatus === "out_for_delivery" ? "out_for_delivery" : newStatus === "delivered" ? "delivered" : order.delivery_status,
    });
    setOrder({ ...order, status: newStatus });
    try {
      await staffApi.post({ action: "set_status", delivery_id: orderId, status: newStatus });
    } catch (err: unknown) {
      if ((err as { status?: number }).status === 401) setNeedPass(true);
    }
    if (newStatus === "delivered") {
      setTimeout(() => router.push("/delivery"), 2000);
    }
  };

  const savePass = () => {
    localStorage.setItem(STAFF_KEY, passcode);
    setNeedPass(false);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 pb-24">
      {isPickedUp && !isDelivered && (
        <div className={`mb-4 flex items-center justify-center gap-2 rounded-xl p-3 text-sm font-medium ${gpsActive && !displayGpsError ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30" : "bg-red-500/20 text-red-300 border border-red-500/30"}`}>
          {gpsActive && !displayGpsError ? (
            <>
              <Navigation className="size-4 animate-pulse" />
              {t("driver.sharingLocation")}
            </>
          ) : (
            <>
              <AlertTriangle className="size-4" />
              {t("driver.gpsInactive")} {displayGpsError || t("driver.waitingSignal")}
            </>
          )}
        </div>
      )}

      {needPass && (
        <div className="glass-strong mb-4 rounded-xl p-4">
          <p className="text-sm text-zinc-300 mb-2">{t("driver.passPrompt")}</p>
          <div className="flex gap-2">
            <input type="password" value={passcode} onChange={(e) => setPasscode(e.target.value)} className="glass-input flex-1 h-10 rounded-lg px-3 text-sm" />
            <button onClick={savePass} className="glass-brand px-4 rounded-lg text-sm font-medium">{t("delivery.unlock")}</button>
          </div>
        </div>
      )}

      <div className="glass-strong rounded-2xl p-6">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold text-white">{t("driver.orderTitle").replace("{order}", String(order.order_number))}</h1>
            <p className="text-sm text-zinc-400">{t("orders.delivery")}</p>
          </div>
          <span className="rounded-lg bg-brand-soft/20 px-3 py-1 text-sm font-medium text-brand-soft capitalize">
            {statusLabel(status)}
          </span>
        </div>

        <div className="mt-6 space-y-4">
          {order.delivery_address && (
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{t("driver.deliveryAddress")}</p>
              <p className="mt-1 flex items-start gap-2 text-lg font-medium text-white">
                <MapPin className="mt-1 size-5 shrink-0 text-brand-soft" />
                {order.delivery_address}
              </p>
              <a
                href={`https://maps.google.com/?q=${encodeURIComponent(order.delivery_address)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm text-white hover:bg-white/10"
              >
                <MapPin className="size-4" /> {t("driver.openInMaps")}
              </a>
            </div>
          )}

          {order.customer_name && (
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{t("driver.customer")}</p>
              <p className="mt-1 text-lg font-medium text-white">{order.customer_name}</p>
              {order.customer_phone && (
                <a href={`tel:${order.customer_phone}`} className="mt-2 inline-flex items-center gap-2 text-sm text-brand-soft underline">
                  <Phone className="size-4" /> {t("driver.call").replace("{phone}", order.customer_phone)}
                </a>
              )}
            </div>
          )}

          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{t("pos.items")}</p>
            <div className="mt-2 space-y-1">
              {order.items.map((item, i) => (
                <div key={i} className="flex justify-between text-sm">
                  <span className="text-zinc-300">{item.quantity}x {item.name}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-8 space-y-3">
          {!isPickedUp && !isDelivered && (
            <button
              onClick={() => updateStatus("out_for_delivery")}
              className="glass-brand flex w-full items-center justify-center gap-2 rounded-xl py-5 text-lg font-bold text-white shadow-lg"
            >
              <Package className="size-6" /> {t("driver.confirmPickedUp")}
            </button>
          )}
          {isPickedUp && !isDelivered && (
            <button
              onClick={() => updateStatus("delivered")}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-5 text-lg font-bold text-white hover:bg-emerald-500 shadow-lg"
            >
              <CheckCircle2 className="size-6" /> {t("driver.confirmDelivered")}
            </button>
          )}
          {isDelivered && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-6 text-center">
              <CheckCircle2 className="mx-auto mb-2 size-10 text-emerald-400" />
              <p className="text-lg font-medium text-white">{t("driver.orderDelivered")}</p>
              <p className="text-sm text-zinc-400">{t("driver.redirecting")}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}