"use client";
import { useState, useMemo } from "react";
import { MessageCircle, Package, Search, Truck } from "lucide-react";
import { PageHeader, PageShell } from "@/components/page-header";
import { storage, type Order } from "@/lib/storage";
import { formatRwf } from "@/lib/currency";
import { useI18n } from "@/lib/i18n/use-i18n";

export default function OrdersPage() {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const orders = useMemo(
    () => [...storage.getOrders()].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    []
  );

  const filtered = orders.filter((o) => {
    if (search) {
      const haystack = `${o.order_number} ${o.customer_name} ${o.customer_phone}`.toLowerCase();
      if (!haystack.includes(search.toLowerCase())) return false;
    }
    if (typeFilter !== "all" && o.type !== typeFilter) return false;
    if (statusFilter !== "all" && o.status !== statusFilter) return false;
    return true;
  });

  const whatsappMsg = (o: Order) => {
    const items = o.items.map((i) => `${i.quantity}x ${i.name}`).join(", ");
    const msg = `Hi ${o.customer_name || "there"}! Your order #${o.order_number} (${items}) is ${o.status}. Total: ${formatRwf(o.total)}. Track: ${window.location.origin}/track/${o.order_number}`;
    return encodeURIComponent(msg);
  };

  return (
    <>
      <PageHeader icon={Package} title={t("orders.title")} description={`${filtered.length} of ${orders.length} orders`} />
      <PageShell className="space-y-4">
        <div className="glass-strong flex flex-wrap gap-3 rounded-xl p-4">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("orders.searchPlaceholder")}
              className="glass-input h-10 w-full rounded-lg pl-9 pr-3 text-sm"
            />
          </div>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="glass-input h-10 rounded-lg px-3 text-sm">
            <option value="all">{t("orders.allTypes")}</option>
            <option value="delivery">{t("orders.delivery")}</option>
            <option value="dine-in">{t("orders.dineIn")}</option>
            <option value="takeaway">{t("orders.takeaway")}</option>
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="glass-input h-10 rounded-lg px-3 text-sm">
            <option value="all">{t("orders.allStatuses")}</option>
            <option value="new">{t("orders.new")}</option>
            <option value="cooking">{t("orders.cooking")}</option>
            <option value="ready">{t("orders.ready")}</option>
            <option value="out_for_delivery">{t("orders.outForDelivery")}</option>
            <option value="delivered">{t("orders.delivered")}</option>
          </select>
        </div>

        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="glass-strong rounded-xl p-12 text-center">
              <p className="text-zinc-400">{t("orders.noResults")}</p>
            </div>
          ) : (
            filtered.map((o) => (
              <div key={o.id} className="glass-strong flex flex-wrap items-center justify-between gap-4 rounded-xl p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-white">
                    #{o.order_number} {o.customer_name}
                    <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-xs">{o.status}</span>
                  </p>
                  <p className="text-xs text-zinc-400">
                    {o.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")} · {o.type}
                  </p>
                </div>
                <div className="flex gap-2">
                  {o.customer_phone && (
                    <a
                      href={`https://wa.me/${o.customer_phone.replace(/\D/g, "")}?text=${whatsappMsg(o)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs text-white hover:bg-emerald-500"
                    >
                      <MessageCircle className="size-3" /> {t("orders.whatsapp")}
                    </a>
                  )}
                  <a
                    href={`/track/${o.order_number}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/10"
                  >
                    <Truck className="size-3" /> {t("orders.track")}
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      </PageShell>
    </>
  );
}