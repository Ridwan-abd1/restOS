"use client";

import { useState, useEffect } from "react";
import { Clock, ChefHat, CheckCircle2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { storage, type Order } from "@/lib/storage";
import { useI18n } from "@/lib/i18n/use-i18n";

// Pure — takes currentTime as a param instead of calling Date.now() internally.
function getOrderAge(timestamp: string, currentTime: number): "fresh" | "warning" | "urgent" {
  const minutes = Math.floor((currentTime - new Date(timestamp).getTime()) / 60000);
  if (minutes < 5) return "fresh";
  if (minutes < 10) return "warning";
  return "urgent";
}

function Column({ title, count, color, children }: { title: string; count: number; color: string; children: React.ReactNode }) {
  return (
    <div className="flex-1 flex flex-col bg-zinc-900/50 rounded-xl border border-zinc-800 h-full">
      <div className="p-4 border-b border-zinc-800 flex items-center justify-between shrink-0">
        <h2 className="text-lg font-bold flex items-center gap-2">
          <div className={`w-2 h-2 ${color} rounded-full`} />
          {title}
        </h2>
        <Badge variant="secondary">{count}</Badge>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
        {children}
      </div>
    </div>
  );
}

function EmptyState({ msg }: { msg: string }) {
  return <div className="text-center text-zinc-500 py-12">{msg}</div>;
}

export default function KitchenDisplay() {
  const { t } = useI18n();
  const [orders, setOrders] = useState<Order[]>([]);
  const [now, setNow] = useState<number>(0);

  useEffect(() => {
    const loadData = () => {
      const allOrders = storage.getOrders();
      const activeOrders = allOrders
        .filter((o) => ["new", "cooking", "ready"].includes(o.status))
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      setOrders(activeOrders);
      setNow(Date.now());
    };
    loadData();
    const interval = setInterval(loadData, 1000);
    return () => clearInterval(interval);
  }, []);

  const newOrders = orders.filter((o) => o.status === "new");
  const cookingOrders = orders.filter((o) => o.status === "cooking");
  const readyOrders = orders.filter((o) => o.status === "ready");

  const updateOrderStatus = (orderId: string, newStatus: Order["status"]) => {
    storage.updateOrder(orderId, { status: newStatus });
  };

  const completeOrder = (orderId: string) => {
    storage.deleteOrder(orderId);
  };

  // Pure — no Date.now() call, only arithmetic against `currentTime`.
  const getTimeAgo = (timestamp: string, currentTime: number): string => {
    const minutes = Math.floor((currentTime - new Date(timestamp).getTime()) / 60000);
    if (minutes < 1) return t("kitchen.justNow");
    if (minutes === 1) return t("kitchen.minAgo");
    return `${minutes} ${t("kitchen.minsAgo")}`;
  };

  const typeLabel = (type: string): string => {
    if (type.startsWith("table-")) return t("orders.dineIn");
    if (type === "dine-in") return t("orders.dineIn");
    if (type === "delivery") return t("orders.delivery");
    if (type === "takeaway") return t("orders.takeaway");
    return type;
  };

  const renderOrderCard = (order: Order) => {
    const age = getOrderAge(order.created_at, now);
    const borderColor = {
      fresh: "border-zinc-800",
      warning: "border-amber-500",
      urgent: "border-red-500",
    }[age];
    const badgeColor = {
      fresh: "bg-emerald-500/10 text-emerald-400 border-emerald-500/50",
      warning: "bg-amber-500/10 text-amber-400 border-amber-500/50",
      urgent: "bg-red-500/10 text-red-400 border-red-500/50",
    }[age];

    return (
      <Card key={order.id} className={`bg-zinc-900 border-2 ${borderColor} hover:scale-[1.02] transition-transform`}>
        <CardContent className="p-4">
          <div className="flex items-start justify-between mb-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-2xl font-bold text-white">#{order.order_number}</span>
                <Badge variant="outline" className={badgeColor}>
                  {typeLabel(order.type)}
                </Badge>
              </div>
              <p className="text-xs text-zinc-500 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {getTimeAgo(order.created_at, now)}
              </p>
            </div>
          </div>
          <div className="space-y-2 mb-4">
            {order.items.map((item, idx) => (
            <div key={idx} className="text-sm">
            <div className="text-zinc-300 flex items-center gap-2">
            <div className="w-1 h-1 bg-emerald-400 rounded-full" />
            {item.quantity}x {item.name}
            </div>
            {item.notes && (
            <p className="text-xs text-amber-400 italic ml-3 mt-0.5 flex items-start gap-1">
            <span>📝</span>
            <span>{item.notes}</span>
            </p>
            )}
            </div>
            ))}
            </div>
          <div className="text-sm text-zinc-400 mb-4">
            {t("common.total")}: <span className="font-bold text-emerald-400">${order.total.toFixed(2)}</span>
          </div>
          <div className="space-y-2">
            {order.status === "new" && (
              <Button
                onClick={() => updateOrderStatus(order.id, "cooking")}
                className="w-full bg-amber-600 hover:bg-amber-700 text-white"
              >
                <ChefHat className="w-4 h-4 mr-2" />
                {t("kitchen.startCooking")}
              </Button>
            )}
            {order.status === "cooking" && (
              <Button
                onClick={() => updateOrderStatus(order.id, "ready")}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <CheckCircle2 className="w-4 h-4 mr-2" />
                {t("kitchen.markReady")}
              </Button>
            )}
            {order.status === "ready" && (
              <Button
                onClick={() => completeOrder(order.id)}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white"
              >
                {t("kitchen.completeOrder")}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="h-screen bg-zinc-950 text-zinc-100 flex flex-col overflow-hidden">
      <div className="bg-zinc-900 border-b border-zinc-800 px-6 py-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <ChefHat className="w-6 h-6 text-amber-400" />
          <h1 className="text-xl font-bold">{t("kitchen.title")}</h1>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
            <span className="text-zinc-400">{t("kitchen.live")}</span>
          </div>
          <div className="text-zinc-400">{orders.length} {t("kitchen.activeOrders")}</div>
        </div>
      </div>

      <div className="flex-1 flex gap-4 p-6 overflow-hidden">
        <Column title={t("kitchen.newOrders")} count={newOrders.length} color="bg-blue-400">
          {newOrders.map(renderOrderCard)}
          {newOrders.length === 0 && <EmptyState msg={t("kitchen.noNewOrders")} />}
        </Column>
        <Column title={t("kitchen.cooking")} count={cookingOrders.length} color="bg-amber-400">
          {cookingOrders.map(renderOrderCard)}
          {cookingOrders.length === 0 && <EmptyState msg={t("kitchen.noCooking")} />}
        </Column>
        <Column title={t("kitchen.ready")} count={readyOrders.length} color="bg-emerald-400">
          {readyOrders.map(renderOrderCard)}
          {readyOrders.length === 0 && <EmptyState msg={t("kitchen.noReady")} />}
        </Column>
      </div>
    </div>
  );
}