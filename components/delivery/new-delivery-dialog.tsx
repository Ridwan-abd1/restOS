"use client";

import { useState } from "react";
import { MapPin, Minus, Plus, Truck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import DeliveryMap, { type MapMarker } from "@/components/delivery/delivery-map";
import { storage } from "@/lib/storage";
import { staffApi } from "@/lib/delivery-client";
import { useCurrency } from "@/lib/use-currency";
import type { Delivery } from "@/lib/delivery-types";
import type { LatLng } from "@/lib/geo";

const TAX_RATE = 0.1; // same as the POS
const DEFAULT_FEE_RWF = 2000;

export default function NewDeliveryDialog({
  restaurant,
  onClose,
  onCreated,
}: {
  restaurant: LatLng;
  onClose: () => void;
  onCreated: (d: Delivery) => void;
}) {
  const { money, symbol, toDisplay, fromDisplay } = useCurrency();
  const [menu] = useState(() => storage.getMenuItems().filter((m) => m.status !== "unavailable"));
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [dest, setDest] = useState<LatLng | null>(null);
  const [qty, setQty] = useState<Record<number, number>>({});
  const [prep, setPrep] = useState("15");
  const [fee, setFee] = useState(() => String(Math.round(toDisplay(DEFAULT_FEE_RWF) * 100) / 100));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lines = menu.filter((m) => (qty[m.id] ?? 0) > 0).map((m) => ({ name: m.name, quantity: qty[m.id], price: m.price }));
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
  const feeRwf = Math.max(0, fromDisplay(parseFloat(fee) || 0));
  const total = Math.round(subtotal * (1 + TAX_RATE)) + feeRwf;

  const markers: MapMarker[] = [
    { id: "rest", kind: "restaurant", lat: restaurant.lat, lng: restaurant.lng, label: "Restaurant" },
    ...(dest ? [{ id: "dest", kind: "dest" as const, lat: dest.lat, lng: dest.lng, label: "Delivery point" }] : []),
  ];

  const step = (id: number, d: number) => setQty((q) => ({ ...q, [id]: Math.max(0, (q[id] ?? 0) + d) }));

  const submit = async () => {
    setError(null);
    if (!name.trim() || !phone.trim() || !address.trim()) return setError("Fill in the customer's name, phone and address.");
    if (!dest) return setError("Tap the map to mark where the order must go.");
    if (lines.length === 0) return setError("Add at least one item.");

    setBusy(true);
    try {
      // 1. create the delivery in the cloud (this is what the rider and customer see)
      const { delivery } = await staffApi.post<{ delivery: Delivery }>({
        action: "create_delivery",
        customer_name: name,
        customer_phone: phone,
        address,
        dest_lat: dest.lat,
        dest_lng: dest.lng,
        pickup_lat: restaurant.lat,
        pickup_lng: restaurant.lng,
        items: lines.map((l) => ({ name: l.name, quantity: l.quantity })),
        total,
        delivery_fee: feeRwf,
        prep_minutes: parseInt(prep, 10) || 15,
      });

      // 2. create the matching order on this computer (kitchen display + stock deduction)
      const order = storage.saveOrder({
        items: lines,
        status: "new",
        type: "delivery",
        total,
        payment_method: "cash",
        customer_name: name.trim(),
        customer_phone: phone.trim(),
        delivery_address: address.trim(),
        delivery_status: "preparing",
      });
      storage.deductInventoryForOrder(order);

      // 3. connect the two
      await staffApi.post({ action: "link_order", delivery_id: delivery.id, local_order_id: order.id, order_number: order.order_number });
      onCreated({ ...delivery, local_order_id: order.id, order_number: order.order_number });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create the delivery.");
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm sm:p-8">
      <div className="glass-strong w-full max-w-3xl rounded-2xl p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-semibold text-white">
            <Truck className="size-5 text-brand-soft" /> New delivery order
          </h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="size-4" />
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-muted-foreground">
            Customer name
            <Input className="mt-1.5" value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block text-sm text-muted-foreground">
            Customer phone
            <Input className="mt-1.5" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="078 123 4567" />
          </label>
          <label className="block text-sm text-muted-foreground sm:col-span-2">
            Delivery address (what the rider reads)
            <Input className="mt-1.5" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="e.g. KG 11 Ave, house 24, near the blue gate" />
          </label>
        </div>

        <p className="mb-2 mt-5 flex items-center gap-1.5 text-sm text-muted-foreground">
          <MapPin className="size-4" /> Tap the map where the order must go {dest && <span className="text-brand-soft">(point set)</span>}
        </p>
        <DeliveryMap markers={markers} center={restaurant} zoom={13} onPick={setDest} className="h-64" />

        <p className="mb-2 mt-5 text-sm text-muted-foreground">Items</p>
        <div className="grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
          {menu.map((m) => (
            <div key={m.id} className="glass-flat flex items-center gap-3 rounded-xl p-2.5">
              <span className="text-xl">{m.image}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-white">{m.name}</p>
                <p className="text-xs text-muted-foreground tabular-nums">{money(m.price)}</p>
              </div>
              <Button size="icon-sm" variant="outline" onClick={() => step(m.id, -1)} aria-label={`Remove ${m.name}`}>
                <Minus className="size-3.5" />
              </Button>
              <span className="w-5 text-center text-sm tabular-nums text-white">{qty[m.id] ?? 0}</span>
              <Button size="icon-sm" variant="outline" onClick={() => step(m.id, 1)} aria-label={`Add ${m.name}`}>
                <Plus className="size-3.5" />
              </Button>
            </div>
          ))}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block text-sm text-muted-foreground">
            Kitchen prep time (minutes)
            <Input className="mt-1.5" type="number" min="1" max="90" value={prep} onChange={(e) => setPrep(e.target.value)} />
          </label>
          <label className="block text-sm text-muted-foreground">
            Delivery fee ({symbol})
            <Input className="mt-1.5" type="number" min="0" step="any" value={fee} onChange={(e) => setFee(e.target.value)} />
          </label>
        </div>

        <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-white/10 pt-5">
          <div className="text-sm text-muted-foreground">
            <p>Subtotal {money(subtotal)} + tax {money(Math.round(subtotal * TAX_RATE))} + fee {money(feeRwf)}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-white">{money(total)}</p>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button size="lg" onClick={submit} disabled={busy} className="gap-2">
              <Truck className="size-4" /> {busy ? "Creating..." : "Create delivery"}
            </Button>
          </div>
        </div>
        {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
      </div>
    </div>
  );
}
