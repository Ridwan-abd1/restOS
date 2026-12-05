"use client";

import { Activity, BatteryMedium, Database, Gauge, Target, Trash2 } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { Analytics } from "@/lib/delivery-analytics";
import { cn } from "@/lib/utils";

const dash = (v: number | null, unit = "") => (v === null ? "-" : `${v}${unit}`);

function Kpi({ icon: Icon, label, value, hint, tone }: { icon: typeof Gauge; label: string; value: string; hint?: string; tone?: "good" | "warn" }) {
  return (
    <div className="glass-flat rounded-xl p-4">
      <p className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="size-3.5" /> {label}
      </p>
      <p className={cn("text-2xl font-bold tabular-nums text-white", tone === "good" && "text-brand-soft", tone === "warn" && "text-amber-400")}>{value}</p>
      {hint && <p className="mt-1 text-[11px] leading-snug text-zinc-500">{hint}</p>}
    </div>
  );
}

export default function AnalyticsPanel({
  data,
  error,
  busy,
  onSeed,
  onReset,
}: {
  data: Analytics | null;
  error: string | null;
  busy: boolean;
  onSeed: () => void;
  onReset: () => void;
}) {
  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (!data) return <div className="glass-flat h-64 animate-pulse rounded-2xl" />;

  const { totals, accuracy, riders, intervalMix } = data;
  const empty = totals.delivered === 0;
  const learning = accuracy.trend.first !== null && accuracy.trend.last !== null;

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                <Target className="size-5 text-brand-soft" /> Delivery intelligence
              </h2>
              <p className="mt-1 max-w-xl text-sm text-muted-foreground">
                Every finished delivery teaches the system the real speed of each rider at each time of day. This page shows how close its promises are to reality.
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" disabled={busy} onClick={onSeed} className="gap-2">
                <Database className="size-4" /> {empty ? "Load demo history" : "Reload demo history"}
              </Button>
              {!empty && (
                <Button variant="ghost" disabled={busy} onClick={onReset} className="gap-2">
                  <Trash2 className="size-4" /> Remove demo
                </Button>
              )}
            </div>
          </div>
          <p className="mt-3 text-xs text-zinc-500">
            Demo history is simulated: 70 trips by 5 riders over 14 days. The ETAs inside it are produced by the real estimator, but the trips themselves are not real. Real numbers appear after real deliveries.
          </p>
        </CardContent>
      </Card>

      {empty ? (
        <p className="text-sm text-muted-foreground">No finished deliveries yet. Load the demo history, or complete a delivery.</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi icon={Gauge} label="Deliveries finished" value={String(totals.delivered)} hint={`Average ride ${dash(totals.avgRideMin, " min")}, door to door ${dash(totals.avgTotalMin, " min")}`} />
            <Kpi icon={Target} label="On time" value={dash(totals.onTimePct, "%")} tone="good" hint="Arrived no more than 5 min after the promised time" />
            <Kpi icon={Target} label="Promise accuracy" value={dash(accuracy.promisedMaeMin, " min")} hint={`Average miss. Within 5 min: ${dash(accuracy.within5Pct, "%")}. Bias ${dash(accuracy.biasMin, " min")} (+ = usually early)`} />
            <Kpi icon={Activity} label="Learning" value={learning ? `${accuracy.trend.first} → ${accuracy.trend.last} min` : "-"} tone={learning && (accuracy.trend.last as number) < (accuracy.trend.first as number) ? "good" : undefined} hint="Average miss, earliest third of trips vs latest third" />
            <Kpi icon={BatteryMedium} label="Battery use" value={dash(totals.avgDrainPerHour, " %/h")} hint="Average phone battery drained per hour on the road" />
            <Kpi icon={BatteryMedium} label="Low-battery trips" value={String(totals.lowBatteryTrips)} tone={totals.lowBatteryTrips > 0 ? "warn" : undefined} hint="Trips where the phone fell under 20%" />
            <Kpi icon={Database} label="Data per trip" value={dash(totals.avgDataKb, " KB")} hint="GPS reports sent by the rider's phone (payload only)" />
          </div>

          <Card>
            <CardContent className="p-6">
              <h3 className="mb-1 font-semibold text-white">Accuracy by how close the rider was</h3>
              <p className="mb-4 text-sm text-muted-foreground">Average minutes the ETA was off, measured against the real arrival. It should shrink as the rider nears the door.</p>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={accuracy.byTimeToArrival} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: "#a1a1aa", fontSize: 12 }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fill: "#a1a1aa", fontSize: 12 }} tickLine={false} axisLine={false} unit=" min" />
                    <Tooltip
                      cursor={{ fill: "rgba(255,255,255,0.05)" }}
                      contentStyle={{ background: "#18181b", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 12, color: "#fafafa" }}
                      formatter={(v) => [`${v} min`, "Average miss"]}
                    />
                    <Bar dataKey="maeMin" fill="var(--chart-1)" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardContent className="p-6">
                <h3 className="mb-1 font-semibold text-white">How often riders report</h3>
                <p className="mb-4 text-sm text-muted-foreground">The phone slows down when the battery is low, the connection is weak or the rider is standing still.</p>
                {intervalMix.every((m) => m.count === 0) ? (
                  <p className="text-sm text-zinc-500">Appears after a trip with live location (or the rider simulation).</p>
                ) : (
                  <div className="space-y-3">
                    {intervalMix.map((m) => (
                      <div key={m.interval}>
                        <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                          <span>every {m.interval}s</span>
                          <span className="tabular-nums">{m.pct}%</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-white/10">
                          <div className="h-full rounded-full bg-brand" style={{ width: `${m.pct}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="overflow-x-auto p-6">
                <h3 className="mb-4 font-semibold text-white">Riders compared</h3>
                <table className="w-full min-w-[420px] text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground">
                      <th className="pb-2 font-medium">Rider</th>
                      <th className="pb-2 text-right font-medium">Trips</th>
                      <th className="pb-2 text-right font-medium">km/h</th>
                      <th className="pb-2 text-right font-medium">ETA miss</th>
                      <th className="pb-2 text-right font-medium">Battery %/h</th>
                      <th className="pb-2 text-right font-medium">Low</th>
                    </tr>
                  </thead>
                  <tbody className="tabular-nums text-zinc-200">
                    {riders.map((r) => (
                      <tr key={r.id} className="border-t border-white/10">
                        <td className="py-2 text-white">{r.name}</td>
                        <td className="py-2 text-right">{r.deliveries}</td>
                        <td className="py-2 text-right">{dash(r.avgSpeedKmh)}</td>
                        <td className="py-2 text-right">{dash(r.etaMaeMin, " min")}</td>
                        <td className={cn("py-2 text-right", (r.drainPerHour ?? 0) > 12 && "text-amber-400")}>{dash(r.drainPerHour)}</td>
                        <td className={cn("py-2 text-right", r.lowBatteryTrips > 0 && "text-amber-400")}>{r.lowBatteryTrips}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
