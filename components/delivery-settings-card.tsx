"use client";

import { useState } from "react";
import { Fuel, Bike, Calculator, SlidersHorizontal, Save, CheckCircle2 } from "lucide-react";
import { useMounted } from "@/lib/use-mounted";
import { getDeliveryConfig, saveDeliveryConfig } from "@/lib/delivery/store";
import {
  calculateRiderCost,
  calculateCustomerFee,
  estimateEtaMinutes,
  type DeliveryPricingConfig,
} from "@/lib/delivery/pricing";
import { formatRwf } from "@/lib/currency";
import { useI18n } from "@/lib/i18n/use-i18n";

/**
 * Admin settings card for delivery pricing.
 * Pure settings UI — reads/writes via lib/delivery/store, computes via lib/delivery/pricing.
 */
export function DeliverySettingsCard() {
  const mounted = useMounted();
  const { locale } = useI18n();
  const ar = locale === "ar";

  const [config, setConfig] = useState<DeliveryPricingConfig | null>(null);
  const [saved, setSaved] = useState(false);
  const [testDistance, setTestDistance] = useState(3);

  // React 18+ pattern: load from localStorage during render, no useEffect.
  // Only runs after mounted=true (post-hydration), so no mismatch and no warning.
  if (mounted && !config) {
    setConfig(getDeliveryConfig());
  }

  // Inline bilingual labels (no dictionary dependency).
  const L = {
    title: ar ? "تسعير التوصيل" : "Delivery Pricing",
    subtitle: ar
      ? "احسب رسوم التوصيل بدقة حتى لا تخسر أو تبالغ في السعر."
      : "Calculate delivery fees accurately so you never lose money or overcharge.",
    fuelSection: ar ? "الوقود والمركبة" : "Fuel & Vehicle",
    fuelPrice: ar ? "سعر اللتر (فرنك)" : "Fuel price per liter (RWF)",
    kmPerLiter: ar ? "كفاءة الدراجة (كم/لتر)" : "Bike efficiency (km per liter)",
    riderSection: ar ? "اقتصاديات السائق" : "Rider Economics",
    riderHourly: ar ? "أجر السائق المتوقع (فرنك/ساعة)" : "Rider expected earning (RWF/hour)",
    riderProfit: ar ? "ربح السائق لكل رحلة (فرنك)" : "Rider profit per trip (RWF)",
    customerSection: ar ? "تسعير العميل" : "Customer Pricing",
    addProfit: ar ? "إضافة ربح على التوصيل" : "Add profit on delivery",
    profitType: ar ? "نوع الربح" : "Profit type",
    fixed: ar ? "مبلغ ثابت" : "Fixed amount",
    percent: ar ? "نسبة مئوية" : "Percentage",
    profitValue: ar ? "قيمة الربح" : "Profit value",
    advanced: ar ? "متقدم" : "Advanced",
    avgSpeed: ar ? "متوسط السرعة (كم/ساعة)" : "Average speed (km/h)",
    roadFactor: ar ? "معامل الطريق" : "Road factor",
    roadFactorHint: ar
      ? "يحوّل المسافة المستقيمة إلى مسافة طريق (~1.3)"
      : "Converts straight-line to road distance (~1.3)",
    preview: ar ? "معاينة مباشرة" : "Live Preview",
    previewHint: ar ? "اسحب لاختبار مسافة توصيل" : "Drag to test a delivery distance",
    distance: ar ? "المسافة" : "Distance",
    suggestedRider: ar ? "ادفع للسائق (مقترح)" : "Pay rider (suggested)",
    customerFee: ar ? "رسوم العميل" : "Charge customer",
    eta: ar ? "الوصول المتوقع" : "Estimated arrival",
    margin: ar ? "هامش ربحك" : "Your margin",
    save: ar ? "حفظ الإعدادات" : "Save Settings",
    saved: ar ? "تم الحفظ ✓" : "Saved ✓",
  };

  const update = (patch: Partial<DeliveryPricingConfig>) => {
    if (!config) return;
    setConfig({ ...config, ...patch });
    setSaved(false);
  };

  const setNum =
    (key: keyof DeliveryPricingConfig) =>
    (v: number) => {
      if (isNaN(v)) return;
      update({ [key]: v } as Partial<DeliveryPricingConfig>);
    };

  const handleSave = () => {
    if (!config) return;
    saveDeliveryConfig(config);
    setSaved(true);
  };

  // Loading skeleton until mounted + config loaded
  if (!mounted || !config) {
    return (
      <div className="glass-strong rounded-xl p-6">
        <div className="h-5 w-40 animate-pulse rounded bg-zinc-800" />
        <div className="mt-4 grid grid-cols-2 gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg bg-zinc-800" />
          ))}
        </div>
      </div>
    );
  }

  // Live preview numbers
  const rider = calculateRiderCost(testDistance, config);
  const customerFee = calculateCustomerFee(rider.suggestedFee, config);
  const eta = estimateEtaMinutes(testDistance, 15, config);
  const margin = customerFee - rider.suggestedFee;

  return (
    <div className="glass-strong rounded-xl p-6 space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Calculator className="size-5 text-emerald-400" />
          {L.title}
        </h2>
        <p className="text-sm text-zinc-400 mt-1">{L.subtitle}</p>
      </div>

      {/* Fuel & Vehicle */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-3 flex items-center gap-1.5">
          <Fuel className="size-3.5" /> {L.fuelSection}
        </p>
        <div className="grid grid-cols-2 gap-3">
          <NumField label={L.fuelPrice} value={config.fuelPricePerLiter} onChange={setNum("fuelPricePerLiter")} />
          <NumField label={L.kmPerLiter} value={config.bikeKmPerLiter} onChange={setNum("bikeKmPerLiter")} />
        </div>
      </div>

      {/* Rider Economics */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-3 flex items-center gap-1.5">
          <Bike className="size-3.5" /> {L.riderSection}
        </p>
        <div className="grid grid-cols-2 gap-3">
          <NumField label={L.riderHourly} value={config.riderHourlyExpectation} onChange={setNum("riderHourlyExpectation")} />
          <NumField label={L.riderProfit} value={config.riderProfitPerTrip} onChange={setNum("riderProfitPerTrip")} />
        </div>
      </div>

      {/* Customer Pricing */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-3">{L.customerSection}</p>

        {/* Profit toggle */}
        <div className="flex items-center justify-between rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3">
          <span className="text-sm text-zinc-200">{L.addProfit}</span>
          <button
            onClick={() => update({ addProfitOnDelivery: !config.addProfitOnDelivery })}
            className={`relative h-6 w-11 rounded-full transition-colors ${
              config.addProfitOnDelivery ? "bg-emerald-600" : "bg-zinc-700"
            }`}
          >
            <span
              className={`absolute top-1 size-4 rounded-full bg-white transition-all ${
                config.addProfitOnDelivery ? "left-6" : "left-1"
              }`}
            />
          </button>
        </div>

        {/* Profit type + value (only when profit is on) */}
        {config.addProfitOnDelivery && (
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1 block text-xs text-zinc-400">{L.profitType}</span>
              <select
                value={config.profitType}
                onChange={(e) => update({ profitType: e.target.value as "fixed" | "percent" })}
                className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
              >
                <option value="fixed">{L.fixed}</option>
                <option value="percent">{L.percent}</option>
              </select>
            </label>
            <NumField
              label={config.profitType === "percent" ? `${L.profitValue} (%)` : `${L.profitValue} (RWF)`}
              value={config.profitValue}
              onChange={setNum("profitValue")}
            />
          </div>
        )}
      </div>

      {/* Advanced */}
      <details className="rounded-lg border border-zinc-800 bg-zinc-950 px-4 py-3">
        <summary className="cursor-pointer text-sm text-zinc-300 flex items-center gap-1.5">
          <SlidersHorizontal className="size-3.5" /> {L.advanced}
        </summary>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <NumField label={L.avgSpeed} value={config.avgSpeedKmh} onChange={setNum("avgSpeedKmh")} />
          <NumField label={L.roadFactor} value={config.roadFactor} onChange={setNum("roadFactor")} step={0.1} />
        </div>
        <p className="mt-2 text-[11px] text-zinc-500">{L.roadFactorHint}</p>
      </details>

      {/* Live Preview */}
      <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-4 space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-emerald-300">{L.preview}</p>
          <span className="text-xs text-zinc-400">{L.previewHint}</span>
        </div>

        {/* Distance slider */}
        <div>
          <div className="mb-1 flex items-center justify-between text-xs text-zinc-400">
            <span>{L.distance}</span>
            <span className="font-bold text-white">{testDistance} km</span>
          </div>
          <input
            type="range"
            min={1}
            max={20}
            step={0.5}
            value={testDistance}
            onChange={(e) => setTestDistance(parseFloat(e.target.value))}
            className="w-full accent-emerald-500"
          />
        </div>

        {/* Computed results */}
        <div className="grid grid-cols-2 gap-3 text-sm">
          <PreviewStat label={L.suggestedRider} value={formatRwf(rider.suggestedFee)} sub={`${formatRwf(rider.suggestedMin)}–${formatRwf(rider.suggestedMax)}`} />
          <PreviewStat label={L.customerFee} value={formatRwf(customerFee)} />
          <PreviewStat label={L.eta} value={`~${eta} min`} />
          <PreviewStat
            label={L.margin}
            value={`${margin >= 0 ? "+" : ""}${formatRwf(margin)}`}
            valueClass={margin >= 0 ? "text-emerald-400" : "text-red-400"}
          />
        </div>
      </div>

      {/* Save */}
      <button
        onClick={handleSave}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 font-semibold text-white transition-colors hover:bg-emerald-700"
      >
        {saved ? (
          <>
            <CheckCircle2 className="size-4" /> {L.saved}
          </>
        ) : (
          <>
            <Save className="size-4" /> {L.save}
          </>
        )}
      </button>
    </div>
  );
}

// ── Small internal helpers ──────────────────────────────────

function NumField({
  label,
  value,
  onChange,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  step?: number;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-zinc-400">{label}</span>
      <input
        type="number"
        step={step}
        min={0}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full rounded-md border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
      />
    </label>
  );
}

function PreviewStat({
  label,
  value,
  sub,
  valueClass = "text-white",
}: {
  label: string;
  value: string;
  sub?: string;
  valueClass?: string;
}) {
  return (
    <div className="rounded-lg bg-zinc-950/60 border border-zinc-800 px-3 py-2">
      <p className="text-[11px] text-zinc-500">{label}</p>
      <p className={`font-bold ${valueClass}`}>{value}</p>
      {sub && <p className="text-[11px] text-zinc-500 mt-0.5">{sub}</p>}
    </div>
  );
}