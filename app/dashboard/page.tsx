"use client";

import { useState, useEffect } from "react";
import { TrendingUp, DollarSign, ShoppingBag, Package, AlertTriangle, type LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { storage } from "@/lib/storage";
import { formatMoney } from "@/lib/format";
import { useMounted } from "@/lib/use-mounted";
import { useI18n } from "@/lib/i18n/use-i18n";

type GlowColor = "emerald" | "amber" | "red" | "blue";

// Explicit Tailwind classes — dynamic interpolation gets purged by Tailwind
const glowBg: Record<GlowColor, string> = {
  emerald: "bg-emerald-500/10",
  amber: "bg-amber-500/10",
  red: "bg-red-500/10",
  blue: "bg-blue-500/10",
};
const glowText: Record<GlowColor, string> = {
  emerald: "text-emerald-400",
  amber: "text-amber-400",
  red: "text-red-400",
  blue: "text-blue-400",
};

export default function DashboardPage() {
  const mounted = useMounted();
  const { t } = useI18n();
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

      setStats({ totalRevenue, totalSpending, profit, orderCount: orders.length, lowStockCount });
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const safeFormat = (val: number) => (mounted ? formatMoney(val) : "RWF 0");

  const statCards: { titleKey: string; value: string; icon: LucideIcon; glow: GlowColor; trend: string }[] = [
    { titleKey: "dashboard.totalRevenue", value: safeFormat(stats.totalRevenue), icon: DollarSign, glow: "emerald", trend: "+12.5%" },
    { titleKey: "dashboard.totalSpending", value: safeFormat(stats.totalSpending), icon: Package, glow: "amber", trend: "+8.2%" },
    { titleKey: "dashboard.netProfit", value: safeFormat(stats.profit), icon: TrendingUp, glow: stats.profit >= 0 ? "emerald" : "red", trend: stats.profit >= 0 ? "+15.3%" : "-5.1%" },
    { titleKey: "dashboard.orders", value: stats.orderCount.toString(), icon: ShoppingBag, glow: "blue", trend: "+23" },
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-white">{t("dashboard.title")}</h1>
          <p className="text-zinc-400 mt-1">{t("dashboard.subtitle")}</p>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <Card key={card.titleKey} className={`bg-zinc-900 border-zinc-800 ${card.glow === "red" && stats.lowStockCount > 0 ? "border-red-500/50" : ""}`}>
                <CardContent className="p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="text-sm text-zinc-400 mb-1">{t(card.titleKey)}</p>
                      <p className="text-2xl font-bold text-white">{card.value}</p>
                      <div className="flex items-center gap-1 mt-2">
                        <TrendingUp className="w-3 h-3 text-emerald-400" />
                        <span className="text-xs text-emerald-400">{card.trend}</span>
                      </div>
                    </div>
                    <div className={`p-3 rounded-lg ${glowBg[card.glow]}`}>
                      <Icon className={`w-6 h-6 ${glowText[card.glow]}`} />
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
                  <p className="font-semibold text-white">{t("dashboard.lowStockAlert")}</p>
                  <p className="text-sm text-zinc-400">
                    {stats.lowStockCount} {stats.lowStockCount === 1 ? t("dashboard.ingredientBelow") : t("dashboard.ingredientsBelow")}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Quick Actions */}
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold text-white mb-1">{t("dashboard.quickActions")}</h3>
            <p className="text-sm text-zinc-400 mb-4">{t("dashboard.commonTasks")}</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { labelKey: "dashboard.newOrder", href: "/pos", icon: ShoppingBag },
                { labelKey: "dashboard.viewMenu", href: "/menu", icon: Package },
                { labelKey: "dashboard.checkInventory", href: "/ingredients", icon: AlertTriangle },
                { labelKey: "dashboard.analytics", href: "/intelligence", icon: TrendingUp },
              ].map((action) => {
                const Icon = action.icon;
                return (
                  <a
                    key={action.labelKey}
                    href={action.href}
                    className="bg-zinc-950 border border-zinc-800 hover:bg-zinc-800 rounded-lg p-4 flex flex-col items-center gap-2 text-center transition-colors"
                  >
                    <Icon className="w-5 h-5 text-emerald-400" />
                    <span className="text-sm text-white">{t(action.labelKey)}</span>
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