"use client";

import { useState } from "react";
import { Tag, TrendingUp, AlertTriangle, CheckCircle2 } from "lucide-react";
import { PageHeader, PageShell } from "@/components/page-header";
import { Kpi, Panel } from "@/components/intel/ui";
import { loadIntelData, dishCosts, setDishPrice, setIngredientCost } from "@/lib/intel/data";
import { analyseDishes, costDrift, overrideFromDrift, roundPrice, type DishStatus } from "@/lib/intel/pricing";
import { useCurrency } from "@/lib/use-currency";
import { useMounted } from "@/lib/use-mounted";
import { useI18n } from "@/lib/i18n/use-i18n";

export default function PricingPage() {
  const mounted = useMounted();
  if (!mounted) return <PageShell><div className="glass-flat h-64 animate-pulse rounded-2xl" /></PageShell>;
  return <PricingBody />;
}

function PricingBody() {
  const { t } = useI18n();
  const { money } = useCurrency();
  const [data] = useState(() => loadIntelData());
  const [targetMargin, setTargetMargin] = useState(data.settings.target_margin_pct);

  const drift = costDrift(data.ingredients, data.purchases, data.now);
  const override = overrideFromDrift(drift);
  const dishes = analyseDishes({
    menu: data.menu,
    ingredients: data.ingredients,
    orders: data.orders,
    priceOverride: override,
    targetMarginPct: targetMargin,
    now: data.now,
  });

  const flagged = dishes.filter((d) => d.status === "raise" || d.status === "watch").length;
  const totalExtraCost = dishes.reduce((s, d) => s + d.extraMonthly, 0);

  const statusColor = (s: DishStatus) =>
    s === "raise" ? "text-red-400 bg-red-500/10 border-red-500/30" :
    s === "watch" ? "text-amber-400 bg-amber-500/10 border-amber-500/30" :
    s === "no_recipe" ? "text-zinc-400 bg-zinc-500/10 border-zinc-500/30" :
    "text-emerald-400 bg-emerald-500/10 border-emerald-500/30";

  const statusIcon = (s: DishStatus) =>
    s === "raise" ? <AlertTriangle className="size-4" /> :
    s === "watch" ? <TrendingUp className="size-4" /> :
    s === "no_recipe" ? <AlertTriangle className="size-4" /> :
    <CheckCircle2 className="size-4" />;

  const statusLabel = (s: DishStatus) =>
    s === "raise" ? t("pricing.statusRaise") :
    s === "watch" ? t("pricing.statusWatch") :
    s === "no_recipe" ? t("pricing.statusNoRecipe") :
    t("pricing.statusOk");

  return (
    <>
      <PageHeader icon={Tag} title={t("pricing.title")} description={t("pricing.subtitle")} />
      <PageShell className="space-y-6">
        {/* Top KPIs */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi icon={Tag} label={t("pricing.kpiTargetMargin")} value={`${targetMargin}%`} hint={t("pricing.kpiTargetMarginHint")} />
          <Kpi icon={AlertTriangle} label={t("pricing.kpiDishesReview")} value={flagged.toString()} hint={t("pricing.kpiDishesReviewHint")} tone="warn" />
          <Kpi icon={TrendingUp} label={t("pricing.kpiExtraCost")} value={money(totalExtraCost)} hint={t("pricing.kpiExtraCostHint")} tone="warn" />
          <Kpi icon={CheckCircle2} label={t("pricing.kpiHealthy")} value={(dishes.length - flagged).toString()} hint={t("pricing.kpiHealthyHint")} tone="good" />
        </div>

        {/* Settings Panel */}
        <Panel title={t("pricing.marginTargetTitle")} icon={Tag} description={t("pricing.marginTargetDesc")}>
          <div className="flex items-center gap-4">
            <input
              type="range"
              min="40"
              max="85"
              step="1"
              value={targetMargin}
              onChange={(e) => setTargetMargin(Number(e.target.value))}
              className="flex-1 accent-emerald-500"
            />
            <span className="text-xl font-bold text-white tabular-nums w-16 text-right">{targetMargin}%</span>
          </div>
        </Panel>

        {/* Dish Pricing Table */}
        <Panel title={t("pricing.dishMarginsTitle")} icon={Tag} description={t("pricing.dishMarginsDesc")}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-white/10">
                  <th className="pb-3 font-medium">{t("pricing.colDish")}</th>
                  <th className="pb-3 text-right font-medium">{t("pricing.colCurrentPrice")}</th>
                  <th className="pb-3 text-right font-medium">{t("pricing.colNewCost")}</th>
                  <th className="pb-3 text-right font-medium">{t("pricing.colNewMargin")}</th>
                  <th className="pb-3 text-right font-medium">{t("pricing.colSuggested")}</th>
                  <th className="pb-3 text-center font-medium">{t("pricing.colStatus")}</th>
                  <th className="pb-3 font-medium">{t("pricing.colReason")}</th>
                </tr>
              </thead>
              <tbody className="tabular-nums text-zinc-200">
                {dishes.map((d) => (
                  <tr key={d.item.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                    <td className="py-3 font-medium text-white">{d.item.name}</td>
                    <td className="py-3 text-right">{money(d.item.price)}</td>
                    <td className="py-3 text-right text-zinc-400">{money(d.newCost)}</td>
                    <td className={`py-3 text-right font-semibold ${d.newMargin < targetMargin ? "text-red-400" : "text-emerald-400"}`}>
                      {d.newMargin.toFixed(1)}%
                    </td>
                    <td className="py-3 text-right font-bold text-white">{money(d.suggested)}</td>
                    <td className="py-3 text-center">
                      <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${statusColor(d.status)}`}>
                        {statusIcon(d.status)}
                        {statusLabel(d.status)}
                      </span>
                    </td>
                    <td className="py-3 text-xs text-zinc-400 max-w-[200px] truncate" title={d.reason}>{d.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        {/* Ingredient Drift Panel */}
        <Panel title={t("pricing.ingredientDriftTitle")} icon={TrendingUp} description={t("pricing.ingredientDriftDesc")}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[500px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-white/10">
                  <th className="pb-3 font-medium">{t("pricing.colIngredient")}</th>
                  <th className="pb-3 text-right font-medium">{t("pricing.colSystemCost")}</th>
                  <th className="pb-3 text-right font-medium">{t("pricing.colRecentPaid")}</th>
                  <th className="pb-3 text-right font-medium">{t("pricing.colChange")}</th>
                  <th className="pb-3 text-right font-medium">{t("pricing.colLastBought")}</th>
                </tr>
              </thead>
              <tbody className="tabular-nums text-zinc-200">
                {drift.filter((d) => d.latest !== null && Math.abs(d.changePct) >= 1).map((d) => (
                  <tr key={d.ing.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                    <td className="py-3 font-medium text-white">{d.ing.name}</td>
                    <td className="py-3 text-right">{money(d.baseline)}</td>
                    <td className="py-3 text-right">{money(d.latest!)}</td>
                    <td className={`py-3 text-right font-semibold ${d.changePct > 0 ? "text-red-400" : "text-emerald-400"}`}>
                      {d.changePct > 0 ? "+" : ""}{d.changePct.toFixed(1)}%
                    </td>
                    <td className="py-3 text-right text-zinc-500 text-xs">{d.lastBought ? new Date(d.lastBought).toLocaleDateString() : t("pricing.never")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </PageShell>
    </>
  );
}