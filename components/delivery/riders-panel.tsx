"use client";

import { useState } from "react";
import { Bike, Check, Copy, KeyRound, Phone, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { staffApi } from "@/lib/delivery-client";
import { VEHICLES, type Rider } from "@/lib/delivery-types";
import { cn } from "@/lib/utils";

const selectCls =
  "glass-input h-10 w-full rounded-lg px-3 text-sm [&>option]:bg-popover [&>option]:text-foreground";

export default function RidersPanel({ riders, onChanged }: { riders: Rider[]; onChanged: () => void }) {
  const [form, setForm] = useState({ name: "", phone: "", plate: "", vehicle: "motorbike" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reveal, setReveal] = useState<{ name: string; phone: string; pin: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  const register = () =>
    run(async () => {
      const r = await staffApi.post<{ rider: Rider; pin: string }>({ action: "create_rider", ...form });
      setReveal({ name: r.rider.name, phone: r.rider.phone, pin: r.pin });
      setForm({ name: "", phone: "", plate: "", vehicle: "motorbike" });
    });

  const resetPin = (r: Rider) =>
    run(async () => {
      const res = await staffApi.post<{ pin: string }>({ action: "reset_pin", id: r.id });
      setReveal({ name: r.name, phone: r.phone, pin: res.pin });
    });

  const toggle = (r: Rider) => run(async () => void (await staffApi.post({ action: "update_rider", id: r.id, active: !r.active })));

  const copy = async () => {
    if (!reveal) return;
    const text = `RestoOS rider login\nPage: ${location.origin}/driver\nPhone: ${reveal.phone}\nPIN: ${reveal.pin}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the details are on screen */
    }
  };

  const canSubmit = form.name.trim() && form.phone.trim() && form.plate.trim();

  return (
    <div className="space-y-6">
      {reveal && (
        <Card className="glass-brand">
          <CardContent className="p-6">
            <p className="text-sm text-muted-foreground">Login details for {reveal.name}. The PIN is shown only now, so share it before closing.</p>
            <div className="mt-3 flex flex-wrap items-center gap-6">
              <div>
                <p className="text-xs text-muted-foreground">Phone</p>
                <p className="text-lg font-semibold text-white">{reveal.phone}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">PIN</p>
                <p className="text-4xl font-bold tracking-[0.3em] text-brand-soft tabular-nums">{reveal.pin}</p>
              </div>
              <div className="ml-auto flex gap-2">
                <Button variant="outline" onClick={copy} className="gap-2">
                  {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copied" : "Copy details"}
                </Button>
                <Button variant="ghost" onClick={() => setReveal(null)}>
                  Close
                </Button>
              </div>
            </div>
            <p className="mt-3 text-xs text-zinc-500">The rider opens /driver on their phone and signs in with this phone number and PIN.</p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-6">
          <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold text-white">
            <UserPlus className="size-5 text-brand-soft" /> Register a rider
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm text-muted-foreground">
              Full name
              <Input className="mt-1.5" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Eric Niyonzima" />
            </label>
            <label className="block text-sm text-muted-foreground">
              Phone number
              <Input className="mt-1.5" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="078 123 4567" />
            </label>
            <label className="block text-sm text-muted-foreground">
              Plate number
              <Input className="mt-1.5 uppercase" value={form.plate} onChange={(e) => setForm({ ...form, plate: e.target.value })} placeholder="RE 482C" />
            </label>
            <label className="block text-sm text-muted-foreground">
              Vehicle
              <select className={cn(selectCls, "mt-1.5")} value={form.vehicle} onChange={(e) => setForm({ ...form, vehicle: e.target.value })}>
                {VEHICLES.map((v) => (
                  <option key={v} value={v}>
                    {v[0].toUpperCase() + v.slice(1)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {error && <p className="mt-4 text-sm text-red-400">{error}</p>}
          <Button size="lg" className="mt-5 gap-2" disabled={busy || !canSubmit} onClick={register}>
            <UserPlus className="size-4" /> Register rider
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-6">
          <h2 className="mb-5 flex items-center gap-2 text-lg font-semibold text-white">
            <Bike className="size-5 text-brand-soft" /> Riders ({riders.length})
          </h2>
          {riders.length === 0 ? (
            <p className="text-sm text-muted-foreground">No riders yet. Register your first one above.</p>
          ) : (
            <div className="space-y-2">
              {riders.map((r) => (
                <div key={r.id} className={cn("glass-flat flex flex-wrap items-center gap-3 rounded-xl p-3", !r.active && "opacity-50")}>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-white">
                      {r.name} {r.is_demo && <span className="ml-1 rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase text-zinc-400">demo</span>}
                    </p>
                    <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                      <span>{r.vehicle}</span>
                      <span className="font-mono text-zinc-300">{r.plate}</span>
                      <span className="inline-flex items-center gap-1"><Phone className="size-3" />{r.phone}</span>
                    </p>
                  </div>
                  <Button variant="outline" size="sm" disabled={busy} onClick={() => resetPin(r)} className="gap-1.5">
                    <KeyRound className="size-3.5" /> New PIN
                  </Button>
                  <Button variant={r.active ? "outline" : "default"} size="sm" disabled={busy} onClick={() => toggle(r)}>
                    {r.active ? "Switch off" : "Switch on"}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
