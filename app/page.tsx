"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Utensils, ArrowRight, Star, Clock, MapPin, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { storage, type MenuItem } from "@/lib/storage";
import { formatMoney } from "@/lib/format";
import { useI18n } from "@/lib/i18n/use-i18n";

export default function LandingPage() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [featuredItems, setFeaturedItems] = useState<MenuItem[]>([]);
  const [year, setYear] = useState<number | null>(null);

  const catLabel = (c: string) => {
    const k = `menu.cat.${c.toLowerCase()}`;
    const v = t(k);
    return v === k ? c : v;
  };

  const descFor = (item: MenuItem) =>
    locale === "ar"
      ? item.description_ar || item.description
      : item.description || item.description_ar;

  useEffect(() => {
    const timer = setTimeout(() => {
      const items = storage.getMenuItems();
      setFeaturedItems(items.filter((i) => i.status === "available").slice(0, 6));
      setYear(new Date().getFullYear());
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const startOrder = () => {
    router.push("/order-online");
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* ── Hero Section ── */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 via-zinc-950 to-zinc-950 pointer-events-none" />
        
        <div className="relative max-w-4xl mx-auto px-6 pt-20 pb-16 text-center">
          <div className="w-20 h-20 mx-auto bg-emerald-500/10 rounded-2xl flex items-center justify-center border border-emerald-500/20 mb-6">
            <Utensils className="w-10 h-10 text-emerald-400" />
          </div>

          <h1 className="text-5xl md:text-6xl font-black text-white tracking-tight mb-4">
            Resto <span className="text-emerald-400">OS</span>
          </h1>
          <p className="text-xl text-zinc-400 max-w-2xl mx-auto mb-2">
            {t("menu.tagline")}
          </p>
          <p className="text-sm text-zinc-500 mb-8">
            {t("menu.hours")}
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Button
              onClick={startOrder}
              className="h-14 px-8 bg-emerald-600 hover:bg-emerald-700 text-white text-lg font-bold shadow-lg shadow-emerald-900/50 transition-all hover:scale-[1.03]"
            >
              {t("landing.orderNow")}
              <ArrowRight className="w-5 h-5 ml-2" />
            </Button>
            <Button
              onClick={() => router.push("/order-online")}
              variant="outline"
              className="h-14 px-8 border-zinc-700 text-zinc-200 hover:bg-zinc-900 text-lg font-semibold"
            >
              {t("landing.browseMenu")}
            </Button>
          </div>
        </div>
      </div>

      {/* ── Info Strip ── */}
      <div className="border-y border-zinc-800 bg-zinc-900/50">
        <div className="max-w-4xl mx-auto px-6 py-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
          <div className="flex items-center justify-center gap-2 text-sm text-zinc-300">
            <Clock className="w-4 h-4 text-emerald-400" />
            <span>{t("landing.readyIn")}</span>
          </div>
          <div className="flex items-center justify-center gap-2 text-sm text-zinc-300">
            <Star className="w-4 h-4 text-emerald-400" />
            <span>{t("landing.freshDaily")}</span>
          </div>
          <div className="flex items-center justify-center gap-2 text-sm text-zinc-300">
            <MapPin className="w-4 h-4 text-emerald-400" />
            <span>{t("landing.dineInTakeaway")}</span>
          </div>
        </div>
      </div>

      {/* ── Featured Menu ── */}
      <div className="max-w-5xl mx-auto px-6 py-14">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-bold text-white mb-2">{t("landing.popularDishes")}</h2>
          <p className="text-zinc-400">{t("landing.tasteWaiting")}</p>
        </div>

        {featuredItems.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {featuredItems.map((item) => {
              const desc = descFor(item);
              return (
                <Card
                  key={item.id}
                  onClick={startOrder}
                  className="bg-zinc-900 border-zinc-800 hover:border-emerald-500/50 transition-all cursor-pointer group"
                >
                  <CardContent className="p-5 flex gap-4">
                    <div className="w-16 h-16 bg-zinc-800 rounded-xl flex items-center justify-center text-3xl flex-shrink-0 group-hover:scale-110 transition-transform">
                      {item.image}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-white truncate">{item.name}</h3>
                      {desc && (
                        <p className="text-sm text-zinc-400 mt-1 line-clamp-2">{desc}</p>
                      )}
                      <p className="text-xs text-zinc-500 mt-1">{catLabel(item.category)}</p>
                      <p className="text-emerald-400 font-bold mt-2">{formatMoney(item.price)}</p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-12 text-zinc-500">
            <p>{t("landing.menuLoading")}</p>
          </div>
        )}

        <div className="text-center mt-10">
          <Button
            onClick={startOrder}
            variant="outline"
            className="border-emerald-500/50 text-emerald-400 hover:bg-emerald-500/10 h-12 px-8"
          >
            {t("landing.viewFullMenu")}
            <ArrowRight className="w-4 h-4 ml-2" />
          </Button>
        </div>
      </div>

      {/* ── Footer ── */}
      <footer className="border-t border-zinc-800 py-10">
        <div className="max-w-4xl mx-auto px-6 text-center space-y-3">
          <div className="flex items-center justify-center gap-2 text-zinc-400">
            <Phone className="w-4 h-4" />
            <span className="text-sm">+250 788 000 000</span>
          </div>
          <div className="flex items-center justify-center gap-2 text-zinc-400">
            <MapPin className="w-4 h-4" />
            <span className="text-sm">KN 4 Ave, Kigali, Rwanda</span>
          </div>
          <p className="text-xs text-zinc-600 pt-4">
            {year !== null
              ? t("landing.copyright").replace("{year}", String(year))
              : ""}
          </p>
        </div>
      </footer>
    </div>
  );
}