"use client";

import { useState } from "react";
import { Package, AlertTriangle, CheckCircle2, TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loadIntelData, saveStockCounts } from "@/lib/intel/data";
import { buildSheet, summarize, demoCounts, sessions, type SheetRow } from "@/lib/intel/shrinkage";
import { useCurrency } from "@/lib/use-currency";
import { useMounted } from "@/lib/use-mounted";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/use-i18n";

export default function ShrinkagePage() {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <div className="space-y-6">
        <div className="glass-flat h-32 animate-pulse rounded-2xl" />
        <div className="glass-flat h-96 animate-pulse rounded-2xl" />
      </div>
    );
  }
  return <ShrinkageBody />;
}

function ShrinkageBody() {
  const { t } = useI18n();
  const { money } = useCurrency();
  const [data, setData] = useState(() => loadIntelData());
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [applyToStock, setApplyToStock] = useState(false);
  const [showDemo, setShowDemo] = useState(false);

  const sheet = buildSheet({
    ingredients: data.ingredients,
    purchases: data.purchases,
    orders: data.orders,
    menu: data.menu,
    counts: data.counts,
    now: data.now,
  });

  const demo = showDemo ? demoCounts(sheet) : {};
  const summary = summarize(
    sheet.map((row) => ({ row, counted: demo[row.ing.id] ?? counts[row.ing.id] ?? row.theoretical })),
    data.settings.tolerance_pct
  );

  const pastSessions = sessions(data.counts, data.settings.tolerance_pct);

  const handleFillDemo = () => {
    setCounts(demoCounts(sheet));
    setShowDemo(true);
  };

  const handleSaveCount = () => {
    const rows = sheet.map((row) => ({
      id: `count-${Date.now()}-${row.ing.id}`,
      session_id: `session-${Date.now()}`,
      counted_at: new Date().toISOString(),
      ingredient_id: row.ing.id,
      ingredient_name: row.ing.name,
      unit: row.ing.unit,
      theoretical: row.theoretical,
      counted: counts[row.ing.id] ?? row.theoretical,
      unit_cost: row.ing.cost_per_unit,
    }));
    saveStockCounts(rows, applyToStock);
    setData(loadIntelData());
    setCounts({});
    setShowDemo(false);
  };

  const severityColor = (severity: string) =>
    severity === "high" ? "text-red-400 bg-red-500/10 border-red-500/30" :
    severity === "watch" ? "text-amber-400 bg-amber-500/10 border-amber-500/30" :
    severity === "over" ? "text-blue-400 bg-blue-500/10 border-blue-500/30" :
    "text-emerald-400 bg-emerald-500/10 border-emerald-500/30";

  const severityLabel = (s: string) =>
    s === "high" ? t("shrinkage.severityHigh") :
    s === "watch" ? t("shrinkage.severityWatch") :
    s === "over" ? t("shrinkage.severityOver") :
    t("shrinkage.severityOk");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white flex items-center gap-3">
          <Package className="w-8 h-8 text-emerald-400" />
          {t("shrinkage.title")}
        </h1>
        <p className="text-zinc-400 mt-1">
          {t("shrinkage.subtitle")}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-4">
            <p className="text-xs text-zinc-500 mb-1">{t("shrinkage.stockValue")}</p>
            <p className="text-xl font-bold text-white tabular-nums">{money(summary.stockValue)}</p>
            <p className="text-[10px] text-zinc-600 mt-1">{t("shrinkage.stockValueHint")}</p>
          </CardContent>
        </Card>
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-4">
            <p className="text-xs text-zinc-500 mb-1">{t("shrinkage.lossDetected")}</p>
            <p className="text-xl font-bold text-red-400 tabular-nums">{money(summary.lossValue)}</p>
            <p className="text-[10px] text-zinc-600 mt-1">{t("shrinkage.lossOfStock").replace("{pct}", summary.lossPct.toFixed(1))}</p>
          </CardContent>
        </Card>
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-4">
            <p className="text-xs text-zinc-500 mb-1">{t("shrinkage.gainDetected")}</p>
            <p className="text-xl font-bold text-emerald-400 tabular-nums">{money(summary.gainValue)}</p>
            <p className="text-[10px] text-zinc-600 mt-1">{t("shrinkage.overStocked")}</p>
          </CardContent>
        </Card>
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-4">
            <p className="text-xs text-zinc-500 mb-1">{t("shrinkage.flaggedItems")}</p>
            <p className="text-xl font-bold text-amber-400 tabular-nums">{summary.flagged}</p>
            <p className="text-[10px] text-zinc-600 mt-1">{t("shrinkage.needInvestigation")}</p>
          </CardContent>
        </Card>
      </div>

      {/* Count Sheet */}
      <Card className="bg-zinc-900 border-zinc-800">
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-white">{t("shrinkage.countSheetTitle")}</h2>
              <p className="text-xs text-zinc-400 mt-1">
                {t("shrinkage.countSheetDesc")}
              </p>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={handleFillDemo}
                variant="outline"
                className="border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/10"
              >
                {t("shrinkage.fillDemoCounts")}
              </Button>
              <Button
                onClick={handleSaveCount}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {t("shrinkage.saveCount")}
              </Button>
            </div>
          </div>

          <div className="flex items-center gap-2 mb-4">
            <input
              type="checkbox"
              id="applyToStock"
              checked={applyToStock}
              onChange={(e) => setApplyToStock(e.target.checked)}
              className="w-4 h-4 accent-emerald-500"
            />
            <label htmlFor="applyToStock" className="text-sm text-zinc-300">
              {t("shrinkage.applyToStock")}
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-white/10">
                  <th className="pb-3 font-medium">{t("shrinkage.colIngredient")}</th>
                  <th className="pb-3 text-right font-medium">{t("shrinkage.colExpected")}</th>
                  <th className="pb-3 text-right font-medium">{t("shrinkage.colCounted")}</th>
                  <th className="pb-3 text-right font-medium">{t("shrinkage.colVariance")}</th>
                  <th className="pb-3 text-right font-medium">{t("shrinkage.colValue")}</th>
                  <th className="pb-3 text-center font-medium">{t("shrinkage.colStatus")}</th>
                </tr>
              </thead>
              <tbody className="tabular-nums text-zinc-200">
                {summary.items.map((item) => {
                  const variance = counts[item.id] !== undefined ? counts[item.id] - item.theoretical : 0;
                  const value = variance * item.unitCost;
                  return (
                    <tr key={item.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                      <td className="py-3 font-medium text-white">{item.name}</td>
                      <td className="py-3 text-right text-zinc-400">
                        {item.theoretical.toFixed(2)} {item.unit}
                      </td>
                      <td className="py-3 text-right">
                        <Input
                          type="number"
                          step="0.1"
                          value={counts[item.id] ?? ""}
                          onChange={(e) => setCounts({ ...counts, [item.id]: parseFloat(e.target.value) || 0 })}
                          placeholder={item.theoretical.toFixed(2)}
                          className="w-24 bg-zinc-950 border-zinc-800 text-white text-right h-8"
                        />
                      </td>
                      <td className={cn("py-3 text-right font-semibold", variance < 0 ? "text-red-400" : variance > 0 ? "text-blue-400" : "text-zinc-400")}>
                        {variance > 0 ? "+" : ""}{variance.toFixed(2)}
                      </td>
                      <td className={cn("py-3 text-right", value < 0 ? "text-red-400" : value > 0 ? "text-emerald-400" : "text-zinc-400")}>
                        {money(Math.abs(value))}
                      </td>
                      <td className="py-3 text-center">
                        <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium", severityColor(item.v.severity))}>
                          {item.v.severity === "ok" ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                          {severityLabel(item.v.severity)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Past Sessions */}
      {pastSessions.length > 0 && (
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-6">
            <h2 className="text-lg font-semibold text-white mb-4">{t("shrinkage.pastCountsTitle")}</h2>
            <div className="space-y-2">
              {pastSessions.slice(0, 5).map((session) => (
                <div key={session.id} className="flex items-center justify-between py-2 border-b border-white/5 last:border-0">
                  <div>
                    <p className="text-sm font-medium text-white">
                      {new Date(session.at).toLocaleDateString()} · {new Date(session.at).toLocaleTimeString()}
                    </p>
                    <p className="text-xs text-zinc-500">{t("shrinkage.itemsCounted").replace("{count}", String(session.items))}</p>
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    <div className="text-right">
                      <p className="text-xs text-zinc-500">{t("shrinkage.lossLabel")}</p>
                      <p className="font-semibold text-red-400 tabular-nums">{money(session.lossValue)}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-zinc-500">{t("shrinkage.flaggedLabel")}</p>
                      <p className="font-semibold text-amber-400 tabular-nums">{session.flagged}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}