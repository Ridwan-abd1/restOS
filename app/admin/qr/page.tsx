"use client";

import { useState, useEffect } from "react";
import { QrCode, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/lib/i18n/use-i18n";

export default function QRAdminPage() {
  const { t } = useI18n();
  const [baseUrl, setBaseUrl] = useState("");
  const [tableCount, setTableCount] = useState(10);

  useEffect(() => {
    if (typeof window !== "undefined") {
      // Defer initial state setup to next tick to avoid synchronous setState warning
      const timer = setTimeout(() => {
        setBaseUrl(window.location.origin);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, []);

  const tables = Array.from({ length: tableCount }, (_, i) => `T${i + 1}`);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex items-center justify-between print:hidden">
          <div>
            <h1 className="text-3xl font-bold text-white flex items-center gap-3">
              <QrCode className="w-8 h-8 text-emerald-400" />
              {t("qrAdmin.title")}
            </h1>
            <p className="text-zinc-400 mt-1">{t("qrAdmin.subtitle")}</p>
          </div>
          <Button onClick={handlePrint} className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2">
            <Printer className="w-4 h-4" /> {t("qrAdmin.printAll")}
          </Button>
        </div>

        {/* Settings (hidden when printing) */}
        <Card className="bg-zinc-900 border-zinc-800 print:hidden">
          <CardContent className="p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-zinc-400 block mb-1.5">{t("qrAdmin.baseUrlLabel")}</label>
              <Input
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                className="bg-zinc-950 border-zinc-800 text-white"
              />
              <p className="text-xs text-zinc-500 mt-1">
                {t("qrAdmin.baseUrlHintBefore")} <code>http://192.168.1.5:3000</code> {t("qrAdmin.baseUrlHintAfter")}
              </p>
            </div>
            <div>
              <label className="text-xs text-zinc-400 block mb-1.5">{t("qrAdmin.tableCountLabel")}</label>
              <Input
                type="number"
                min="1"
                max="50"
                value={tableCount}
                onChange={(e) => setTableCount(parseInt(e.target.value) || 1)}
                className="bg-zinc-950 border-zinc-800 text-white"
              />
            </div>
          </CardContent>
        </Card>

        {/* QR Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {tables.map((table) => {
            const url = `${baseUrl}/welcome/${table}`;
            // Using a free QR API — zero dependencies, works instantly
            const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(url)}&bgcolor=18181b&color=ffffff`;
            return (
              <Card key={table} className="bg-zinc-900 border-zinc-800 overflow-hidden">
                <CardContent className="p-4 flex flex-col items-center">
                  <img src={qrUrl} alt={t("qrAdmin.qrAlt").replace("{table}", table)} className="w-full aspect-square rounded-lg" />
                  <p className="text-2xl font-bold text-white mt-3">{table}</p>
                  <p className="text-[10px] text-zinc-500 text-center break-all mt-1">{url}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Print-only styles */}
      <style jsx global>{`
        @media print {
          body { background: white !important; }
          .print\\:hidden { display: none !important; }
          .min-h-screen { background: white !important; min-height: auto !important; }
          .max-w-5xl { max-width: 100% !important; }
          .bg-zinc-900 { background: white !important; border: 1px solid #ddd !important; }
          .text-white, .text-zinc-100 { color: black !important; }
          .text-zinc-400, .text-zinc-500 { color: #666 !important; }
          .grid { gap: 1rem !important; }
        }
      `}</style>
    </div>
  );
}