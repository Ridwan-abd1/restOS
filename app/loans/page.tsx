"use client";

import { useState, useEffect, useMemo } from "react";
import { Search, HandCoins, CheckCircle2, RotateCcw, Phone, Clock, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { getLoans, markLoanPaid, markLoanUnpaid, type Loan } from "@/lib/loans";
import { formatMoney, formatDateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n/use-i18n";

type SortKey = "newest" | "oldest" | "amount-high" | "amount-low";
type FilterKey = "all" | "unpaid" | "paid";

export default function LoansPage() {
  const { t } = useI18n();

  const filterLabel = (f: FilterKey) =>
    f === "all" ? t("common.all") : f === "unpaid" ? t("common.unpaid") : t("common.paid");

  const sortLabel = (k: SortKey) =>
    k === "newest" ? t("loans.sortNewest")
    : k === "oldest" ? t("loans.sortOldest")
    : k === "amount-high" ? t("loans.sortAmountHigh")
    : t("loans.sortAmountLow");

  const [loans, setLoans] = useState<Loan[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("newest");
  const [filterKey, setFilterKey] = useState<FilterKey>("all");

  const loadLoans = () => {
    setLoans(getLoans());
    setIsLoaded(true);
  };

  useEffect(() => {
    const timer = setTimeout(loadLoans, 0);
    return () => clearTimeout(timer);
  }, []);

  const handleTogglePaid = (id: string, currentlyPaid: boolean) => {
    if (currentlyPaid) markLoanUnpaid(id);
    else markLoanPaid(id);
    loadLoans();
  };

  const filtered = useMemo(() => {
    let result = [...loans];

    if (filterKey === "unpaid") result = result.filter((l) => !l.is_paid);
    if (filterKey === "paid") result = result.filter((l) => l.is_paid);

    const q = searchQuery.trim().toLowerCase();
    if (q) {
      result = result.filter(
        (l) =>
          l.customer_name.toLowerCase().includes(q) ||
          l.customer_phone.toLowerCase().includes(q)
      );
    }

    switch (sortKey) {
      case "newest":
        result.sort((a, b) => new Date(b.loan_date).getTime() - new Date(a.loan_date).getTime());
        break;
      case "oldest":
        result.sort((a, b) => new Date(a.loan_date).getTime() - new Date(b.loan_date).getTime());
        break;
      case "amount-high":
        result.sort((a, b) => b.total - a.total);
        break;
      case "amount-low":
        result.sort((a, b) => a.total - b.total);
        break;
    }
    return result;
  }, [loans, searchQuery, sortKey, filterKey]);

  const totalOutstanding = loans.filter((l) => !l.is_paid).reduce((s, l) => s + l.total, 0);
  const totalCollected = loans.filter((l) => l.is_paid).reduce((s, l) => s + l.total, 0);
  const unpaidCount = loans.filter((l) => !l.is_paid).length;

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center">
        <p className="text-zinc-500">{t("loans.loading")}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-lg bg-amber-500/10">
            <HandCoins className="w-7 h-7 text-amber-400" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-white">{t("loans.title")}</h1>
            <p className="text-zinc-400 mt-1">{t("loans.subtitle")}</p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="bg-zinc-900 border-zinc-800 border-red-500/30">
            <CardContent className="p-5">
              <p className="text-sm text-zinc-400">{t("loans.outstanding")}</p>
              <p className="text-2xl font-bold text-red-400 mt-1">{formatMoney(totalOutstanding)}</p>
              <p className="text-xs text-zinc-500 mt-1">
                {t(unpaidCount === 1 ? "loans.unpaidCountOne" : "loans.unpaidCountMany").replace("{count}", String(unpaidCount))}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-zinc-900 border-zinc-800 border-emerald-500/30">
            <CardContent className="p-5">
              <p className="text-sm text-zinc-400">{t("loans.collected")}</p>
              <p className="text-2xl font-bold text-emerald-400 mt-1">{formatMoney(totalCollected)}</p>
            </CardContent>
          </Card>
          <Card className="bg-zinc-900 border-zinc-800">
            <CardContent className="p-5">
              <p className="text-sm text-zinc-400">{t("loans.totalRecorded")}</p>
              <p className="text-2xl font-bold text-white mt-1">{loans.length}</p>
            </CardContent>
          </Card>
        </div>

        {/* Controls: search + filter + sort */}
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
            <Input
              placeholder={t("loans.searchPlaceholder")}
              className="pl-10 h-11 bg-zinc-900 border-zinc-800 text-white"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex gap-2">
            {(["all", "unpaid", "paid"] as FilterKey[]).map((f) => (
              <Button
                key={f}
                variant="outline"
                onClick={() => setFilterKey(f)}
                className={`h-11 capitalize ${
                  filterKey === f ? "bg-emerald-600 border-emerald-600 text-white" : "bg-zinc-900 border-zinc-800 text-zinc-300"
                }`}
              >
                {filterLabel(f)}
              </Button>
            ))}
          </div>
          <select
            value={sortKey}
            onChange={(e) => setSortKey(e.target.value as SortKey)}
            className="h-11 bg-zinc-900 border border-zinc-800 rounded-md px-3 text-sm text-white outline-none"
          >
            <option value="newest">{sortLabel("newest")}</option>
            <option value="oldest">{sortLabel("oldest")}</option>
            <option value="amount-high">{sortLabel("amount-high")}</option>
            <option value="amount-low">{sortLabel("amount-low")}</option>
          </select>
        </div>

        {/* Loans list */}
        {filtered.length === 0 ? (
          <div className="text-center py-16 text-zinc-500">
            <HandCoins className="w-12 h-12 mx-auto mb-3 opacity-40" />
            <p>{loans.length === 0 ? t("loans.empty") : t("loans.noMatches")}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((loan) => (
              <Card
                key={loan.id}
                className={`bg-zinc-900 border-2 transition-colors ${
                  loan.is_paid ? "border-emerald-500/40" : "border-red-500/40"
                }`}
              >
                <CardContent className="p-5">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    {/* Left: customer + meta */}
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-lg font-bold text-white">{loan.customer_name}</h3>
                        <Badge
                          variant="outline"
                          className={
                            loan.is_paid
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/50"
                              : "bg-red-500/10 text-red-400 border-red-500/50"
                          }
                        >
                          {t(loan.is_paid ? "common.paid" : "common.unpaid")}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4 mt-1 text-xs text-zinc-500 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {formatDateTime(loan.loan_date)}
                        </span>
                        <span className="flex items-center gap-1">
                          <ShoppingBag className="w-3 h-3" /> {t("loans.orderLabel").replace("{order}", String(loan.order_number))}
                        </span>
                        {loan.customer_phone && (
                          <span className="flex items-center gap-1">
                            <Phone className="w-3 h-3" /> {loan.customer_phone}
                          </span>
                        )}
                      </div>
                      {/* Items summary */}
                      <div className="mt-2 flex flex-wrap gap-2">
                        {loan.items.map((item, idx) => (
                          <span key={idx} className="text-xs bg-zinc-800 text-zinc-300 rounded-md px-2 py-1">
                            {item.quantity}x {item.name}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Right: total + action */}
                    <div className="flex items-center gap-4 md:flex-col md:items-end">
                      <p className={`text-2xl font-bold ${loan.is_paid ? "text-emerald-400" : "text-red-400"}`}>
                        {formatMoney(loan.total)}
                      </p>
                      {loan.is_paid ? (
                        <Button
                          variant="outline"
                          onClick={() => handleTogglePaid(loan.id, true)}
                          className="border-zinc-700 text-zinc-400 hover:bg-zinc-800 gap-2"
                        >
                          <RotateCcw className="w-4 h-4" /> {t("loans.markUnpaid")}
                        </Button>
                      ) : (
                        <Button
                          onClick={() => handleTogglePaid(loan.id, false)}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white gap-2"
                        >
                          <CheckCircle2 className="w-4 h-4" /> {t("loans.markPaid")}
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}