"use client";

import { useState } from "react";
import { Database, Trash2, Download, AlertCircle, CheckCircle2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { generateDemoData, clearAllData } from "@/lib/seed";
import { storage } from "@/lib/storage";
import { formatMoney } from "@/lib/format";
import { useMounted } from "@/lib/use-mounted";

export default function AdminDataPage() {
  const mounted = useMounted();
  const [refreshKey, setRefreshKey] = useState(0);

  // Read current counts so the user sees what's already loaded
  const orders = mounted ? storage.getOrders() : [];
  const purchases = mounted ? storage.getPurchases() : [];
  const ingredients = mounted ? storage.getIngredients() : [];
  const menu = mounted ? storage.getMenuItems() : [];
  const suppliers = mounted ? storage.getSuppliers() : [];

  const totalRevenue = orders.reduce((s, o) => s + o.total, 0);
  const totalSpending = purchases.reduce((s, p) => s + p.total_cost, 0);

  const handleSeed = () => {
    generateDemoData(); // already shows confirm + reloads
  };

  const handleClear = () => {
    clearAllData(); // already shows confirm + reloads
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <Database className="w-8 h-8 text-emerald-400" />
            Data Management
          </h1>
          <p className="text-zinc-400 mt-1">
            Load realistic demo data for presentations, or clear everything to start fresh.
          </p>
        </div>

        {/* Current State Card */}
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-6">
            <h2 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              Current State
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
              <Stat label="Menu Items" value={menu.length} />
              <Stat label="Ingredients" value={ingredients.length} />
              <Stat label="Suppliers" value={suppliers.length} />
              <Stat label="Orders" value={orders.length} />
              <Stat label="Purchases" value={purchases.length} />
            </div>
            <div className="mt-4 pt-4 border-t border-zinc-800 grid grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-zinc-500">Total Revenue</p>
                <p className="text-lg font-bold text-emerald-400 tabular-nums">
                  {mounted ? formatMoney(totalRevenue) : "RWF 0"}
                </p>
              </div>
              <div>
                <p className="text-zinc-500">Total Spending</p>
                <p className="text-lg font-bold text-amber-400 tabular-nums">
                  {mounted ? formatMoney(totalSpending) : "RWF 0"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="bg-zinc-900 border-zinc-800 hover:border-emerald-500/50 transition-colors">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-lg bg-emerald-500/10">
                  <Download className="w-6 h-6 text-emerald-400" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-white">Load Demo Data</h3>
                  <p className="text-sm text-zinc-400 mt-1">
                    Fills the system with 30 days of realistic orders, purchases, ingredient stock,
                    supplier bills (some unpaid), and price rises. Same data every time (seed 20261204).
                  </p>
                  <div className="mt-3 space-y-1 text-xs text-zinc-500">
                    <p>• ~950 orders with realistic weekday/hour patterns</p>
                    <p>• 10 suppliers with weekly deliveries</p>
                    <p>• Ingredient prices rose in the last 12 days</p>
                    <p>• 3 live orders so the kitchen screen isnt empty</p>
                  </div>
                  <Button
                    onClick={handleSeed}
                    className="w-full mt-4 bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    Load Demo Data
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900 border-zinc-800 hover:border-red-500/50 transition-colors">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <div className="p-3 rounded-lg bg-red-500/10">
                  <Trash2 className="w-6 h-6 text-red-400" />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-white">Clear All Data</h3>
                  <p className="text-sm text-zinc-400 mt-1">
                    Permanently delete everything: orders, purchases, ingredients, suppliers,
                    menu items, stock counts, cash settings. This cannot be undone.
                  </p>
                  <div className="mt-3 flex items-start gap-2 text-xs text-amber-400/80 bg-amber-500/5 p-2 rounded">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>Use this before a demo so the numbers you show are predictable.</span>
                  </div>
                  <Button
                    onClick={handleClear}
                    variant="outline"
                    className="w-full mt-4 border-red-500/50 text-red-400 hover:bg-red-500/10"
                  >
                    Clear All Data
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tip */}
        <Card className="bg-zinc-900/50 border-zinc-800">
          <CardContent className="p-4 flex items-start gap-3 text-sm">
            <AlertCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-zinc-400">
              <span className="text-white font-semibold">Tip:</span> Before a demo, click{" "}
              <span className="text-emerald-400">Clear All Data</span>, then{" "}
              <span className="text-emerald-400">Load Demo Data</span>. You will always get the
              same numbers, so you can rehearse exactly what you will say.
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="text-zinc-500 text-xs uppercase tracking-wider">{label}</p>
      <p className="text-xl font-bold text-white tabular-nums">{value}</p>
    </div>
  );
}