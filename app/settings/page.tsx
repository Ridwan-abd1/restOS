"use client";

import { useState, useEffect } from "react";
import { Save, DollarSign, RefreshCw, Store, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  getCurrencySettings,
  saveCurrencySettings,
  exchangeRateLabel,
  DEFAULT_RATE,
  type CurrencySettings,
} from "@/lib/currency";
import { useMounted } from "@/lib/use-mounted";
import { generateDemoData, clearAllData } from "@/lib/seed";

export default function SettingsPage() {
  const mounted = useMounted();
  
  const [currency, setCurrency] = useState<CurrencySettings>({
    display: "RWF",
    rate: DEFAULT_RATE,
    rateUpdatedAt: "",
  });
  const [rateInput, setRateInput] = useState(DEFAULT_RATE.toString());
  const [restaurant, setRestaurant] = useState({
    name: "Our Restaurant",
    momoNumber: "078X-XXX-XXX",
    address: "",
    phone: "",
  });

  // Defer localStorage reads to the next tick to avoid synchronous setState warning
  useEffect(() => {
    if (!mounted) return;
    
    const timer = setTimeout(() => {
      const curr = getCurrencySettings();
      setCurrency(curr);
      setRateInput(curr.rate.toString());
      
      try {
        const rawRest = localStorage.getItem("restaurantSettings");
        if (rawRest) {
          const parsed = JSON.parse(rawRest);
          setRestaurant((prev) => ({ ...prev, ...parsed }));
        }
      } catch {
        // ignore parse errors
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [mounted]);

  const handleSaveCurrency = () => {
    const rate = parseFloat(rateInput);
    if (!Number.isFinite(rate) || rate <= 0) {
      alert("Enter a valid rate (e.g., 1450)");
      return;
    }
    const updated = saveCurrencySettings({ display: currency.display, rate });
    setCurrency(updated);
    setRateInput(updated.rate.toString());
    alert("✅ Currency settings saved!");
  };

  const handleSaveRestaurant = () => {
    localStorage.setItem("restaurantSettings", JSON.stringify(restaurant));
    alert("✅ Restaurant settings saved!");
  };

  if (!mounted) {
    return (
      <div className="min-h-screen bg-zinc-950 p-8 text-zinc-500 flex items-center justify-center">
        Loading settings...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-white">Settings</h1>
          <p className="text-zinc-400 mt-1">Configure currency, restaurant info, and system defaults.</p>
        </div>

        {/* ── CURRENCY CARD (Top) ── */}
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <DollarSign className="w-5 h-5 text-emerald-400" />
              <h2 className="text-lg font-bold text-white">Currency & Exchange Rate</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="text-xs text-zinc-400 block mb-1.5">Display Currency</label>
                <select
                  value={currency.display}
                  onChange={(e) => setCurrency({ ...currency, display: e.target.value as "RWF" | "USD" })}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm text-white outline-none focus:ring-1 focus:ring-emerald-500"
                >
                  <option value="RWF">RWF — Rwandan Franc (Default)</option>
                  <option value="USD">USD — US Dollar (Display Only)</option>
                </select>
                <p className="text-xs text-zinc-500 mt-1.5">All data is stored in RWF. USD is just a converted view.</p>
              </div>
              <div>
                <label className="text-xs text-zinc-400 block mb-1.5">Exchange Rate (RWF per 1 USD)</label>
                <Input
                  type="number"
                  step="0.01"
                  value={rateInput}
                  onChange={(e) => setRateInput(e.target.value)}
                  className="bg-zinc-950 border-zinc-800 text-white"
                  placeholder="1450"
                />
                <p className="text-xs text-zinc-500 mt-1.5">Current: {exchangeRateLabel(currency)}</p>
              </div>
            </div>
            <div className="flex justify-end pt-2 border-t border-zinc-800">
              <Button onClick={handleSaveCurrency} className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2">
                <Save className="w-4 h-4" /> Save Currency Settings
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* ── RESTAURANT INFO ── */}
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <Store className="w-5 h-5 text-emerald-400" />
              <h2 className="text-lg font-bold text-white">Restaurant Info</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-zinc-400 block mb-1.5">Restaurant Name</label>
                <Input
                  value={restaurant.name}
                  onChange={(e) => setRestaurant({ ...restaurant, name: e.target.value })}
                  className="bg-zinc-950 border-zinc-800 text-white"
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400 block mb-1.5">Phone</label>
                <Input
                  value={restaurant.phone}
                  onChange={(e) => setRestaurant({ ...restaurant, phone: e.target.value })}
                  className="bg-zinc-950 border-zinc-800 text-white"
                />
              </div>
              <div className="md:col-span-2">
                <label className="text-xs text-zinc-400 block mb-1.5">Official MoMo Merchant Number (for WhatsApp/SMS bills)</label>
                <Input
                  value={restaurant.momoNumber}
                  onChange={(e) => setRestaurant({ ...restaurant, momoNumber: e.target.value })}
                  className="bg-zinc-950 border-zinc-800 text-white"
                  placeholder="078X-XXX-XXX"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2 border-t border-zinc-800">
              <Button onClick={handleSaveRestaurant} className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2">
                <Save className="w-4 h-4" /> Save Restaurant Info
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* ── DEMO DATA ── */}
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <RefreshCw className="w-5 h-5 text-amber-400" />
              <h2 className="text-lg font-bold text-white">Demo Data</h2>
            </div>
            <p className="text-xs text-zinc-500">Load a fixed set of demo data (400 orders, 30 ingredients, 150 purchases). Same seed = same numbers every time.</p>
            <div className="flex gap-3 pt-2 border-t border-zinc-800">
              <Button onClick={generateDemoData} className="bg-amber-600 hover:bg-amber-700 text-white gap-2">
                <RefreshCw className="w-4 h-4" /> Load Demo Data
              </Button>
              <Button onClick={clearAllData} variant="outline" className="border-red-500/50 text-red-400 hover:bg-red-500/10 gap-2">
                <AlertTriangle className="w-4 h-4" /> Clear All Data
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}