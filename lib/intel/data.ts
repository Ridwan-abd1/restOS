/**
 * THE ONLY FILE THAT KNOWS WHERE THE DATA LIVES.
 * Every intelligence page reads through loadIntelData() and writes through the functions below.
 * Two small additions to what the app already stores in the browser:
 *   "stockCounts"   - every stock count ever saved (one row per ingredient per count)
 *   "intelSettings" - tolerance, target margin, opening hours, cash on hand, payment terms
 *
 * BOTH KEYS ARE SCOPED PER-BRANCH via scopedKey().
 */
import { storage, type Ingredient, type MenuItem, type Order, type Purchase, type Supplier } from "../storage";
import { scopedKey } from "../branches/store";


export type FixedCosts = ReturnType<typeof storage.getFixedCosts>;

export interface StockCountRow {
  id: string;
  session_id: string;
  counted_at: string;
  ingredient_id: string;
  ingredient_name: string;
  unit: string;
  /** what the system expected at the time of the count */
  theoretical: number;
  counted: number;
  unit_cost: number;
}

export interface IntelSettings {
  /** normal loss allowed before an item is flagged (waste, trimming), in % */
  tolerance_pct: number;
  /** the gross margin every dish should reach, in % */
  target_margin_pct: number;
  open_hour: number;
  close_hour: number;
  cash_on_hand: number;
  cash_updated_at: string;
  /** warn when the projected cash falls below this */
  min_reserve: number;
  /** days a supplier gives us to pay */
  payment_terms_days: number;
}

export const DEFAULT_SETTINGS: IntelSettings = {
  tolerance_pct: 5,
  target_margin_pct: 65,
  open_hour: 8,
  close_hour: 23,
  cash_on_hand: 0,
  cash_updated_at: "",
  min_reserve: 2_000_000,
  payment_terms_days: 14,
};

export interface IntelData {
  now: number;
  orders: Order[];
  purchases: Purchase[];
  ingredients: Ingredient[];
  menu: MenuItem[];
  suppliers: Supplier[];
  fixed: FixedCosts;
  counts: StockCountRow[];
  settings: IntelSettings;
}

const read = <T>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(scopedKey(key));
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

export function getSettings(): IntelSettings {
  return { ...DEFAULT_SETTINGS, ...read<Partial<IntelSettings>>("intelSettings", {}) };
}

export function saveSettings(patch: Partial<IntelSettings>): IntelSettings {
  const next = { ...getSettings(), ...patch };
  localStorage.setItem(scopedKey("intelSettings"), JSON.stringify(next));
  return next;
}

export function loadIntelData(): IntelData {
  return {
    now: Date.now(),
    orders: storage.getOrders(),
    purchases: storage.getPurchases(),
    ingredients: storage.getIngredients(),
    menu: storage.getMenuItems(),
    suppliers: storage.getSuppliers(),
    fixed: storage.getFixedCosts(),
    counts: read<StockCountRow[]>("stockCounts", []),
    settings: getSettings(),
  };
}

export const fixedMonthly = (f: FixedCosts) => f.rent + f.labor + f.utilities + f.insurance + f.other;

/** Saves a stock count and (optionally) makes the system stock equal to what was counted. */
export function saveStockCounts(rows: StockCountRow[], applyToStock: boolean): void {
  const all = [...read<StockCountRow[]>("stockCounts", []), ...rows].slice(-3000);
  localStorage.setItem(scopedKey("stockCounts"), JSON.stringify(all));
  if (applyToStock) {
    for (const r of rows) storage.updateIngredient(r.ingredient_id, { current_stock: r.counted });
    window.dispatchEvent(new Event("inventoryChange"));
  }
}

/** Marks a supplier bill as paid, and optionally takes the amount off the cash balance. */
export function markPurchasePaid(id: string, deductFromCash: boolean): void {
  const purchases = read<Purchase[]>("purchases", []);
  const p = purchases.find((x) => x.id === id);
  if (!p || p.payment_status === "paid") return;
  p.payment_status = "paid";
  localStorage.setItem(scopedKey("purchases"), JSON.stringify(purchases));
  if (deductFromCash) {
    const s = getSettings();
    saveSettings({ cash_on_hand: Math.round(s.cash_on_hand - p.total_cost) });
  }
}

/** Updates a dish price (used by the pricing lab). */
export function setDishPrice(id: number, price: number): void {
  storage.updateMenuItem(id, { price });
}

/** Updates the system cost of an ingredient (used by the pricing lab). */
export function setIngredientCost(id: string, cost: number): void {
  storage.updateIngredient(id, { cost_per_unit: cost });
}

/** Cost of one serving of each dish, from the system's ingredient costs. */
export function dishCosts(menu: MenuItem[]): Map<string, number> {
  return new Map(menu.map((m) => [m.name, storage.calculateItemCost(m)]));
}