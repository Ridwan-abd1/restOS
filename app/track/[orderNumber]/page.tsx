"use client";
import { useState } from "react";
import { useParams } from "next/navigation";
import { Phone, MapPin, Package, CheckCircle2, Clock, Truck } from "lucide-react";
import { storage } from "@/lib/storage";
import { formatRwf } from "@/lib/currency";
import { useI18n } from "@/lib/i18n/use-i18n";

export default function TrackOrderPage() {
  const { t } = useI18n();
  const params = useParams();
  const orderNumber = params.orderNumber as string;
  const [pin, setPin] = useState("");
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");

  const order = storage.getOrders().find((o) => String(o.order_number) === orderNumber);
  
  if (!order) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-white">{t("order.notFound")}</h1>
        <p className="mt-2 text-zinc-400">
          {t("order.notFoundDesc").replace("{orderNumber}", orderNumber)}
        </p>
      </div>
    );
  }

  if (!verified) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="glass-strong rounded-2xl p-8 text-center">
          <Package className="mx-auto mb-4 size-12 text-brand-soft" />
          <h1 className="text-xl font-bold text-white">
            {t("order.trackTitle").replace("{orderNumber}", orderNumber)}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">{t("order.enterPin")}</p>
          <input
            type="password"
            inputMode="numeric"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
            placeholder={t("order.pinPlaceholder")}
            className="glass-input mt-6 h-12 w-full text-center text-2xl tracking-widest"
          />
          {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
          <button
            onClick={() => {
              if (pin === order.delivery_pin) { setVerified(true); setError(""); }
              else { setError(t("order.wrongPin")); }
            }}
            disabled={pin.length !== 4}
            className="glass-brand mt-4 w-full rounded-xl py-3 font-semibold text-white disabled:opacity-40"
          >
            {t("order.verify")}
          </button>
        </div>
      </div>
    );
  }

  const steps = [
    { label: t("order.stepReceived"), done: true, icon: CheckCircle2 },
    { label: t("order.stepPreparing"), done: ["cooking", "ready", "out_for_delivery", "delivered"].includes(order.status), icon: Clock },
    { label: t("order.stepReady"), done: ["ready", "out_for_delivery", "delivered"].includes(order.status), icon: CheckCircle2 },
    { label: t("order.stepOutForDelivery"), done: ["out_for_delivery", "delivered"].includes(order.status), icon: Truck },
    { label: t("order.stepDelivered"), done: order.status === "delivered", icon: CheckCircle2 },
  ];
  const currentStep = steps.filter((s) => s.done).length - 1;

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <div className="glass-strong rounded-2xl p-6">
        <h1 className="text-xl font-bold text-white">
          {t("order.trackTitle").replace("{orderNumber}", orderNumber)}
        </h1>
        <p className="text-sm text-zinc-400">
          {t("order.placedAt")} {new Date(order.created_at).toLocaleString("en-GB", { timeZone: "Africa/Kigali" })}
        </p>
        <div className="mt-6 space-y-4">
          {steps.map((step, i) => {
            const Icon = step.icon;
            const isCurrent = i === currentStep;
            return (
              <div key={step.label} className="flex items-center gap-3">
                <div className={`flex size-8 items-center justify-center rounded-full ${step.done ? "bg-brand-deep" : "bg-zinc-700"}`}>
                  <Icon className={`size-4 ${step.done ? "text-white" : "text-zinc-500"}`} />
                </div>
                <span className={`text-sm ${step.done ? "font-medium text-white" : "text-zinc-500"} ${isCurrent ? "text-brand-soft" : ""}`}>
                  {step.label} {isCurrent && t("order.nowBadge")}
                </span>
              </div>
            );
          })}
        </div>
        <div className="mt-8 border-t border-white/10 pt-6">
          <h2 className="font-semibold text-white">{t("order.summary")}</h2>
          <div className="mt-3 space-y-2">
            {order.items.map((item, i) => (
              <div key={i} className="flex justify-between text-sm">
                <span className="text-zinc-300">{item.quantity}x {item.name}</span>
                <span className="text-zinc-400">{formatRwf(item.price * item.quantity)}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex justify-between border-t border-white/10 pt-4 text-lg font-bold">
            <span className="text-white">{t("order.total")}</span>
            <span className="text-brand-soft">{formatRwf(order.total)}</span>
          </div>
        </div>
        {order.type === "delivery" && order.delivery_address && (
          <div className="mt-6 rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="text-sm font-medium text-zinc-400">{t("order.deliveryTo")}</p>
            <p className="flex items-start gap-2 text-white">
              <MapPin className="mt-0.5 size-4 shrink-0 text-zinc-500" />
              {order.delivery_address}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}