"use client";

import { useState, useEffect } from "react";
import {
  TrendingUp, TrendingDown, DollarSign, ShoppingBag, Package, AlertTriangle, Minus, type LucideIcon,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { storage, type Order } from "@/lib/storage";
import { formatMoney } from "@/lib/format";
import { useMounted } from "@/lib/use-mounted";

type GlowColor = "emerald" | "amber" | "red" | "blue";

// FIX #1: Static class map (Tailwind can't build classes from template literals)
const glowStyles: Record<GlowColor, { bg: string; text: string }> = {
  emerald: { bg: "bg-emerald-500/10", text: "text-emerald-400" },
  amber: { bg: "bg-amber-500/10", text: "text-amber-400" },
  red: { bg: "bg-red-500/10", text: "text-red-400" },
  blue: { bg: "bg-blue-500/10", text: "text-blue-400" },
};

export default function DashboardPage() {
  const mounted = useMounted();

  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalSpending: 0,
    profit: 0,
    orderCount: 0,
    lowStockCount: 0,
    // Real trend data
    revenueTrend: null as number | null,
    ordersTrend: null as number | null,
    avgOrderValue: 0,
    profitMargin: 0,
    ordersToday: 0,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      const orders = storage.getOrders();
      const purchases = storage.getPurchases();
      const ingredients = storage.getIngredients();

      const totalRevenue = orders.reduce((sum, o) => sum + o.total, 0);
      const totalSpending = purchases.reduce((sum, p) => sum + p.total_cost, 0);
      const profit = totalRevenue - totalSpending;
      const lowStockCount = ingredients.filter((i) => i.current_stock <= i.reorder_threshold).length;

      // FIX #2: Calculate REAL trends from order timestamps
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const yesterdayStart = todayStart - 86400000;

      const revenueToday = orders
        .filter((o) => new Date(o.created_at).getTime() >= todayStart)
        .reduce((s, o) => s + o.total, 0);
      const revenueYesterday = orders
        .filter((o) => {
          const t = new Date(o.created_at).getTime();
          return t >= yesterdayStart && t < todayStart;
        })
        .reduce((s, o) => s + o.total, 0);

      const ordersToday = orders.filter((o) => new Date(o.created_at).getTime() >= todayStart).length;
      const ordersYesterday = orders.filter((o) => {
        const t = new Date(o.created_at).getTime();
        return t >= yesterdayStart && t < todayStart;
      }).length;

      const revenueTrend = revenueYesterday > 0 ? ((revenueToday - revenueYesterday) / revenueYesterday) * 100 : null;
      const ordersTrend = ordersYesterday > 0 ? ((ordersToday - ordersYesterday) / ordersYesterday) * 100 : null;
      const avgOrderValue = orders.length > 0 ? totalRevenue / orders.length : 0;
      const profitMargin = totalRevenue > 0 ? (profit / totalRevenue) * 100 : 0;

      setStats({
        totalRevenue,
        totalSpending,
        profit,
        orderCount: orders.length,
        lowStockCount,
        revenueTrend,
        ordersTrend,
        avgOrderValue,
        profitMargin,
        ordersToday,
      });
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const safeFormat = (val: number) => (mounted ? formatMoney(val) : "RWF 0");

  const statCards: { title: string; value: string; icon: LucideIcon; glow: GlowColor }[] = [
    { title: "Total Revenue", value: safeFormat(stats.totalRevenue), icon: DollarSign, glow: "emerald" },
    { title: "Total Spending", value: safeFormat(stats.totalSpending), icon: Package, glow: "amber" },
    { title: "Net Profit", value: safeFormat(stats.profit), icon: TrendingUp, glow: stats.profit >= 0 ? "emerald" : "red" },
    { title: "Orders", value: stats.orderCount.toString(), icon: ShoppingBag, glow: "blue" },
  ];

  // Helper to render trend direction icon + color
  const renderTrend = (trend: number | null) => {
    if (trend === null) {
      return (
        <span className="flex items-center gap-1 text-zinc-500">
          <Minus className="w-3.5 h-3.5" /> <span>No baseline</span>
        </span>
      );
    }
    if (trend > 0) {
      return (
        <span className="flex items-center gap-1 text-emerald-400">
          <TrendingUp className="w-3.5 h-3.5" /> <span>+{trend.toFixed(1)}%</span>
        </span>
      );
    }
    if (trend < 0) {
      return (
        <span className="flex items-center gap-1 text-red-400">
          <TrendingDown className="w-3.5 h-3.5" /> <span>{trend.toFixed(1)}%</span>
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1 text-zinc-400">
        <Minus className="w-3.5 h-3.5" /> <span>0%</span>
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-white">Dashboard</h1>
          <p className="text-zinc-400 mt-1">Real-time overview of your restaurant performance</p>
        </div>

        {/* Main Stat Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((card) => {
            const Icon = card.icon;
            const style = glowStyles[card.glow];
            return (
              <Card key={card.title} className="bg-zinc-900 border-zinc-800">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-sm text-zinc-400 mb-1">{card.title}</p>
                      <p className="text-2xl font-bold text-white">{card.value}</p>
                    </div>
                    <div className={`p-3 rounded-lg ${style.bg}`}>
                      <Icon className={`w-6 h-6 ${style.text}`} />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Trend Cards (smaller, real data) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="bg-zinc-900 border-zinc-800">
            <CardContent className="p-4">
              <p className="text-xs text-zinc-500 mb-1.5">Revenue vs Yesterday</p>
              <div className="text-lg font-bold">{renderTrend(stats.revenueTrend)}</div>
              <p className="text-[10px] text-zinc-600 mt-1">Todays sales trend</p>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900 border-zinc-800">
            <CardContent className="p-4">
              <p className="text-xs text-zinc-500 mb-1.5">Orders vs Yesterday</p>
              <div className="text-lg font-bold">{renderTrend(stats.ordersTrend)}</div>
              <p className="text-[10px] text-zinc-600 mt-1">{stats.ordersToday} order{stats.ordersToday === 1 ? "" : "s"} today</p>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900 border-zinc-800">
            <CardContent className="p-4">
              <p className="text-xs text-zinc-500 mb-1.5">Profit Margin</p>
              <div className={`text-lg font-bold ${stats.profitMargin >= 0 ? "text-emerald-400" : "text-red-400"}`}>
                {stats.orderCount > 0 ? `${stats.profitMargin.toFixed(1)}%` : "—"}
              </div>
              <p className="text-[10px] text-zinc-600 mt-1">Of total revenue</p>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900 border-zinc-800">
            <CardContent className="p-4">
              <p className="text-xs text-zinc-500 mb-1.5">Avg Order Value</p>
              <div className="text-lg font-bold text-white">
                {stats.orderCount > 0 ? safeFormat(stats.avgOrderValue) : "—"}
              </div>
              <p className="text-[10px] text-zinc-600 mt-1">Per order</p>
            </CardContent>
          </Card>
        </div>

        {/* Low Stock Alert */}
        {stats.lowStockCount > 0 && (
          <Card className="bg-zinc-900 border-zinc-800 border-2 border-amber-500/30">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-400" />
                <div>
                  <p className="font-semibold text-white">Low Stock Alert</p>
                  <p className="text-sm text-zinc-400">
                    {stats.lowStockCount} {stats.lowStockCount === 1 ? "ingredient" : "ingredients"} below reorder threshold
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick Actions */}
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold text-white mb-1">Quick Actions</h3>
            <p className="text-sm text-zinc-400 mb-4">Common tasks</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: "New Order", href: "/pos", icon: ShoppingBag },
                { label: "View Menu", href: "/menu", icon: Package },
                { label: "Check Inventory", href: "/ingredients", icon: AlertTriangle },
                { label: "Analytics", href: "/analytics", icon: TrendingUp },
              ].map((action) => {
                const Icon = action.icon;
                return (
                  <a
                    key={action.label}
                    href={action.href}
                    className="bg-zinc-950 border border-zinc-800 hover:bg-zinc-800 rounded-lg p-4 flex flex-col items-center gap-2 text-center transition-colors"
                  >
                    <Icon className="w-5 h-5 text-emerald-400" />
                    <span className="text-sm text-white">{action.label}</span>
                  </a>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}