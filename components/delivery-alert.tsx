"use client";
import { useEffect, useRef, useState } from "react";
import { X, Truck, MapPin } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { storage } from "@/lib/storage";
import { formatRwf } from "@/lib/currency";
import { isPublicPath } from "@/lib/staff/permissions";
import { useI18n } from "@/lib/i18n/use-i18n";

type Order = ReturnType<typeof storage.getOrders>[number];

export function DeliveryAlert() {
  const { t } = useI18n();
  const pathname = usePathname() ?? "/";
  const [alerts, setAlerts] = useState<Order[]>([]);
  const seenRef = useRef<Set<string>>(new Set());
  const initRef = useRef(false);

  const onPublicPage = isPublicPath(pathname);

  // Hook 1 — load seen IDs once (always runs BEFORE any return)
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;
    try {
      const stored = localStorage.getItem("deliveryAlertSeen");
      if (stored) seenRef.current = new Set(JSON.parse(stored));
    } catch {
      /* ignore parse errors */
    }
  }, []);

  // Hook 2 — poll every 3s (always runs BEFORE any return)
  useEffect(() => {
    if (onPublicPage) return; // never poll on customer pages
    const check = () => {
      const orders = storage.getOrders();
      const seen = seenRef.current;
      const newDeliveryOrders = orders.filter(
        (o) => o.type === "delivery" && !seen.has(o.id)
      );
      if (newDeliveryOrders.length > 0) {
        for (const o of newDeliveryOrders) seen.add(o.id);
        try {
          localStorage.setItem("deliveryAlertSeen", JSON.stringify([...seen]));
        } catch {
          /* storage full */
        }
        setAlerts((prev) => [...prev, ...newDeliveryOrders]);
      }
    };
    check();
    const interval = setInterval(check, 3000);
    return () => clearInterval(interval);
  }, [onPublicPage]);

  // All hooks done — early returns are now safe
  if (onPublicPage) return null;
  if (alerts.length === 0) return null;

  const dismiss = (id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <div className="fixed right-4 top-20 z-50 flex flex-col gap-3">
      {alerts.map((order) => (
        <div
          key={order.id}
          className="glass-strong animate-in slide-in-from-right fade-in-0 w-80 rounded-xl border border-white/20 p-4 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="glass-brand flex size-8 items-center justify-center rounded-lg">
                <Truck className="size-4 text-white" />
              </div>
              <div>
                <p className="text-sm font-bold text-white">{t("deliveryAlert.newOrder")}</p>
                <p className="text-xs text-zinc-400">#{order.order_number}</p>
              </div>
            </div>
            <button
              onClick={() => dismiss(order.id)}
              className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="mt-3 space-y-2">
            <p className="text-sm text-zinc-300">
              <span className="font-medium text-white">{order.customer_name}</span>
            </p>
            {order.delivery_address && (
              <p className="flex items-start gap-1.5 text-xs text-zinc-400">
                <MapPin className="mt-0.5 size-3 shrink-0" />
                <span className="line-clamp-2">{order.delivery_address}</span>
              </p>
            )}
            <p className="text-xs text-zinc-400">
              {order.items.slice(0, 2).map((i) => `${i.quantity}x ${i.name}`).join(", ")}
              {order.items.length > 2 && ` ${t("deliveryAlert.moreItems").replace("{count}", String(order.items.length - 2))}`}
            </p>
            <p className="text-sm font-bold text-brand-soft">{formatRwf(order.total)}</p>
          </div>
          <div className="mt-3 flex gap-2">
            <Link
              href="/delivery"
              onClick={() => dismiss(order.id)}
              className="glass-brand flex-1 rounded-lg px-3 py-2 text-center text-sm font-medium text-white"
            >
              {t("deliveryAlert.viewDesk")}
            </Link>
            <button
              onClick={() => dismiss(order.id)}
              className="rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm font-medium text-zinc-300 hover:bg-white/10"
            >
              {t("deliveryAlert.dismiss")}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}