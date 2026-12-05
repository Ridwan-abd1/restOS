"use client";

import { useState, useEffect } from "react";
import { TrendingUp, TrendingDown, AlertTriangle, Award, ArrowLeft } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { storage, type MenuItem } from "@/lib/storage";
import Link from "next/link";

interface ProfitabilityData {
  item: MenuItem;
  cost: number;
  profit: number;
  margin: number;
  soldCount: number;
  totalRevenue: number;
  totalProfit: number;
  category: "star" | "plowhorse" | "puzzle" | "dog";
}

export default function ProfitabilityPage() {
  const [data, setData] = useState<ProfitabilityData[]>([]);
  const [avgMargin, setAvgMargin] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      const menuItems = storage.getMenuItems();
      const orders = storage.getOrders();
      const ingredients = storage.getIngredients();

      const profitabilityData: ProfitabilityData[] = menuItems.map(item => {
        // Calculate real cost
        let cost = 0;
        if (item.recipe && item.recipe.length > 0) {
          item.recipe.forEach(recipeLine => {
            const ingredient = ingredients.find(i => i.id === recipeLine.ingredient_id);
            if (ingredient) {
              cost += recipeLine.quantity * ingredient.cost_per_unit;
            }
          });
        }

        const profit = item.price - cost;
        const margin = item.price > 0 ? (profit / item.price) * 100 : 0;

        // Count sales
        const soldCount = orders.reduce((sum, order) => {
          return sum + order.items
            .filter(oi => oi.name === item.name)
            .reduce((s, oi) => s + oi.quantity, 0);
        }, 0);

        const totalRevenue = soldCount * item.price;
        const totalProfit = soldCount * profit;

        // Categorize (simplified BCG matrix)
        const avgSoldCount = orders.length > 0 ? orders.reduce((sum, order) => sum + order.items.length, 0) / menuItems.length : 0;
        const targetMargin = 30; // Industry standard

        let category: "star" | "plowhorse" | "puzzle" | "dog";
        if (margin >= targetMargin && soldCount >= avgSoldCount) {
          category = "star";
        } else if (margin < targetMargin && soldCount >= avgSoldCount) {
          category = "plowhorse";
        } else if (margin >= targetMargin && soldCount < avgSoldCount) {
          category = "puzzle";
        } else {
          category = "dog";
        }

        return {
          item,
          cost,
          profit,
          margin,
          soldCount,
          totalRevenue,
          totalProfit,
          category,
        };
      });

      setData(profitabilityData);

      // Calculate average margin
      const totalMargin = profitabilityData.reduce((sum, d) => sum + d.margin, 0);
      setAvgMargin(profitabilityData.length > 0 ? totalMargin / profitabilityData.length : 0);
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  const stars = data.filter(d => d.category === "star");
  const plowhorses = data.filter(d => d.category === "plowhorse");
  const puzzles = data.filter(d => d.category === "puzzle");
  const dogs = data.filter(d => d.category === "dog");

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "star": return <Award className="w-5 h-5 text-yellow-400" />;
      case "plowhorse": return <TrendingUp className="w-5 h-5 text-blue-400" />;
      case "puzzle": return <AlertTriangle className="w-5 h-5 text-purple-400" />;
      case "dog": return <TrendingDown className="w-5 h-5 text-red-400" />;
      default: return null;
    }
  };

  const getCategoryColor = (category: string) => {
    switch (category) {
      case "star": return "border-yellow-500/50 bg-yellow-500/10";
      case "plowhorse": return "border-blue-500/50 bg-blue-500/10";
      case "puzzle": return "border-purple-500/50 bg-purple-500/10";
      case "dog": return "border-red-500/50 bg-red-500/10";
      default: return "border-zinc-800 bg-zinc-900";
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="flex items-center gap-4">
          <Link href="/dashboard">
            <button className="p-2 hover:bg-zinc-800 rounded-lg transition-colors">
              <ArrowLeft className="w-5 h-5 text-zinc-400" />
            </button>
          </Link>
          <div>
            <h1 className="text-3xl font-bold text-white">Menu Profitability Engine</h1>
            <p className="text-zinc-400 mt-1">Real-time analysis of which dishes make you rich and which bleed you dry.</p>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card className="bg-gradient-to-br from-yellow-900/20 to-zinc-900 border-yellow-500/30">
            <CardContent className="p-4">
              <p className="text-xs text-zinc-400 mb-1">Stars</p>
              <p className="text-2xl font-bold text-yellow-400">{stars.length}</p>
              <p className="text-xs text-zinc-500">High profit, high popularity</p>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-blue-900/20 to-zinc-900 border-blue-500/30">
            <CardContent className="p-4">
              <p className="text-xs text-zinc-400 mb-1">Plowhorses</p>
              <p className="text-2xl font-bold text-blue-400">{plowhorses.length}</p>
              <p className="text-xs text-zinc-500">Low profit, high popularity</p>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-purple-900/20 to-zinc-900 border-purple-500/30">
            <CardContent className="p-4">
              <p className="text-xs text-zinc-400 mb-1">Puzzles</p>
              <p className="text-2xl font-bold text-purple-400">{puzzles.length}</p>
              <p className="text-xs text-zinc-500">High profit, low popularity</p>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-red-900/20 to-zinc-900 border-red-500/30">
            <CardContent className="p-4">
              <p className="text-xs text-zinc-400 mb-1">Dogs</p>
              <p className="text-2xl font-bold text-red-400">{dogs.length}</p>
              <p className="text-xs text-zinc-500">Low profit, low popularity</p>
            </CardContent>
          </Card>
        </div>

        {/* Average Margin */}
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-6">
            <p className="text-sm text-zinc-400 mb-2">Average Menu Margin</p>
            <p className={`text-4xl font-bold ${avgMargin >= 30 ? "text-emerald-400" : avgMargin >= 20 ? "text-amber-400" : "text-red-400"}`}>
              {avgMargin.toFixed(1)}%
            </p>
            <p className="text-xs text-zinc-500 mt-2">Industry standard: 30%</p>
          </CardContent>
        </Card>

        {/* 2x2 Matrix */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Stars */}
          <Card className={`border-2 ${getCategoryColor("star")}`}>
            <CardContent className="p-6">
              <div className="flex items-center gap-2 mb-4">
                {getCategoryIcon("star")}
                <h2 className="text-xl font-bold text-yellow-400">Stars</h2>
              </div>
              <p className="text-xs text-zinc-400 mb-4">High profit, high popularity. These are your money-makers. Protect them.</p>
              <div className="space-y-2">
                {stars.map(d => (
                  <div key={d.item.id} className="flex items-center justify-between bg-zinc-950/50 rounded-lg p-3">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{d.item.image}</span>
                      <div>
                        <p className="font-semibold text-white">{d.item.name}</p>
                        <p className="text-xs text-zinc-500">Sold: {d.soldCount} · Revenue: ${d.totalRevenue.toFixed(0)}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-yellow-400">{d.margin.toFixed(0)}%</p>
                      <p className="text-xs text-zinc-500">margin</p>
                    </div>
                  </div>
                ))}
                {stars.length === 0 && <p className="text-sm text-zinc-500 italic">No stars yet</p>}
              </div>
            </CardContent>
          </Card>

          {/* Plowhorses */}
          <Card className={`border-2 ${getCategoryColor("plowhorse")}`}>
            <CardContent className="p-6">
              <div className="flex items-center gap-2 mb-4">
                {getCategoryIcon("plowhorse")}
                <h2 className="text-xl font-bold text-blue-400">Plowhorses</h2>
              </div>
              <p className="text-xs text-zinc-400 mb-4">Low profit, high popularity. Customers love them, but they dont make you much. Consider raising prices.</p>
              <div className="space-y-2">
                {plowhorses.map(d => (
                  <div key={d.item.id} className="flex items-center justify-between bg-zinc-950/50 rounded-lg p-3">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{d.item.image}</span>
                      <div>
                        <p className="font-semibold text-white">{d.item.name}</p>
                        <p className="text-xs text-zinc-500">Sold: {d.soldCount} · Revenue: ${d.totalRevenue.toFixed(0)}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-blue-400">{d.margin.toFixed(0)}%</p>
                      <p className="text-xs text-zinc-500">margin</p>
                    </div>
                  </div>
                ))}
                {plowhorses.length === 0 && <p className="text-sm text-zinc-500 italic">No plowhorses yet</p>}
              </div>
            </CardContent>
          </Card>

          {/* Puzzles */}
          <Card className={`border-2 ${getCategoryColor("puzzle")}`}>
            <CardContent className="p-6">
              <div className="flex items-center gap-2 mb-4">
                {getCategoryIcon("puzzle")}
                <h2 className="text-xl font-bold text-purple-400">Puzzles</h2>
              </div>
              <p className="text-xs text-zinc-400 mb-4">High profit, low popularity. Great margins but nobody orders them. Better marketing needed.</p>
              <div className="space-y-2">
                {puzzles.map(d => (
                  <div key={d.item.id} className="flex items-center justify-between bg-zinc-950/50 rounded-lg p-3">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{d.item.image}</span>
                      <div>
                        <p className="font-semibold text-white">{d.item.name}</p>
                        <p className="text-xs text-zinc-500">Sold: {d.soldCount} · Revenue: ${d.totalRevenue.toFixed(0)}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-purple-400">{d.margin.toFixed(0)}%</p>
                      <p className="text-xs text-zinc-500">margin</p>
                    </div>
                  </div>
                ))}
                {puzzles.length === 0 && <p className="text-sm text-zinc-500 italic">No puzzles yet</p>}
              </div>
            </CardContent>
          </Card>

          {/* Dogs */}
          <Card className={`border-2 ${getCategoryColor("dog")}`}>
            <CardContent className="p-6">
              <div className="flex items-center gap-2 mb-4">
                {getCategoryIcon("dog")}
                <h2 className="text-xl font-bold text-red-400">Dogs</h2>
              </div>
              <p className="text-xs text-zinc-400 mb-4">Low profit, low popularity. These are bleeding you dry. Consider removing them from the menu.</p>
              <div className="space-y-2">
                {dogs.map(d => (
                  <div key={d.item.id} className="flex items-center justify-between bg-zinc-950/50 rounded-lg p-3">
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{d.item.image}</span>
                      <div>
                        <p className="font-semibold text-white">{d.item.name}</p>
                        <p className="text-xs text-zinc-500">Sold: {d.soldCount} · Revenue: ${d.totalRevenue.toFixed(0)}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-red-400">{d.margin.toFixed(0)}%</p>
                      <p className="text-xs text-zinc-500">margin</p>
                    </div>
                  </div>
                ))}
                {dogs.length === 0 && <p className="text-sm text-zinc-500 italic">No dogs yet</p>}
              </div>
            </CardContent>
          </Card>

        </div>

      </div>
    </div>
  );
}