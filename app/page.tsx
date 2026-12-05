"use client";

import { useState, useEffect } from "react";
import { TrendingUp, DollarSign, ShoppingBag, Package, AlertTriangle, type LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { storage } from "@/lib/storage";
import { formatMoney } from "@/lib/format";
import { useMounted } from "@/lib/use-mounted"; // <-- Added to prevent hydration mismatch

export default function DashboardPage() {
  const mounted = useMounted(); // <-- Tells us when it's safe to use localStorage-dependent formatting

  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalSpending: 0,
    profit: 0,
    orderCount: 0,
    lowStockCount: 0,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      const orders = storage.getOrders();
      const purchases = storage.getPurchases();
      const ingredients = storage.getIngredients();

      const totalRevenue = orders.reduce((sum, o) => sum + o.total, 0);
      const totalSpending = purchases.reduce((sum, p) => sum + p.total_cost, 0);
      const profit = totalRevenue - totalSpending;
      const lowStockCount = ingredients.filter(i => i.current_stock <= i.reorder_threshold).length;

      setStats({
        totalRevenue,
        totalSpending,
        profit,
        orderCount: orders.length,
        lowStockCount,
      });
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  // Safe formatter: matches server default ("RWF 0") until client mounts
  const safeFormat = (val: number) => (mounted ? formatMoney(val) : "RWF 0");

    type GlowColor = "emerald" | "amber" | "red" | "blue";
    
  const statCards: { title: string; value: string; icon: LucideIcon; glow: GlowColor; trend: string }[] = [
    {
      title: "Total Revenue",
      value: safeFormat(stats.totalRevenue),
      icon: DollarSign,
      glow: "emerald",
      trend: "+12.5%",
    },
    {
      title: "Total Spending",
      value: safeFormat(stats.totalSpending),
      icon: Package,
      glow: "amber",
      trend: "+8.2%",
    },
    {
      title: "Net Profit",
      value: safeFormat(stats.profit),
      icon: TrendingUp,
      glow: stats.profit >= 0 ? "emerald" : "red", // <-- FIXED: removed 'as const'
      trend: stats.profit >= 0 ? "+15.3%" : "-5.1%",
    },
    {
      title: "Orders",
      value: stats.orderCount.toString(),
      icon: ShoppingBag,
      glow: "blue",
      trend: "+23",
    },
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-white">Dashboard</h1>
          <p className="text-zinc-400 mt-1">Real-time overview of your restaurant performance</p>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <Card key={card.title} className={`bg-zinc-900 border-zinc-800 ${card.glow === "red" && stats.lowStockCount > 0 ? "border-red-500/50" : ""}`}>
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-sm text-zinc-400 mb-1">{card.title}</p>
                      <p className="text-2xl font-bold text-white">{card.value}</p>
                      <div className="flex items-center gap-1 mt-2">
                        <TrendingUp className="w-3 h-3 text-emerald-400" />
                        <span className="text-xs text-emerald-400">{card.trend}</span>
                      </div>
                    </div>
                    <div className={`p-3 rounded-lg bg-${card.glow}-500/10`}>
                      <Icon className={`w-6 h-6 text-${card.glow}-400`} />
                    </div>
                  </div>
                </CardContent>
                </Card>
            );
          })}
        </div>

        {/* Alerts Section */}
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