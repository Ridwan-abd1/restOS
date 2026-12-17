"use client";
import { useState, useEffect, useSyncExternalStore } from "react";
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
import { generateDemoData, clearAllData } from "@/lib/seed";
import { useI18n } from "@/lib/i18n/use-i18n";
import { DeliverySettingsCard } from "@/components/delivery-settings-card";
import { useTheme } from "@/lib/use-theme";
// Inline mounted check — no setState in effect, no React 19 warning.
const emptySubscribe = () => () => {};
function useMounted() {
  return useSyncExternalStore(emptySubscribe, () => true, () => false);
}

export default function SettingsPage() {
  const mounted = useMounted();
  const { t } = useI18n();
  const [currency, setCurrency] = useState<CurrencySettings>({
    display: "RWF",
    rate: DEFAULT_RATE,
    rateUpdatedAt: "",
  });
  const [rateInput, setRateInput] = useState(DEFAULT_RATE.toString());
  const { theme, setTheme, themes } = useTheme();
  const [restaurant, setRestaurant] = useState({
    name: "Our Restaurant",
    momoNumber: "078X-XXX-XXX",
    address: "",
    phone: "",
  });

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
        /* ignore */
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [mounted]);

  const handleSaveCurrency = () => {
    const rate = parseFloat(rateInput);
    if (!Number.isFinite(rate) || rate <= 0) {
      alert(t("settings.validRateAlert"));
      return;
    }
    const updated = saveCurrencySettings({ display: currency.display, rate });
    setCurrency(updated);
    setRateInput(updated.rate.toString());
    alert(t("settings.currencySaved"));
  };

  const handleSaveRestaurant = () => {
    localStorage.setItem("restaurantSettings", JSON.stringify(restaurant));
    alert(t("settings.restaurantSaved"));
  };

  if (!mounted) {
    return (
      <div className="min-h-screen bg-background p-8 text-muted-foreground flex items-center justify-center">
        {t("settings.loading")}
      </div>
    );
  }

  return (
    <div className="min-h-full bg-transparent text-foreground p-4 sm:p-6 lg:p-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">{t("settings.title")}</h1>
          <p className="text-zinc-400 mt-1">{t("settings.subtitle")}</p>
        </div>

        {/* Currency */}
        <Card className="bg-card text-card-foreground border-border shadow-sm">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <DollarSign className="w-5 h-5 text-[var(--theme-accent)]" />
              <h2 className="text-lg font-bold text-card-foreground">{t("settings.currencyTitle")}</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="text-xs text-muted-foreground block mb-1.5">{t("settings.displayCurrency")}</label>
                <select
                  value={currency.display}
                  onChange={(e) => setCurrency({ ...currency, display: e.target.value as "RWF" | "USD" })}
                  className="w-full bg-background text-foreground border border-input rounded-md px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="RWF">{t("settings.rwfDefault")}</option>
                  <option value="USD">{t("settings.usdDisplayOnly")}</option>
                </select>
                <p className="text-xs text-muted-foreground mt-1.5">{t("settings.storedInRwf")}</p>
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1.5">{t("settings.exchangeRate")}</label>
                <Input
                  type="number"
                  step="0.01"
                  value={rateInput}
                  onChange={(e) => setRateInput(e.target.value)}
                  className="bg-background border-input text-foreground placeholder:text-muted-foreground"
                  placeholder="1450"
                />
                <p className="text-xs text-muted-foreground mt-1.5">{t("settings.currentRate")} {exchangeRateLabel(currency)}</p>
              </div>
            </div>
            <div className="flex justify-end pt-2 border-t border-border">
              <Button onClick={handleSaveCurrency} className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2">
                <Save className="w-4 h-4" /> {t("settings.saveCurrency")}
              </Button>
            </div>
          </CardContent>
        </Card>
        {/* Appearance */}
        <Card className="bg-card text-card-foreground border-border shadow-sm">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <Store className="w-5 h-5 text-[var(--theme-accent)]" />
              <h2 className="text-lg font-bold text-card-foreground">{t("settings.appearanceTitle")}</h2>
            </div>
            <p className="text-xs text-muted-foreground">{t("settings.appearanceDesc")}</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {themes.map((th) => {
                const active = theme === th.id;
                const nameKey = `theme.${th.id.replace("-", "_")}.name`;
                const descKey = `theme.${th.id.replace("-", "_")}.desc`;
                return (
                  <button key={th.id} type="button" onClick={() => setTheme(th.id)}
                    className={`flex flex-col gap-3 rounded-xl border-2 p-4 text-left transition-all ${
                      active ? "border-[var(--theme-accent)] bg-[var(--theme-surface-hover)] shadow-sm" : "border-border bg-background hover:border-[var(--theme-accent)]"
                    }`}>
                    <div className="flex h-16 items-center gap-2 rounded-lg p-2" style={{ background: th.swatch.bg }}>
                      <span className="block h-6 flex-1 rounded" style={{ background: th.swatch.accent }} />
                      <span className="block h-6 flex-1 rounded" style={{ background: th.swatch.text, opacity: 0.7 }} />
                    </div>
                    <div>
                      <p className={`text-sm font-semibold ${active ? "text-[var(--theme-accent-strong)]" : "text-foreground"}`}>
                        {t(nameKey)}
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{t(descKey)}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Restaurant Info */}
        <Card className="bg-card text-card-foreground border-border shadow-sm">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <Store className="w-5 h-5 text-[var(--theme-accent)]" />
              <h2 className="text-lg font-bold text-card-foreground">{t("settings.restaurantInfo")}</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-muted-foreground block mb-1.5">{t("settings.restaurantName")}</label>
                <Input
                  value={restaurant.name}
                  onChange={(e) => setRestaurant({ ...restaurant, name: e.target.value })}
                  className="bg-background border-input text-foreground placeholder:text-muted-foreground"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground block mb-1.5">{t("settings.phone")}</label>
                <Input
                  value={restaurant.phone}
                  onChange={(e) => setRestaurant({ ...restaurant, phone: e.target.value })}
                  className="bg-background border-input text-foreground placeholder:text-muted-foreground"
                />
              </div>
              <div className="md:col-span-2">
                <label className="text-xs text-muted-foreground block mb-1.5">{t("settings.momoNumber")}</label>
                <Input
                  value={restaurant.momoNumber}
                  onChange={(e) => setRestaurant({ ...restaurant, momoNumber: e.target.value })}
                  className="bg-background border-input text-foreground placeholder:text-muted-foreground"
                  placeholder="078X-XXX-XXX"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2 border-t border-border">
              <Button onClick={handleSaveRestaurant} className="bg-primary hover:bg-primary/90 text-primary-foreground gap-2">
                <Save className="w-4 h-4" /> {t("settings.saveRestaurant")}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* ── NEW: Delivery Pricing ── */}
        <DeliverySettingsCard />

        {/* Demo Data */}
        <Card className="bg-card text-card-foreground border-border shadow-sm">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center gap-2 mb-2">
              <RefreshCw className="w-5 h-5 text-amber-400" />
              <h2 className="text-lg font-bold text-card-foreground">{t("settings.demoData")}</h2>
            </div>
            <p className="text-xs text-muted-foreground">{t("settings.demoDescription")}</p>
            <div className="flex flex-wrap gap-3 pt-2 border-t border-border">
              <Button onClick={generateDemoData} className="bg-amber-600 hover:bg-amber-700 text-white gap-2">
                <RefreshCw className="w-4 h-4" /> {t("settings.loadDemo")}
              </Button>
              <Button onClick={() => clearAllData()} variant="outline" className="border-destructive/50 text-destructive hover:bg-destructive/10 gap-2">
                <AlertTriangle className="w-4 h-4" /> {t("settings.clearAll")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}