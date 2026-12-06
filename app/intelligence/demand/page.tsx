"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, Clock, Target, TrendingUp } from "lucide-react";
import { PageHeader, PageShell } from "@/components/page-header";
import { Heatmap, Kpi, Panel, Segmented } from "@/components/intel/ui";
import { dishCosts, fixedMonthly, loadIntelData } from "@/lib/intel/data";
import { DAYPARTS, bestAndWorst, buildDemand, daypartInsights, dishList, dishProfile, heat, prepPlan, trend, weekdaySummary, type Metric } from "@/lib/intel/demand";
import { DAY_MS, WEEKDAYS, WEEKDAYS_LONG, hourLabel, localWeekday } from "@/lib/intel/time";
import { useCurrency } from "@/lib/use-currency";
import { useMounted } from "@/lib/use-mounted";
import { cn } from "@/lib/utils";

const tooltipStyle = { background: "#18181b", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 12, color: "#fafafa" };
const tick = { fill: "#a1a1aa", fontSize: 12 };

export default function DemandPage() {
  const mounted = useMounted();
  if (!mounted) {
    return (
      <>
        <PageHeader icon={Clock} title="Demand & Time Intelligence" description="When you sell, what sells, and when you make or lose money." />
        <PageShell>
          <div className="glass-flat h-64 animate-pulse rounded-2xl" />
        </PageShell>
      </>
    );
  }
  return <DemandBody />;
}

