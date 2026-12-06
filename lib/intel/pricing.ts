import type { Ingredient, MenuItem, Order, Purchase } from "../storage";
import { DAY_MS, ms } from "./time";

/* Smart pricing: ingredient price changes -> dish margins -> suggested prices. Pure functions. */

export interface CostDrift {
  ing: Ingredient;
  /** the cost the system uses for recipes today */
  baseline: number;
  /** what we actually paid recently (average, weighted by quantity), or null if we did not buy it */
  latest: number | null;
  changePct: number;
  lastBought: string | null;
}

export function costDrift(ingredients: Ingredient[], purchases: Purchase[], now: number, windowDays = 14): CostDrift[] {
  const since = now - windowDays * DAY_MS;
  return ingredients
    .map((ing): CostDrift => {
      let qty = 0;
      let spend = 0;
      let last: string | null = null;
      for (const p of purchases) {
        const t = ms(p.purchase_date);
        if (t < since || t > now) continue;
        for (const it of p.items) {
          if (it.ingredient_id !== ing.id) continue;
          qty += it.quantity;
          spend += it.quantity * it.cost_per_unit;
          if (!last || p.purchase_date > last) last = p.purchase_date;
        }
      }
      const latest = qty > 0 ? spend / qty : null;
      return {
        ing,
        baseline: ing.cost_per_unit,
        latest,
        changePct: latest !== null && ing.cost_per_unit > 0 ? (latest / ing.cost_per_unit - 1) * 100 : 0,
        lastBought: last,
      };
    })
    .sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct));
}

export const roundPrice = (p: number) => Math.ceil(p / 500) * 500;

export type DishStatus = "ok" | "watch" | "raise" | "no_recipe";

export interface DishPricing {
  item: MenuItem;
  unitsLast28: number;
  baseCost: number;
  newCost: number;
  baseMargin: number;
  newMargin: number;
  /** price that would reach the target margin at the new cost */
  requiredPrice: number;
  /** what we recommend: the price now if all is well, otherwise the required price rounded up to 500 RWF */
  suggested: number;
  delta: number;
  deltaPct: number;
  status: DishStatus;
  reason: string;
  /** extra ingredient cost per month at today's sales */
  extraMonthly: number;
}

const recipeCost = (item: MenuItem, ingredients: Map<string, Ingredient>, override?: Map<string, number>) =>
  (item.recipe ?? []).reduce(
    (s, l) => s + l.quantity * (override?.get(l.ingredient_id) ?? ingredients.get(l.ingredient_id)?.cost_per_unit ?? 0),
    0
  );

/**
 * priceOverride: ingredient id -> the unit price to test (from recent purchases, or a what-if).
 * Ingredients not in the map keep the system cost.
 */
export function analyseDishes(input: {
  menu: MenuItem[];
  ingredients: Ingredient[];
  orders: Order[];
  priceOverride: Map<string, number>;
  targetMarginPct: number;
  now: number;
}): DishPricing[] {
  const { menu, ingredients, orders, priceOverride, targetMarginPct, now } = input;
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const since = now - 28 * DAY_MS;
  const units = new Map<string, number>();
  for (const o of orders) {
    if (ms(o.created_at) < since) continue;
    for (const it of o.items) units.set(it.name, (units.get(it.name) ?? 0) + it.quantity);
  }
  return menu
    .map((item): DishPricing => {
      const baseCost = recipeCost(item, byId);
      const newCost = recipeCost(item, byId, priceOverride);
      const margin = (c: number) => (item.price > 0 ? ((item.price - c) / item.price) * 100 : 0);
      const baseMargin = margin(baseCost);
      const newMargin = margin(newCost);
      const requiredPrice = newCost / (1 - targetMarginPct / 100);
      const hasRecipe = (item.recipe ?? []).length > 0;
      const drop = baseMargin - newMargin;

      let status: DishStatus = "ok";
      let reason = "Margin is healthy.";
      let suggested = item.price;
      if (!hasRecipe) {
        status = "no_recipe";
        reason = "No recipe yet, so the cost is unknown. Add one on the Recipes page.";
      } else if (newMargin < targetMarginPct) {
        status = "raise";
        suggested = Math.max(item.price, roundPrice(requiredPrice));
        reason =
          drop >= 1
            ? `Ingredient prices cut the margin by ${drop.toFixed(1)} points, below your ${targetMarginPct}% target.`
            : `Margin is ${newMargin.toFixed(0)}%, under your ${targetMarginPct}% target.`;
      } else if (drop >= 2) {
        status = "watch";
        reason = `Margin fell ${drop.toFixed(1)} points but is still above target.`;
      }

      return {
        item,
        unitsLast28: units.get(item.name) ?? 0,
        baseCost,
        newCost,
        baseMargin,
        newMargin,
        requiredPrice,
        suggested,
        delta: suggested - item.price,
        deltaPct: item.price > 0 ? ((suggested - item.price) / item.price) * 100 : 0,
        status,
        reason,
        extraMonthly: (units.get(item.name) ?? 0) * (newCost - baseCost),
      };
    })
    .sort((a, b) => (a.status === b.status ? b.extraMonthly - a.extraMonthly : rank(a.status) - rank(b.status)));
}

const rank = (s: DishStatus) => (s === "raise" ? 0 : s === "watch" ? 1 : s === "ok" ? 2 : 3);

/** Builds the override map from the prices we recently paid (only rises and falls of 1% or more). */
export function overrideFromDrift(drift: CostDrift[]): Map<string, number> {
  return new Map(drift.filter((d) => d.latest !== null && Math.abs(d.changePct) >= 1).map((d) => [d.ing.id, d.latest as number]));
}

/** Builds the override map for a what-if: { ingredient id: +% change }. */
export function overrideFromScenario(ingredients: Ingredient[], pct: Record<string, number>): Map<string, number> {
  const out = new Map<string, number>();
  for (const ing of ingredients) if (pct[ing.id]) out.set(ing.id, ing.cost_per_unit * (1 + pct[ing.id] / 100));
  return out;
}

export const usedInRecipes = (menu: MenuItem[], ingredients: Ingredient[]) => {
  const ids = new Set(menu.flatMap((m) => (m.recipe ?? []).map((l) => l.ingredient_id)));
  return ingredients.filter((i) => ids.has(i.id));
};