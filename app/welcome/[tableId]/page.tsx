"use client";

import { useParams, useRouter } from "next/navigation";
import { Utensils, ArrowRight, QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useI18n } from "@/lib/i18n/use-i18n";

export default function WelcomePage() {
  const { t } = useI18n();
  const params = useParams();
  const router = useRouter();
  const tableId = (params?.tableId as string) || "T1";

  const handleStartOrder = () => {
    router.push(`/order/${tableId}`);
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center p-6">
      <div className="max-w-md w-full space-y-8 text-center">
        
        {/* Logo / Branding Area */}
        <div className="w-24 h-24 mx-auto bg-emerald-500/10 rounded-full flex items-center justify-center border border-emerald-500/20">
          <Utensils className="w-12 h-12 text-emerald-400" />
        </div>

        <div className="space-y-2">
          <h1 className="text-4xl font-bold text-white tracking-tight">
            Resto OS
          </h1>
          <p className="text-zinc-400 text-lg">
            {t("welcome.title")}
          </p>
        </div>

        {/* Table Info Card */}
        <Card className="bg-zinc-900 border-zinc-800">
          <CardContent className="p-6 flex flex-col items-center gap-4">
            <div className="flex items-center gap-2 text-zinc-400">
              <QrCode className="w-5 h-5" />
              <span className="text-sm uppercase tracking-wider">{t("welcome.seated")}</span>
            </div>
            <div className="text-5xl font-black text-emerald-400">
              {t("welcome.tableNumber").replace("{tableId}", tableId)}
            </div>
          </CardContent>
        </Card>

        {/* Action Button */}
        <Button
          onClick={handleStartOrder}
          className="w-full h-14 bg-emerald-600 hover:bg-emerald-700 text-white text-lg font-bold shadow-lg shadow-emerald-900/50 transition-all hover:scale-[1.02]"
        >
          {t("welcome.viewMenuOrder")}
          <ArrowRight className="w-5 h-5 ml-2" />
        </Button>

        <p className="text-xs text-zinc-600 pt-4">
          {t("welcome.scanHint")}
        </p>
      </div>
    </div>
  );
}