"use client";

import { useState } from "react";
import { Calendar, DollarSign, ArrowLeft, Package } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { storage, type Purchase } from "@/lib/storage";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/use-i18n";

export default function PurchaseHistory() {
  const { t } = useI18n();

  const unitLabel = (u: string) => {
    const k = `ingredients.unit.${u}`;
    const v = t(k);
    return v === k ? u : v;
  };

  const [purchases] = useState<Purchase[]>(() => {
    if (typeof window !== "undefined") {
      return storage.getPurchases().sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }
    return [];
  });

  const totalSpending = purchases.reduce((sum, p) => sum + p.total_cost, 0);
  const paidAmount = purchases
    .filter((p) => p.payment_status === "paid")
    .reduce((sum, p) => sum + p.total_cost, 0);
  const pendingAmount = purchases
    .filter((p) => p.payment_status === "pending")
    .reduce((sum, p) => sum + p.total_cost, 0);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center gap-4 mb-6">
          <Link href="/purchases">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <h1 className="text-3xl font-bold">{t("purchases.historyTitle")}</h1>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Card className="bg-zinc-900 border-zinc-800">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <DollarSign className="w-8 h-8 text-emerald-400" />
                <div>
                  <p className="text-sm text-zinc-400">{t("purchases.totalSpending")}</p>
                  <p className="text-2xl font-bold text-emerald-400">
                    ${totalSpending.toFixed(2)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900 border-zinc-800">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <Package className="w-8 h-8 text-blue-400" />
                <div>
                  <p className="text-sm text-zinc-400">{t("common.paid")}</p>
                  <p className="text-2xl font-bold text-blue-400">
                    ${paidAmount.toFixed(2)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-zinc-900 border-zinc-800">
            <CardContent className="p-6">
              <div className="flex items-center gap-3">
                <Calendar className="w-8 h-8 text-amber-400" />
                <div>
                  <p className="text-sm text-zinc-400">{t("common.pending")}</p>
                  <p className="text-2xl font-bold text-amber-400">
                    ${pendingAmount.toFixed(2)}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Purchase List */}
        <div className="space-y-4">
          {purchases.map((purchase) => (
            <Card key={purchase.id} className="bg-zinc-900 border-zinc-800">
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-xl font-bold mb-1">{purchase.supplier_name}</h3>
                    <div className="flex items-center gap-2 text-sm text-zinc-400">
                      <Calendar className="w-4 h-4" />
                      {new Date(purchase.purchase_date).toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })}
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-emerald-400">
                      ${purchase.total_cost.toFixed(2)}
                    </p>
                    <Badge
                      variant="outline"
                      className={
                        purchase.payment_status === "paid"
                          ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/50 mt-2"
                          : "bg-amber-500/10 text-amber-400 border-amber-500/50 mt-2"
                      }
                    >
                      {t(purchase.payment_status === "paid" ? "common.paid" : "common.pending")}
                    </Badge>
                  </div>
                </div>

                <div className="border-t border-zinc-800 pt-4 space-y-2">
                  {purchase.items.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between text-sm">
                      <span className="text-zinc-300">
                        {item.quantity} {unitLabel(item.unit)} {item.ingredient_name}
                      </span>
                      <span className="text-zinc-400">
                        ${item.cost_per_unit.toFixed(2)}/{unitLabel(item.unit)} ={" "}
                        <span className="font-bold text-zinc-200">
                          ${item.total_cost.toFixed(2)}
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))}

          {purchases.length === 0 && (
            <div className="text-center text-zinc-500 py-12">
              <Package className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>{t("purchases.noPurchases")}</p>
              <Link href="/purchases">
                <Button variant="outline" className="mt-4">
                  {t("purchases.recordFirst")}
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}