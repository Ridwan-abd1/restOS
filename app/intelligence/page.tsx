"use client";

import { useState } from "react";
import Link from "next/link";
import {
  TrendingUp, Clock, Tag, Package, Wallet, BarChart3,
  ArrowRight, AlertTriangle, DollarSign, Activity,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { loadIntelData, dishCosts, fixedMonthly } from "@/lib/intel/data";
import { buildDemand, trend, weekdaySummary } from "@/lib/intel/demand";
import { analyseDishes, costDrift, overrideFromDrift } from "@/lib/intel/pricing";
import { buildSheet, summarize, demoCounts } from "@/lib/intel/shrinkage";
import { payables, forecast, buildAlerts } from "@/lib/intel/cashflow";
import { useCurrency } from "@/lib/use-currency";
import { useMounted } from "@/lib/use-mounted";
import { cn } from "@/lib/utils";

export default function IntelligenceHub() {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <div className="space-y-6">
        <div className="glass-flat h-32 animate-pulse rounded-2xl" />
        <div className="grid gap-4 md:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="glass-flat h-48 animate-pulse rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }
  return <HubBody />;
}

function HubBody() {
  const { money } = useCurrency();
  const data = loadIntelData();

  // Demand snapshot
  const model = buildDemand(data.orders, dishCosts(data.menu), data.now);
  const demandTrend = trend(model);
  const weekdays = weekdaySummary(model);
  const busiest = [...weekdays].sort((a: { avgRevenue: number }, b: { avgRevenue: number }) => b.avgRevenue - a.avgRevenue)[0];

  // Pricing snapshot
  const drift = costDrift(data.ingredients, data.purchases, data.now);
  const dishes = analyseDishes({
    menu: data.menu,
    ingredients: data.ingredients,
    orders: data.orders,
    priceOverride: overrideFromDrift(drift),
    targetMarginPct: data.settings.target_margin_pct,
    now: data.now,
  });
  const dishesToReview = dishes.filter((d) => d.status === "raise" || d.status === "watch").length;
  const extraMonthlyCost = dishes.reduce((s, d) => s + d.extraMonthly, 0);

  // Inventory snapshot
  const sheet = buildSheet({
    ingredients: data.ingredients,
    purchases: data.purchases,
    orders: data.orders,
    menu: data.menu,
    counts: data.counts,
    now: data.now,
  });
  const demo = demoCounts(sheet);
  const summary = summarize(sheet.map((row) => ({ row, counted: demo[row.ing.id] ?? row.theoretical })), data.settings.tolerance_pct);
  const lowStock = data.ingredients.filter((i) => i.current_stock <= i.reorder_threshold).length;

  // Cash flow snapshot
  const bills = payables(data.purchases, data.settings.payment_terms_days, data.now);
  const fc = forecast({
    orders: data.orders,
    purchases: data.purchases,
    monthlyFixed: fixedMonthly(data.fixed),
    settings: data.settings,
    now: data.now,
  });
  const alerts = buildAlerts({
    bills,
    fc,
    spend: { thisWeek: 0, previousAvg: 0, weeklyChangePct: null, bigDays: [], topSupplier: null },
    settings: data.settings,
    fmt: money,
  });
  const overdueBills = bills.filter((b: { status: string }) => b.status === "overdue");
  const soonBills = bills.filter((b: { status: string }) => b.status === "due_soon");

  const modules = [
    {
      href: "/intelligence/demand",
      icon: Clock,
      title: "Demand & Time",
      description: "When you sell, what sells, and when you make or lose money.",
      stat: `${demandTrend.ordersPerDay.toFixed(1)} orders/day`,
      hint: demandTrend.growthPct === null ? "No trend yet" : `${demandTrend.growthPct >= 0 ? "+" : ""}${demandTrend.growthPct.toFixed(1)}% vs last week`,
      tone: demandTrend.growthPct === null ? "neutral" : demandTrend.growthPct >= 0 ? "good" : "warn",
    },
    {
      href: "/intelligence/pricing",
      icon: Tag,
      title: "Pricing Lab",
      description: "Track ingredient price drift and dish margins.",
      stat: `${dishesToReview} dishes to review`,
      hint: extraMonthlyCost > 0 ? `${money(extraMonthlyCost)} extra cost/month` : "Margins healthy",
      tone: dishesToReview === 0 ? "good" : "warn",
    },
    {
      href: "/intelligence/shrinkage",
      icon: Package,
      title: "Inventory Intelligence",
      description: "Theoretical vs counted stock. Catch waste and theft.",
      stat: `${lowStock} below threshold`,
      hint: summary.flagged > 0 ? `${summary.flagged} items flagged in last count` : "No counts yet",
      tone: lowStock > 0 ? "warn" : "good",
    },
    {
      href: "/intelligence/cashflow",
      icon: Wallet,
      title: "Cash Flow",
      description: "Bills, forecast, spending spikes, break-even.",
      stat: `${overdueBills.length} overdue`,
      hint: soonBills.length > 0 ? `${money(soonBills.reduce((s: number, b: { purchase: { total_cost: number } }) => s + b.purchase.total_cost, 0))} due in 7 days` : "No bills due soon",
      tone: overdueBills.length > 0 ? "warn" : "good",
    },
    {
      href: "/intelligence/profitability",
      icon: TrendingUp,
      title: "Profitability",
      description: "Which dishes make money, which ones don't.",
      stat: `${busiest?.name ?? "—"} strongest day`,
      hint: busiest ? `${money(busiest.avgRevenue)}/day avg` : "No data yet",
      tone: "neutral",
    },
    {
      href: "/intelligence/analytics",
      icon: BarChart3,
      title: "Analytics",
      description: "Deep dive into all your data.",
      stat: `${data.orders.length} orders total`,
      hint: `${data.menu.length} menu items`,
      tone: "neutral",
    },
  ];

  const criticalAlerts = alerts.filter((a: { level: string }) => a.level === "bad");
  const warningAlerts = alerts.filter((a: { level: string }) => a.level === "warn");
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-white flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-emerald-600 shadow-lg">
            <TrendingUp className="size-5 text-white" />
          </div>
          Intelligence Hub
        </h1>
        <p className="text-zinc-400 mt-1">
          The thinking layer of your restaurant. One glance at whats working and what needs attention.
        </p>
      </div>

      {/* Critical Alerts */}
      {criticalAlerts.length > 0 && (
        <Card className="bg-red-500/5 border-red-500/30">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="size-5 text-red-400" />
              <h2 className="text-lg font-semibold text-red-300">Needs attention now</h2>
            </div>
            <div className="space-y-2">
              {criticalAlerts.map((a: { level: string; title: string; detail: string }, i: number) => (
                <div key={i} className="flex items-start gap-3 text-sm">
                  <div className="size-1.5 rounded-full bg-red-400 mt-1.5 shrink-0" />
                  <div>
                    <p className="font-medium text-white">{a.title}</p>
                    <p className="text-zinc-400 text-xs mt-0.5">{a.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Warning Alerts */}
      {warningAlerts.length > 0 && criticalAlerts.length === 0 && (
        <Card className="bg-amber-500/5 border-amber-500/30">
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="size-5 text-amber-400" />
              <h2 className="text-lg font-semibold text-amber-300">Heads up</h2>
            </div>
            <div className="space-y-2">
              {warningAlerts.slice(0, 3).map((a: { level: string; title: string; detail: string }, i: number) => (
                <div key={i} className="flex items-start gap-3 text-sm">
                  <div className="size-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                  <div>
                    <p className="font-medium text-white">{a.title}</p>
                    <p className="text-zinc-400 text-xs mt-0.5">{a.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Module Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {modules.map((m) => {
          const Icon = m.icon;
          const toneClass =
            m.tone === "good" ? "text-emerald-400" :
            m.tone === "warn" ? "text-amber-400" : "text-zinc-300";
          return (
            <Link key={m.href} href={m.href}>
              <Card className="bg-zinc-900 border-zinc-800 hover:border-emerald-500/50 transition-all group h-full">
                <CardContent className="p-6 flex flex-col h-full">
                  <div className="flex items-start justify-between mb-4">
                    <div className="p-2.5 rounded-lg bg-white/5">
                      <Icon className="size-5 text-emerald-400" />
                    </div>
                    <ArrowRight className="size-4 text-zinc-600 group-hover:text-emerald-400 group-hover:translate-x-1 transition-all" />
                  </div>
                  <h3 className="text-lg font-semibold text-white mb-1">{m.title}</h3>
                  <p className="text-xs text-zinc-500 mb-4 flex-1">{m.description}</p>
                  <div className="pt-4 border-t border-zinc-800">
                    <p className={cn("text-xl font-bold tabular-nums", toneClass)}>{m.stat}</p>
                    <p className="text-xs text-zinc-500 mt-1">{m.hint}</p>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Quick Stats Footer */}
      <Card className="bg-zinc-900/50 border-zinc-800">
        <CardContent className="p-5">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-zinc-500 text-xs uppercase tracking-wider">Orders (30d)</p>
              <p className="text-lg font-bold text-white tabular-nums">{data.orders.length}</p>
            </div>
            <div>
              <p className="text-zinc-500 text-xs uppercase tracking-wider">Menu Items</p>
              <p className="text-lg font-bold text-white tabular-nums">{data.menu.length}</p>
            </div>
            <div>
              <p className="text-zinc-500 text-xs uppercase tracking-wider">Ingredients</p>
              <p className="text-lg font-bold text-white tabular-nums">{data.ingredients.length}</p>
            </div>
            <div>
              <p className="text-zinc-500 text-xs uppercase tracking-wider">Suppliers</p>
              <p className="text-lg font-bold text-white tabular-nums">{data.suppliers.length}</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}