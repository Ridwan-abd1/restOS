"use client";
import { useState } from "react";
import { Wallet, AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { loadIntelData, fixedMonthly, markPurchasePaid, saveSettings } from "@/lib/intel/data";
import { payables, forecast, spendReport, breakEvenToday, buildAlerts } from "@/lib/intel/cashflow";
import { dishCosts } from "@/lib/intel/data";
import { useCurrency } from "@/lib/use-currency";
import { useMounted } from "@/lib/use-mounted";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/use-i18n";

export default function CashFlowPage() {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <div className="space-y-6">
        <div className="glass-flat h-32 animate-pulse rounded-2xl" />
        <div className="glass-flat h-96 animate-pulse rounded-2xl" />
      </div>
    );
  }
  return <CashFlowBody />;
}

function CashFlowBody() {
  const { t, locale } = useI18n();
  const { money } = useCurrency();
  const [data, setData] = useState(() => loadIntelData());
  const [cashInput, setCashInput] = useState(data.settings.cash_on_hand.toString());

  const bills = payables(data.purchases, data.settings.payment_terms_days, data.now);
  const fc = forecast({
    orders: data.orders,
    purchases: data.purchases,
    monthlyFixed: fixedMonthly(data.fixed),
    settings: data.settings,
    now: data.now,
  });
  const spend = spendReport(data.purchases, data.now);
  const dishCost = dishCosts(data.menu);
  const prices = new Map(data.menu.map((m) => [m.name, m.price]));
  const be = breakEvenToday({
    orders: data.orders,
    dishCost,
    prices,
    monthlyFixed: fixedMonthly(data.fixed),
    now: data.now,
  });
  const alerts = buildAlerts({ bills, fc, spend, settings: data.settings, fmt: money }, locale);
  const overdueBills = bills.filter((b) => b.status === "overdue");
  const soonBills = bills.filter((b) => b.status === "due_soon");
  const laterBills = bills.filter((b) => b.status === "later");

  const handleSaveCash = () => {
    const amount = parseFloat(cashInput) || 0;
    saveSettings({ cash_on_hand: amount, cash_updated_at: new Date().toISOString() });
    setData(loadIntelData());
  };

  const handlePayBill = (id: string) => {
    markPurchasePaid(id, true);
    setData(loadIntelData());
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white flex items-center gap-3">
          <Wallet className="w-8 h-8 text-emerald-400" />
          {t("cashflow.title")}
        </h1>
        <p className="text-zinc-400 mt-1">{t("cashflow.subtitle")}</p>
      </div>

      {alerts.length > 0 && (
        <div className="space-y-2">
          {alerts.map((a, i) => (
            <Card
              key={i}
              className={cn(
                "border-2",
                a.level === "bad" && "bg-red-500/5 border-red-500/30",
                a.level === "warn" && "bg-amber-500/5 border-amber-500/30",
                a.level === "info" && "bg-blue-500/5 border-blue-500/30"
              )}
            >
              <CardContent className="p-4 flex items-start gap-3">
                {a.level === "bad" ? (
                  <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                ) : a.level === "warn" ? (
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="font-semibold text-white">{a.title}</p>
                  <p className="text-sm text-zinc-400 mt-0.5">{a.detail}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card className="bg-zinc-900 border-zinc-800">
        <CardContent className="p-6">
          <h2 className="text-lg font-semibold text-white mb-4">{t("cashflow.cashOnHand")}</h2>
          <div className="flex items-center gap-4">
            <Input
              type="number"
              value={cashInput}
              onChange={(e) => setCashInput(e.target.value)}
              className="bg-zinc-950 border-zinc-800 text-white text-lg font-bold tabular-nums"
              placeholder={t("cashflow.cashPlaceholder")}
            />
            <Button onClick={handleSaveCash} className="bg-emerald-600 hover:bg-emerald-700 text-white">
              {t("common.save")}
            </Button>
          </div>
          <p className="text-xs text-zinc-500 mt-2">
            {t("cashflow.updated")} {data.settings.cash_updated_at ? new Date(data.settings.cash_updated_at).toLocaleString(locale === "ar" ? "ar-RW" : "en-GB", { timeZone: "Africa/Kigali" }) : t("cashflow.never")}
          </p>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-4">
            <p className="text-xs text-zinc-500 mb-1">{t("cashflow.kpiTodaysTarget")}</p>
            <p className="text-xl font-bold text-white tabular-nums">{money(be.needed)}</p>
            <p className="text-[10px] text-zinc-600 mt-1">{t("cashflow.kpiTodaysTargetHint")}</p>
          </CardContent>
        </Card>
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-4">
            <p className="text-xs text-zinc-500 mb-1">{t("cashflow.kpiSoldToday")}</p>
            <p className="text-xl font-bold text-emerald-400 tabular-nums">{money(be.soldToday)}</p>
            <p className="text-[10px] text-zinc-600 mt-1">{t("cashflow.kpiSoldTodayHint").replace("{count}", String(be.ordersToday))}</p>
          </CardContent>
        </Card>
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-4">
            <p className="text-xs text-zinc-500 mb-1">{t("cashflow.kpiProgress")}</p>
            <p className="text-xl font-bold text-white tabular-nums">{be.progressPct.toFixed(0)}%</p>
            <p className="text-[10px] text-zinc-600 mt-1">{t("cashflow.kpiProgressHint")}</p>
          </CardContent>
        </Card>
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-4">
            <p className="text-xs text-zinc-500 mb-1">{t("cashflow.kpiFoodCost")}</p>
            <p className="text-xl font-bold text-white tabular-nums">{be.foodCostPct.toFixed(1)}%</p>
            <p className="text-[10px] text-zinc-600 mt-1">{t("cashflow.kpiFoodCostHint")}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-zinc-900 border-zinc-800">
        <CardContent className="p-6">
          <h2 className="text-lg font-semibold text-white mb-4">{t("cashflow.forecastTitle")}</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-white/10">
                  <th className="pb-3 font-medium">{t("cashflow.colDate")}</th>
                  <th className="pb-3 text-right font-medium">{t("cashflow.colSales")}</th>
                  <th className="pb-3 text-right font-medium">{t("cashflow.colFixed")}</th>
                  <th className="pb-3 text-right font-medium">{t("cashflow.colRestock")}</th>
                  <th className="pb-3 text-right font-medium">{t("cashflow.colPayments")}</th>
                  <th className="pb-3 text-right font-medium">{t("cashflow.colBalance")}</th>
                </tr>
              </thead>
              <tbody className="tabular-nums text-zinc-200">
                {fc.days.map((day) => (
                  <tr key={day.date} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                    <td className="py-3 font-medium text-white">{day.date}</td>
                    <td className="py-3 text-right text-emerald-400">{money(day.sales)}</td>
                    <td className="py-3 text-right text-zinc-400">{money(day.fixed)}</td>
                    <td className="py-3 text-right text-zinc-400">{money(day.restock)}</td>
                    <td className="py-3 text-right text-red-400">{day.payments > 0 ? money(day.payments) : "—"}</td>
                    <td className={cn("py-3 text-right font-bold tabular-nums", day.balance < 0 ? "text-red-400" : day.balance < data.settings.min_reserve ? "text-amber-400" : "text-white")}>
                      {money(day.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-zinc-900 border-zinc-800">
        <CardContent className="p-6">
          <h2 className="text-lg font-semibold text-white mb-4">{t("cashflow.billsTitle")}</h2>
          {overdueBills.length > 0 && (
            <div className="mb-6">
              <p className="text-sm font-semibold text-red-400 mb-2 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" /> {t("cashflow.overdue").replace("{count}", String(overdueBills.length))}
              </p>
              <div className="space-y-2">
                {overdueBills.map((b) => (
                  <div key={b.purchase.id} className="flex items-center justify-between py-2 px-3 bg-red-500/5 rounded-lg border border-red-500/20">
                    <div>
                      <p className="text-sm font-medium text-white">{b.purchase.supplier_name}</p>
                      <p className="text-xs text-zinc-500">{t("cashflow.daysOverdue").replace("{days}", String(Math.abs(b.daysToDue)))}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <p className="text-sm font-bold text-red-400 tabular-nums">{money(b.purchase.total_cost)}</p>
                      <Button onClick={() => handlePayBill(b.purchase.id)} size="sm" className="bg-red-600 hover:bg-red-700 text-white">
                        {t("cashflow.markPaid")}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {soonBills.length > 0 && (
            <div className="mb-6">
              <p className="text-sm font-semibold text-amber-400 mb-2 flex items-center gap-2">
                <Clock className="w-4 h-4" /> {t("cashflow.dueIn7").replace("{count}", String(soonBills.length))}
              </p>
              <div className="space-y-2">
                {soonBills.map((b) => (
                  <div key={b.purchase.id} className="flex items-center justify-between py-2 px-3 bg-amber-500/5 rounded-lg border border-amber-500/20">
                    <div>
                      <p className="text-sm font-medium text-white">{b.purchase.supplier_name}</p>
                      <p className="text-xs text-zinc-500">{t("cashflow.dueInDays").replace("{days}", String(b.daysToDue))}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <p className="text-sm font-bold text-amber-400 tabular-nums">{money(b.purchase.total_cost)}</p>
                      <Button onClick={() => handlePayBill(b.purchase.id)} size="sm" variant="outline" className="border-amber-500/50 text-amber-400 hover:bg-amber-500/10">
                        {t("cashflow.markPaid")}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {laterBills.length > 0 && (
            <div>
              <p className="text-sm font-semibold text-zinc-400 mb-2">{t("cashflow.later").replace("{count}", String(laterBills.length))}</p>
              <div className="space-y-2">
                {laterBills.slice(0, 5).map((b) => (
                  <div key={b.purchase.id} className="flex items-center justify-between py-2 px-3 bg-zinc-950 rounded-lg border border-zinc-800">
                    <div>
                      <p className="text-sm font-medium text-white">{b.purchase.supplier_name}</p>
                      <p className="text-xs text-zinc-500">{t("cashflow.dueInDays").replace("{days}", String(b.daysToDue))}</p>
                    </div>
                    <p className="text-sm font-bold text-zinc-300 tabular-nums">{money(b.purchase.total_cost)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
          {bills.length === 0 && (
            <p className="text-center text-zinc-500 py-8">{t("cashflow.noBills")}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}