"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { trackApi } from "@/lib/delivery-client";

/* Customers who lost their tracking link can find their delivery here. */
export default function FindDeliveryPage() {
  const router = useRouter();
  const [order, setOrder] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const { token } = await trackApi.find(Number(order.replace(/\D/g, "")), phone);
      router.push(`/track/${token}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md px-4 pb-20 pt-10">
      <div className="mb-6 text-center">
        <div className="glass-brand mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl">
          <Truck className="size-7" />
        </div>
        <h1 className="text-2xl font-bold text-white">Track your delivery</h1>
        <p className="mt-1 text-sm text-muted-foreground">Enter your order number and the phone number you ordered with.</p>
      </div>
      <Card>
        <CardContent className="space-y-4 p-6">
          <label className="block text-sm text-muted-foreground">
            Order number
            <Input className="mt-1.5 h-12 text-lg" inputMode="numeric" value={order} onChange={(e) => setOrder(e.target.value)} placeholder="e.g. 1403" />
          </label>
          <label className="block text-sm text-muted-foreground">
            Phone number
            <Input className="mt-1.5 h-12 text-lg" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="078 123 4567" />
          </label>
          {error && <p className="text-sm text-red-400">{error}</p>}
          <Button className="h-12 w-full gap-2 text-base" disabled={busy || !order.trim() || phone.trim().length < 9} onClick={submit}>
            <Search className="size-4" /> {busy ? "Searching..." : "Find my delivery"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