function DemandBody() {
  const { money, compact, toDisplay, symbol } = useCurrency();
  const [data] = useState(() => loadIntelData());
  const [metric, setMetric] = useState<Metric>("profit");
  const [dish, setDish] = useState("");
  const [prepDay, setPrepDay] = useState(() => localWeekday(Date.now() + DAY_MS));

  const { settings, now } = data;
  const model = buildDemand(data.orders, dishCosts(data.menu), now);
  const opts = { monthlyFixed: fixedMonthly(data.fixed), openHour: settings.open_hour, closeHour: settings.close_hour };
  const dishOptions = dishList(model);
  const grid = heat(model, metric, opts, dish || null);
  const ranked = dish || metric === "profit" ? grid : heat(model, "profit", opts);
  const { best, worst } = bestAndWorst(ranked.cells, settings.open_hour, settings.close_hour, 5);
  const weekdays = weekdaySummary(model);
  const t = trend(model);
  const dayparts = daypartInsights(model);
  const plan = prepPlan(model, data.menu, data.ingredients, prepDay);
  const busiest = [...weekdays].sort((a, b) => b.avgRevenue - a.avgRevenue)[0];
  const quietest = [...weekdays].sort((a, b) => a.avgRevenue - b.avgRevenue)[0];
  const slot = (s: { weekday: number; hour: number }) => `${WEEKDAYS[s.weekday]} ${hourLabel(s.hour)}`;
  const format = (v: number) => (metric === "orders" ? `${v.toFixed(1)} ${dish ? "sold" : "orders"}` : money(v));
  const rankFormat = dish ? format : money;
  const dishUnits = dishOptions.find((d) => d.name === dish)?.units ?? 0;
  const profile = dish ? dishProfile(model, dish) : null;
  const weekdayData = weekdays.map((w) => ({ day: w.name.slice(0, 3), value: Math.round(toDisplay(w.avgRevenue)) }));
  const dailyData = model.daily.map((d) => ({ date: d.date.slice(5), value: Math.round(toDisplay(d.revenue)) }));

  return (
    <>
      <PageHeader icon={Clock} title="Demand & Time Intelligence" description="When you sell, what sells, and when you make or lose money. Based on the last 28 days." />
      <PageShell className="space-y-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Kpi icon={Activity} label="Orders per day" value={t.ordersPerDay.toFixed(1)} hint={`Average order ${money(t.aov)} before tax`} />
          <Kpi
            icon={TrendingUp}
            label="Sales vs the week before"
            value={t.growthPct === null ? "-" : `${t.growthPct > 0 ? "+" : ""}${t.growthPct.toFixed(1)}%`}
            tone={t.growthPct === null ? undefined : t.growthPct >= 0 ? "good" : "warn"}
            hint="Last 7 complete days against the 7 before"
          />
          <Kpi icon={Target} label="Strongest day" value={busiest.name} hint={`${money(busiest.avgRevenue)} a day on average`} tone="good" />
          <Kpi icon={Clock} label="Weakest day" value={quietest.name} hint={`${money(quietest.avgRevenue)} a day on average`} tone="warn" />
        </div>

        <Panel
          title={dish ? `When ${dish} sells` : "When the money is made"}
          icon={Clock}
          description={
            dish
              ? "Average per weekday and hour over the last four weeks. Contribution is this dish's sales minus its ingredients, before rent and wages."
              : "Each square is one weekday and hour, averaged over the last four weeks. Profit is sales minus ingredients minus that hour's share of rent, wages and other fixed costs."
          }
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <select
                className="glass-input h-9 rounded-lg px-2 text-sm [&>option]:bg-popover [&>option]:text-foreground"
                value={dish}
                onChange={(e) => setDish(e.target.value)}
                aria-label="Dish"
              >
                <option value="">All dishes</option>
                {dishOptions.map((d) => (
                  <option key={d.name} value={d.name}>
                    {d.name} ({d.units})
                  </option>
                ))}
              </select>
              <Segmented
                label="Heatmap measure"
                value={metric}
                onChange={setMetric}
                options={[
                  { id: "profit", label: dish ? "Contribution" : "Profit" },
                  { id: "revenue", label: "Sales" },
                  { id: "orders", label: dish ? "Units" : "Orders" },
                ]}
              />
            </div>
          }
        >
          {dish && (
            <p className="mb-4 text-sm text-zinc-300">
              <span className="font-semibold text-white">{dishUnits} sold</span> in the last 28 days.
              {best[0] && best[0].value > 0 && (
                <>
                  {" "}Strongest slot: <span className="font-semibold text-white">{slot(best[0])}</span> ({rankFormat(best[0].value)}).
                </>
              )}
            </p>
          )}
          {profile && (
            <div className="mb-5 grid gap-4 md:grid-cols-2">
              <div>
                <p className="mb-2 text-xs text-muted-foreground">Share of its sales by time of day</p>
                <div className="flex gap-2">
                  {DAYPARTS.map((p, i) => (
                    <div key={p.id} className="glass-flat flex-1 rounded-lg p-2 text-center">
                      <p className="text-[11px] text-zinc-500">{p.label}</p>
                      <p className={cn("text-sm font-semibold tabular-nums", profile.daypartPct[i] === Math.max(...profile.daypartPct) ? "text-brand-soft" : "text-white")}>
                        {Math.round(profile.daypartPct[i])}%
                      </p>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-xs text-muted-foreground">Average sold per weekday</p>
                <div className="flex gap-1.5">
                  {WEEKDAYS.map((d, w) => (
                    <div key={d} className="glass-flat flex-1 rounded-lg p-2 text-center">
                      <p className="text-[11px] text-zinc-500">{d}</p>
                      <p className={cn("text-sm font-semibold tabular-nums", profile.weekdayAvg[w] === Math.max(...profile.weekdayAvg) ? "text-brand-soft" : "text-white")}>
                        {profile.weekdayAvg[w].toFixed(1)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
          {dish && dishUnits < 150 && (
            <p className="mb-3 text-xs text-amber-300/80">
              This dish sells only a few units in each slot, so single squares are noisy. Trust the time-of-day and weekday totals above more than any one square.
            </p>
          )}
          <Heatmap cells={grid.cells} min={grid.min} max={grid.max} from={settings.open_hour} to={settings.close_hour} mode={metric === "profit" && !dish ? "diverging" : "sequential"} format={format} />
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="glass-flat rounded-xl p-4">
              <p className="mb-2 text-sm font-medium text-brand-soft">{dish ? `Best hours for ${dish}` : "Most profitable hours"}</p>
              {best.map((s) => (
                <p key={slot(s)} className="flex justify-between py-0.5 text-sm tabular-nums text-zinc-200">
                  <span>{slot(s)}</span>
                  <span>{rankFormat(s.value)}</span>
                </p>
              ))}
            </div>
            <div className="glass-flat rounded-xl p-4">
              <p className={cn("mb-2 text-sm font-medium", dish ? "text-zinc-300" : "text-red-300")}>{dish ? `Quietest hours for ${dish}` : "Hours that lose money"}</p>
              {worst.map((s) => (
                <p key={slot(s)} className="flex justify-between py-0.5 text-sm tabular-nums text-zinc-200">
                  <span>{slot(s)}</span>
                  <span className={s.value < 0 ? "text-red-300" : ""}>{rankFormat(s.value)}</span>
                </p>
              ))}
              <p className="mt-2 text-xs text-zinc-500">
                {dish
                  ? "Plan prep and promotions around these patterns, for example a lunch special in the quiet slots."
                  : "Quiet hours are normal. Use them for prep and cleaning, or fill them with an offer, instead of full staffing."}
              </p>
            </div>
          </div>
        </Panel>

        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Sales by weekday" icon={Activity} description={`Average sales per day. ${busiest.name} brings in ${(busiest.avgRevenue / Math.max(1, quietest.avgRevenue)).toFixed(1)}x what ${quietest.name} does.`}>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weekdayData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                  <XAxis dataKey="day" tick={tick} tickLine={false} axisLine={false} />
                  <YAxis hide />
                  <Tooltip cursor={{ fill: "rgba(255,255,255,0.05)" }} contentStyle={tooltipStyle} formatter={(v) => [`${Number(v).toLocaleString("en-US")} ${symbol}`, "Average sales"]} />
                  <Bar dataKey="value" fill="var(--chart-1)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
          <Panel title="Daily sales, last 28 days" icon={TrendingUp} description="Seasonal patterns need 3 months or more of history. Until then, watch the weekly rhythm.">
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dailyData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                  <XAxis dataKey="date" tick={tick} tickLine={false} axisLine={false} interval={6} />
                  <YAxis hide />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${Number(v).toLocaleString("en-US")} ${symbol}`, "Sales"]} />
                  <Line type="monotone" dataKey="value" stroke="var(--chart-1)" strokeWidth={2.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </div>

        <Panel title="What sells at what time" icon={Target} description="The three best sellers in each part of the day, and dishes that sell far more then than they do overall.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {dayparts.map((d) => (
              <div key={d.daypart} className="glass-flat rounded-xl p-4">
                <p className="text-sm font-semibold text-white">{DAYPARTS[d.daypart].label}</p>
                <p className="mb-3 text-[11px] text-zinc-500">{DAYPARTS[d.daypart].hours}</p>
                {d.top.length === 0 && <p className="text-xs text-zinc-500">No sales</p>}
                {d.top.map((x) => (
                  <p key={x.name} className="flex justify-between gap-2 py-0.5 text-xs text-zinc-300">
                    <span className="truncate">{x.name}</span>
                    <span className="tabular-nums text-zinc-500">{Math.round(x.sharePct)}%</span>
                  </p>
                ))}
                {d.standouts.map((s) => (
                  <p key={s.name} className="mt-2 text-[11px] leading-snug text-brand-soft">
                    {s.name} sells {s.times.toFixed(1)}x more now than usual
                  </p>
                ))}
              </div>
            ))}
          </div>
        </Panel>

        <Panel
          title="Prep planner"
          icon={Clock}
          description="What to expect and prepare. It is the average of that weekday over the last four weeks, plus a 10% safety buffer on ingredients."
          actions={
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((d, w) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setPrepDay(w)}
                  className={cn("rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors", prepDay === w ? "glass-brand" : "border-white/10 text-zinc-400 hover:text-white")}
                >
                  {d}
                </button>
              ))}
            </div>
          }
        >
          <p className="mb-4 text-sm text-zinc-300">
            <span className="font-semibold text-white">{WEEKDAYS_LONG[prepDay]}</span>: about{" "}
            <span className="font-semibold text-white">{Math.round(plan.dishes.reduce((s, d) => s + d.expected, 0))} dishes</span>, ingredients worth{" "}
            <span className="font-semibold text-white">{money(plan.totalCost)}</span>.
          </p>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="pb-2 font-medium">Dish</th>
                    <th className="pb-2 text-right font-medium">Expected</th>
                    {DAYPARTS.slice(0, 4).map((p) => (
                      <th key={p.id} className="pb-2 text-right font-medium">{p.label.slice(0, 5)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="tabular-nums text-zinc-200">
                  {plan.dishes.map((d) => (
                    <tr key={d.name} className="border-t border-white/10">
                      <td className="py-1.5 text-white">{d.name}</td>
                      <td className="py-1.5 text-right font-semibold">{Math.round(d.expected)}</td>
                      {d.byDaypart.slice(0, 4).map((u, i) => (
                        <td key={i} className="py-1.5 text-right text-zinc-400">{u >= 0.5 ? Math.round(u) : "-"}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[340px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="pb-2 font-medium">Ingredient to prepare</th>
                    <th className="pb-2 text-right font-medium">Quantity</th>
                    <th className="pb-2 text-right font-medium">Cost</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums text-zinc-200">
                  {plan.needs.slice(0, 12).map((n) => (
                    <tr key={n.id} className="border-t border-white/10">
                      <td className="py-1.5 text-white">{n.name}</td>
                      <td className="py-1.5 text-right">{n.qty >= 10 ? Math.round(n.qty) : n.qty.toFixed(1)} {n.unit}</td>
                      <td className="py-1.5 text-right text-zinc-400">{money(n.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Panel>
      </PageShell>
    </>
  );
}