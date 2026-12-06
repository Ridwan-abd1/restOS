import type { Ingredient, MenuItem, Order } from "../storage";
import { DAY_MS, WEEKDAYS_LONG, localDateKey, localDayStart, localHour, localWeekday } from "./time";

/* Demand and time intelligence. Pure functions over the last 28 days of orders. */

export const WINDOW_DAYS = 28; // exactly four of every weekday

export const DAYPARTS = [
  { id: "morning", label: "Morning", hours: "before 11:00" },
  { id: "lunch", label: "Lunch", hours: "11:00 - 15:00" },
  { id: "afternoon", label: "Afternoon", hours: "15:00 - 18:00" },
  { id: "dinner", label: "Dinner", hours: "18:00 - 22:00" },
  { id: "late", label: "Late", hours: "after 22:00" },
] as const;

export const daypartOf = (h: number) => (h < 11 ? 0 : h < 15 ? 1 : h < 18 ? 2 : h < 22 ? 3 : 4);

const grid = () => Array.from({ length: 7 }, () => new Array<number>(24).fill(0));

export interface DishCell {
  total: number;
  wd: number[][];
  units: number[][];
  revenue: number[][];
  cogs: number[][];
}

export interface DemandModel {
  windowStart: number;
  /** how many of each weekday fall inside the window */
  occurrences: number[];
  orderCount: number;
  orders: number[][];
  revenue: number[][];
  cogs: number[][];
  /** per dish: totals, units by weekday x daypart, and units / sales / ingredient cost by weekday x hour */
  items: Map<string, DishCell>;
  daily: { date: string; orders: number; revenue: number }[];
}

const subtotal = (o: Order) => o.items.reduce((s, i) => s + i.price * i.quantity, 0);

export function buildDemand(orders: Order[], dishCost: Map<string, number>, now: number): DemandModel {
  const today = localDayStart(now);
  const windowStart = today - (WINDOW_DAYS - 1) * DAY_MS;
  const occurrences = new Array<number>(7).fill(0);
  const daily = Array.from({ length: WINDOW_DAYS }, (_, i) => {
    const day = windowStart + i * DAY_MS;
    occurrences[localWeekday(day + 12 * 3600000)]++;
    return { date: localDateKey(day + 12 * 3600000), orders: 0, revenue: 0 };
  });
  const dayIndex = new Map(daily.map((d, i) => [d.date, i]));

  const m: DemandModel = {
    windowStart, occurrences, orderCount: 0,
    orders: grid(), revenue: grid(), cogs: grid(),
    items: new Map(), daily,
  };

  for (const o of orders) {
    const t = new Date(o.created_at).getTime();
    if (t < windowStart || t > now) continue;
    if (o.status !== "delivered" && o.status !== "out_for_delivery" && o.status !== "ready" && o.status !== "cooking" && o.status !== "new") continue;
    const w = localWeekday(t);
    const h = localHour(t);
    const rev = subtotal(o);
    m.orderCount++;
    m.orders[w][h] += 1;
    m.revenue[w][h] += rev;
    const di = dayIndex.get(localDateKey(t));
    if (di !== undefined) {
      daily[di].orders += 1;
      daily[di].revenue += rev;
    }
    for (const it of o.items) {
      m.cogs[w][h] += (dishCost.get(it.name) ?? 0) * it.quantity;
      const entry: DishCell = m.items.get(it.name) ?? {
        total: 0,
        wd: Array.from({ length: 7 }, () => new Array<number>(5).fill(0)),
        units: grid(), revenue: grid(), cogs: grid(),
      };
      entry.total += it.quantity;
      entry.wd[w][daypartOf(h)] += it.quantity;
      entry.units[w][h] += it.quantity;
      entry.revenue[w][h] += it.price * it.quantity;
      entry.cogs[w][h] += (dishCost.get(it.name) ?? 0) * it.quantity;
      m.items.set(it.name, entry);
    }
  }
  return m;
}

/* ---------------- heatmaps ---------------- */

export type Metric = "orders" | "revenue" | "profit";

/**
 * Average per occurrence of that weekday and hour. For "profit": sales minus ingredients minus this hour's
 * share of the day's fixed costs (rent, wages...) while the restaurant is open.
 */
