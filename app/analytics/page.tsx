"use client";

import { useState, useEffect } from "react";
import { DollarSign, TrendingUp, Package, AlertTriangle } from "lucide-react";
import { GlassCard } from "@/components/ui/glass";
import { storage } from "@/lib/storage";
import { formatMoney } from "@/lib/format";

export default function Analytics() {
  // 1. Initialize with 0 so server and client match perfectly on first render
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [totalSpending, setTotalSpending] = useState(0);
  const [orderCount, setOrderCount] = useState(0);
  const [lowStockCount, setLowStockCount] = useState(0);

  // 2. Defer reading from localStorage to the next event loop tick
  useEffect(() => {
    const timer = setTimeout(() => {
      const orders = storage.getOrders();
      const purchases = storage.getPurchases();
      const ingredients = storage.getIngredients();

      const revenue = orders.reduce((sum, o) => sum + o.total, 0);
      const spending = purchases.reduce((sum, p) => sum + p.total_cost, 0);
      const lowStock = ingredients.filter(i => i.current_stock <= i.reorder_threshold).length;

      setTotalRevenue(revenue);
      setTotalSpending(spending);
      setOrderCount(orders.length);
      setLowStockCount(lowStock);
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="min-h-screen p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-white">Analytics</h1>
          <p className="text-zinc-400 mt-1">Deep dive into your restaurants financial performance.</p>
        </div>

        {/* Stat Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <GlassCard glow="emerald" interactive>
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-emerald-500/10">
                <TrendingUp className="w-6 h-6 text-emerald-400" />
              </div>
              <div>
                <p className="text-sm text-zinc-400">Total Revenue</p>
                <p className="text-3xl font-bold text-white">{formatMoney(totalRevenue)}</p>
              </div>
            </div>
          </GlassCard>

          <GlassCard glow="amber" interactive>
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-amber-500/10">
                <Package className="w-6 h-6 text-amber-400" />
              </div>
              <div>
                <p className="text-sm text-zinc-400">Total Cost of Goods</p>
                <p className="text-3xl font-bold text-white">{formatMoney(totalSpending)}</p>
              </div>
            </div>
          </GlassCard>

          <GlassCard glow="blue" interactive>
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-lg bg-blue-500/10">
                <DollarSign className="w-6 h-6 text-blue-400" />
              </div>
              <div>
                <p className="text-sm text-zinc-400">Total Orders</p>
                <p className="text-3xl font-bold text-white">{orderCount}</p>
              </div>
            </div>
          </GlassCard>

          <GlassCard glow={lowStockCount > 0 ? "red" : "emerald"} interactive>
            <div className="flex items-center gap-4">
              <div className={`p-3 rounded-lg ${lowStockCount > 0 ? "bg-red-500/10" : "bg-emerald-500/10"}`}>
                <AlertTriangle className={`w-6 h-6 ${lowStockCount > 0 ? "text-red-400" : "text-emerald-400"}`} />
              </div>
              <div>
                <p className="text-sm text-zinc-400">Low Stock Alerts</p>
                <p className="text-3xl font-bold text-white">{lowStockCount}</p>
              </div>
            </div>
          </GlassCard>
        </div>

        {/* Placeholder for future charts/tables */}
        <GlassCard title="Performance Overview" subtitle="Historical data and trends">
          <div className="h-64 flex items-center justify-center text-zinc-500 border border-dashed border-zinc-800 rounded-lg bg-background/40">
            Chart components will be integrated here
          </div>
        </GlassCard>

      </div>
    </div>
  );
}