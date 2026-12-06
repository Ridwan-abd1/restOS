import type { Ingredient, MenuItem, Order, Purchase } from "../storage";
import type { StockCountRow } from "./data";
import { DAY_MS, ms } from "./time";

/* Theoretical stock vs counted stock. Pure functions: no storage, no React. */

export interface SheetRow {
  ing: Ingredient;
  /** what should be on the shelf */
  theoretical: number;
  /** "last_count": last count + deliveries - what the recipes used. "system_stock": the system's own figure. */
  basis: "last_count" | "system_stock";
  since: string | null;
}

export type Severity = "ok" | "watch" | "high" | "over";

export interface Variance {
  qty: number;
  pct: number;
  value: number;
  severity: Severity;
}

const r4 = (n: number) => Math.round(n * 10000) / 10000;

export function buildSheet(input: {
  ingredients: Ingredient[];
  purchases: Purchase[];
  orders: Order[];
  menu: MenuItem[];
  counts: StockCountRow[];
  now: number;
}): SheetRow[] {
  const { ingredients, purchases, orders, menu, counts, now } = input;
  const lastCount = new Map<string, StockCountRow>();
  for (const c of counts) {
    const prev = lastCount.get(c.ingredient_id);
    if (!prev || c.counted_at > prev.counted_at) lastCount.set(c.ingredient_id, c);
  }
  const recipeOf = new Map(menu.map((m) => [m.name, m.recipe ?? []]));

  return ingredients.map((ing): SheetRow => {
    const last = lastCount.get(ing.id);
    if (!last) return { ing, theoretical: r4(ing.current_stock), basis: "system_stock", since: null };

    const since = ms(last.counted_at);
    let bought = 0;
    for (const p of purchases) {
      if (ms(p.purchase_date) <= since) continue;
      for (const it of p.items) if (it.ingredient_id === ing.id) bought += it.quantity;
    }

    let usedQty = 0;
    if (ing.tracking_type === "recipe") {
      for (const o of orders) {
        if (ms(o.created_at) <= since) continue;
        for (const it of o.items) {
          for (const line of recipeOf.get(it.name) ?? []) if (line.ingredient_id === ing.id) usedQty += line.quantity * it.quantity;
        }
      }
    } else {
      const perDay = ing.daily_usage ?? (ing.weekly_usage ? ing.weekly_usage / 7 : 0);
      usedQty = perDay * ((now - since) / DAY_MS);
    }

    return { ing, theoretical: r4(last.counted + bought - usedQty), basis: "last_count", since: last.counted_at };
  });
}

export function variance(theoretical: number, counted: number, unitCost: number, tolPct: number): Variance {
  const qty = r4(counted - theoretical);
  const pct = theoretical > 0 ? (qty / theoretical) * 100 : 0;
  const value = Math.round(qty * unitCost);
  let severity: Severity = "ok";
  if (Math.abs(value) >= 500) {
    if (qty < 0) {
      const lossPct = -pct;
      severity = lossPct <= tolPct ? "ok" : lossPct <= tolPct * 3 ? "watch" : "high";
    } else if (pct > tolPct) {
      severity = "over";
    }
  }
  return { qty, pct, value, severity };
}

export interface CountedItem {
  id: string;
  name: string;
  unit: string;
  unitCost: number;
  theoretical: number;
  counted: number;
  v: Variance;
}

export interface Summary {
  items: CountedItem[];
  /** money lost on items that came up short (a positive number) */
  lossValue: number;
  /** money value of items that came up over */
  gainValue: number;
  /** value of everything that was counted, at the expected quantity */
  stockValue: number;
  lossPct: number;
  flagged: number;
}

export function summarize(rows: { row: SheetRow; counted: number }[], tolPct: number): Summary {
  const items: CountedItem[] = rows.map(({ row, counted }) => ({
    id: row.ing.id,
    name: row.ing.name,
    unit: row.ing.unit,
    unitCost: row.ing.cost_per_unit,
    theoretical: row.theoretical,
    counted,
    v: variance(row.theoretical, counted, row.ing.cost_per_unit, tolPct),
  }));
  const lossValue = -items.reduce((s, i) => s + Math.min(0, i.v.value), 0);
  const gainValue = items.reduce((s, i) => s + Math.max(0, i.v.value), 0);
  const stockValue = items.reduce((s, i) => s + Math.max(0, i.theoretical) * i.unitCost, 0);
  return {
    items,
    lossValue,
    gainValue,
    stockValue,
    lossPct: stockValue > 0 ? (lossValue / stockValue) * 100 : 0,
    flagged: items.filter((i) => i.v.severity === "watch" || i.v.severity === "high" || i.v.severity === "over").length,
  };
}

export interface CountSession {
  id: string;
  at: string;
  items: number;
  lossValue: number;
  gainValue: number;
  stockValue: number;
  flagged: number;
}

/** Past stock counts, newest first. */
export function sessions(counts: StockCountRow[], tolPct: number): CountSession[] {
  const by = new Map<string, StockCountRow[]>();
  for (const c of counts) by.set(c.session_id, [...(by.get(c.session_id) ?? []), c]);
  return [...by.entries()]
    .map(([id, rows]) => {
      const items = rows.map((r) => variance(r.theoretical, r.counted, r.unit_cost, tolPct));
      return {
        id,
        at: rows[0].counted_at,
        items: rows.length,
        lossValue: -items.reduce((s, v) => s + Math.min(0, v.value), 0),
        gainValue: items.reduce((s, v) => s + Math.max(0, v.value), 0),
        stockValue: rows.reduce((s, r) => s + Math.max(0, r.theoretical) * r.unit_cost, 0),
        flagged: items.filter((v) => v.severity !== "ok").length,
      };
    })
    .sort((a, b) => b.at.localeCompare(a.at));
}

/**
 * DEMO ONLY. Pretends a manager counted the shelves. Works with ANY restaurant because the
 * factors are generated deterministically from each row's position — no hardcoded dish names.
 * Most items match, some are short by a believable amount, a couple come up over.
 */
export function demoCounts(rows: SheetRow[]): Record<string, number> {
  const out: Record<string, number> = {};
  rows.forEach((r, i) => {
    const n = ((i * 13) % 7) / 7; // deterministic 0..~0.86
    // ~1 in 4 items is slightly over-stocked, the rest run short within a believable range
    const factor = i % 4 === 3 ? 1.01 + n * 0.03 : 0.965 + n * 0.035;
    const raw = Math.max(0, r.theoretical) * factor;
    out[r.ing.id] = r.ing.unit === "pieces" || r.ing.unit === "ml" ? Math.round(raw) : Math.round(raw * 10) / 10;
  });
  return out;
}