export function heat(
  m: DemandModel,
  metric: Metric,
  o: { monthlyFixed: number; openHour: number; closeHour: number },
  dish?: string | null
) {
  const openHours = Math.max(1, o.closeHour - o.openHour);
  const hourFixed = o.monthlyFixed / 30 / openHours;
  let min = 0;
  let max = 0;
  const cells = grid();
  for (let w = 0; w < 7; w++) {
    for (let h = 0; h < 24; h++) {
      const occ = Math.max(1, m.occurrences[w]);
      let v = 0;
      if (dish) {
        const d = m.items.get(dish);
        const u = d?.units[w][h] ?? 0;
        const r = d?.revenue[w][h] ?? 0;
        const c = d?.cogs[w][h] ?? 0;
        v = metric === "orders" ? u / occ : metric === "revenue" ? r / occ : (r - c) / occ;
      } else if (metric === "orders") v = m.orders[w][h] / occ;
      else if (metric === "revenue") v = m.revenue[w][h] / occ;
      else v = (m.revenue[w][h] - m.cogs[w][h]) / occ - (h >= o.openHour && h < o.closeHour ? hourFixed : 0);
      cells[w][h] = v;
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
  }
  return { cells, min, max };
}

export interface Slot {
  weekday: number;
  hour: number;
  value: number;
}

export function bestAndWorst(cells: number[][], openHour: number, closeHour: number, n = 5) {
  const slots: Slot[] = [];
  for (let w = 0; w < 7; w++) for (let h = openHour; h < closeHour; h++) slots.push({ weekday: w, hour: h, value: cells[w][h] });
  const sorted = [...slots].sort((a, b) => b.value - a.value);
  return { best: sorted.slice(0, n), worst: sorted.slice(-n).reverse() };
}

/** Dishes ordered by how many were sold, for the dish picker. */
export function dishList(m: DemandModel) {
  return [...m.items.entries()].sort((a, b) => b[1].total - a[1].total).map(([name, e]) => ({ name, units: e.total }));
}

/** For one dish: share of its sales in each part of the day, and its average units on each weekday. */
export function dishProfile(m: DemandModel, dish: string) {
  const e = m.items.get(dish);
  const dp = new Array<number>(5).fill(0);
  const wd = new Array<number>(7).fill(0);
  if (e) for (let w = 0; w < 7; w++) for (let p = 0; p < 5; p++) { dp[p] += e.wd[w][p]; wd[w] += e.wd[w][p]; }
  const total = dp.reduce((a, b) => a + b, 0) || 1;
  return {
    total: e?.total ?? 0,
    daypartPct: dp.map((x) => (x / total) * 100),
    weekdayAvg: wd.map((x, w) => x / Math.max(1, m.occurrences[w])),
  };
}

/* ---------------- weekdays, trend, dayparts ---------------- */

export function weekdaySummary(m: DemandModel) {
  return WEEKDAYS_LONG.map((name, w) => {
    const occ = Math.max(1, m.occurrences[w]);
    const orders = m.orders[w].reduce((a, b) => a + b, 0);
    const revenue = m.revenue[w].reduce((a, b) => a + b, 0);
    return { weekday: w, name, avgOrders: orders / occ, avgRevenue: revenue / occ, aov: orders ? revenue / orders : 0 };
  });
}

export function trend(m: DemandModel) {
  const d = m.daily;
  // today is still unfinished, so the comparison uses the 14 complete days before it
  const last7 = d.slice(-8, -1).reduce((s, x) => s + x.revenue, 0);
  const prev7 = d.slice(-15, -8).reduce((s, x) => s + x.revenue, 0);
  const revenue = d.reduce((s, x) => s + x.revenue, 0);
  return {
    growthPct: prev7 > 0 ? ((last7 - prev7) / prev7) * 100 : null,
    aov: m.orderCount ? revenue / m.orderCount : 0,
    ordersPerDay: m.orderCount / WINDOW_DAYS,
  };
}

export interface DaypartInsight {
  daypart: number;
  top: { name: string; units: number; sharePct: number }[];
  /** dishes that sell much more in this part of the day than they do overall */
  standouts: { name: string; times: number }[];
}

export function daypartInsights(m: DemandModel): DaypartInsight[] {
  const totalUnits = [...m.items.values()].reduce((s, e) => s + e.total, 0) || 1;
  return DAYPARTS.map((_, dp) => {
    const rows = [...m.items.entries()].map(([name, e]) => ({
      name,
      units: e.wd.reduce((s, row) => s + row[dp], 0),
      overall: e.total,
    }));
    const dpTotal = rows.reduce((s, r) => s + r.units, 0) || 1;
    return {
      daypart: dp,
      top: [...rows].sort((a, b) => b.units - a.units).slice(0, 3).map((r) => ({ name: r.name, units: r.units, sharePct: (r.units / dpTotal) * 100 })),
      standouts: rows
        .map((r) => ({ name: r.name, times: r.units / dpTotal / (r.overall / totalUnits || 1), units: r.units }))
        .filter((r) => r.units >= 15 && r.times >= 1.4)
        .sort((a, b) => b.times - a.times)
        .slice(0, 2)
        .map((r) => ({ name: r.name, times: r.times })),
    };
  });
}

/* ---------------- prep planner ---------------- */

export interface PrepPlan {
  dishes: { name: string; expected: number; byDaypart: number[] }[];
  needs: { id: string; name: string; unit: string; qty: number; cost: number }[];
  totalCost: number;
}

/** What to expect and prepare on a given weekday: the average of that weekday over the last 4 weeks, plus a safety buffer. */
export function prepPlan(m: DemandModel, menu: MenuItem[], ingredients: Ingredient[], weekday: number, bufferPct = 10): PrepPlan {
  const occ = Math.max(1, m.occurrences[weekday]);
  const dishes = [...m.items.entries()]
    .map(([name, e]) => ({ name, expected: e.wd[weekday].reduce((a, b) => a + b, 0) / occ, byDaypart: e.wd[weekday].map((u) => u / occ) }))
    .filter((d) => d.expected > 0)
    .sort((a, b) => b.expected - a.expected);
  const need = new Map<string, number>();
  for (const d of dishes) {
    const item = menu.find((x) => x.name === d.name);
    for (const line of item?.recipe ?? []) need.set(line.ingredient_id, (need.get(line.ingredient_id) ?? 0) + line.quantity * d.expected * (1 + bufferPct / 100));
  }
  const needs = [...need.entries()]
    .map(([id, qty]) => {
      const ing = ingredients.find((i) => i.id === id);
      return ing ? { id, name: ing.name, unit: ing.unit, qty, cost: qty * ing.cost_per_unit } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null && x.qty > 0)
    .sort((a, b) => b.cost - a.cost);
  return { dishes, needs, totalCost: needs.reduce((s, n) => s + n.cost, 0) };
}