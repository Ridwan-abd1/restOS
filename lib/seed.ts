import type { Supplier, Ingredient, Purchase, PurchaseItem, Order, OrderItem, MenuItem } from "./storage";
import { formatRwf } from "./currency";
import { scopedKey } from "./branches/store";

/**
 * DEMO DATA v2. Deterministic (same seed = identical numbers every time), money in RWF.
 * Busy lunch and dinner hours, strong and weak weekdays, dishes that sell at different
 * times of day, supplier deliveries with bills still unpaid, ingredient price rises, and
 * stock levels that follow from the purchases and the sales.
 *
 * ALL KEYS ARE SCOPED PER-BRANCH via scopedKey() — see lib/branches/store.ts
 * Loading demo data on Branch A does not touch Branch B.
 */

const SEED = 20261204;
const DAYS = 30;
const ORDER_COUNT = 950;
const RWF = 1000; // cost and price tables below are written in thousands of RWF
const TAX = 1.1;
const LOCAL_OFFSET_MS = 2 * 3600000; // Kigali is UTC+2
const DAY_MS = 86400000;

function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STAFF = ["Sarah M.", "Ahmed K.", "John D.", "Maria G.", "David L.", "Emma W.", "James T.", "Lisa R."];

const SUPPLIERS = [
  "Fresh Farms Co.", "Premium Meats Ltd.", "Dairy Direct", "Spice World", "Veggie Co.",
  "Beverage Plus", "Seafood Express", "Bakery Supplies", "Coffee Roasters", "Eco Packaging",
];

type IngDef = { name: string; unit: string; cost: number; threshold: number; supplier: number; daily?: number; weekly?: number };

// cost = thousands of RWF per unit. daily/weekly = overhead items tracked by time, not per dish.
const INGREDIENTS: IngDef[] = [
  { name: "Wagyu Beef Patties", unit: "pieces", cost: 4.5, threshold: 20, supplier: 1 },
  { name: "Regular Beef", unit: "kg", cost: 12.0, threshold: 5, supplier: 1 },
  { name: "Chicken Breast", unit: "kg", cost: 8.5, threshold: 5, supplier: 1 },
  { name: "Jasmine Rice", unit: "kg", cost: 2.5, threshold: 10, supplier: 3 },
  { name: "Truffle Oil", unit: "liters", cost: 45.0, threshold: 2, supplier: 3 },
  { name: "Olive Oil", unit: "liters", cost: 15.0, threshold: 3, supplier: 3, weekly: 4 },
  { name: "Fresh Tomatoes", unit: "kg", cost: 3.0, threshold: 5, supplier: 4 },
  { name: "Onions", unit: "kg", cost: 1.5, threshold: 5, supplier: 4, daily: 2 },
  { name: "Garlic", unit: "kg", cost: 6.0, threshold: 2, supplier: 4, daily: 0.4 },
  { name: "Burger Buns", unit: "pieces", cost: 0.8, threshold: 30, supplier: 7 },
  { name: "Cheddar Cheese", unit: "kg", cost: 10.0, threshold: 3, supplier: 2 },
  { name: "Mozzarella", unit: "kg", cost: 12.0, threshold: 3, supplier: 2 },
  { name: "Fresh Lettuce", unit: "kg", cost: 4.0, threshold: 3, supplier: 0 },
  { name: "Potatoes", unit: "kg", cost: 2.0, threshold: 10, supplier: 0 },
  { name: "French Fries (Frozen)", unit: "boxes", cost: 15.0, threshold: 5, supplier: 0 },
  { name: "Espresso Beans", unit: "kg", cost: 25.0, threshold: 3, supplier: 8 },
  { name: "Whole Milk", unit: "liters", cost: 1.2, threshold: 10, supplier: 2 },
  { name: "Oat Milk", unit: "liters", cost: 2.5, threshold: 5, supplier: 5 },
  { name: "Sugar", unit: "kg", cost: 1.0, threshold: 5, supplier: 7 },
  { name: "Salt & Pepper", unit: "kg", cost: 3.0, threshold: 2, supplier: 3, daily: 0.3 },
  { name: "Soy Sauce", unit: "liters", cost: 4.0, threshold: 2, supplier: 3 },
  { name: "Sushi Rice", unit: "kg", cost: 3.5, threshold: 5, supplier: 6 },
  { name: "Fresh Salmon", unit: "kg", cost: 22.0, threshold: 3, supplier: 6 },
  { name: "Tuna", unit: "kg", cost: 28.0, threshold: 2, supplier: 6 },
  { name: "Chocolate", unit: "kg", cost: 8.0, threshold: 3, supplier: 7 },
  { name: "Vanilla Extract", unit: "ml", cost: 0.5, threshold: 100, supplier: 7 },
  { name: "Flour", unit: "kg", cost: 1.2, threshold: 10, supplier: 7 },
  { name: "Butter", unit: "kg", cost: 6.0, threshold: 3, supplier: 2 },
  { name: "Eggs", unit: "pieces", cost: 0.3, threshold: 30, supplier: 0 },
  { name: "Takeout Boxes", unit: "pieces", cost: 0.4, threshold: 100, supplier: 9 },
  { name: "Soft Drink Bottles", unit: "pieces", cost: 0.9, threshold: 24, supplier: 5 },
];

const ID = (name: string) => `ing-${INGREDIENTS.findIndex((i) => i.name === name)}`;

// Recipes. Prices in thousands of RWF. Kept lean on purpose so margins differ between dishes.
const MENU: { id: number; name: string; category: string; price: number; image: string; recipe: [string, number][] }[] = [
  { id: 1, name: "Wagyu Beef Burger", category: "Mains", price: 18, image: "🍔", recipe: [["Wagyu Beef Patties", 1], ["Burger Buns", 1], ["Cheddar Cheese", 0.04], ["Fresh Lettuce", 0.03], ["Fresh Tomatoes", 0.04]] },
  { id: 2, name: "Truffle Fries", category: "Sides", price: 8.5, image: "🍟", recipe: [["French Fries (Frozen)", 0.2], ["Truffle Oil", 0.02]] },
  { id: 3, name: "Spicy Tuna Roll", category: "Starters", price: 14, image: "🍣", recipe: [["Tuna", 0.2], ["Sushi Rice", 0.12], ["Soy Sauce", 0.03]] },
  { id: 4, name: "Matcha Latte", category: "Drinks", price: 6, image: "🍵", recipe: [["Oat Milk", 0.25], ["Sugar", 0.015], ["Espresso Beans", 0.018]] },
  { id: 5, name: "Chocolate Lava Cake", category: "Desserts", price: 9, image: "🍫", recipe: [["Chocolate", 0.1], ["Eggs", 2], ["Butter", 0.04], ["Flour", 0.03], ["Sugar", 0.03]] },
  { id: 6, name: "Caesar Salad", category: "Starters", price: 12, image: "🥗", recipe: [["Fresh Lettuce", 0.2], ["Chicken Breast", 0.12], ["Cheddar Cheese", 0.02], ["Eggs", 1]] },
  { id: 7, name: "Margherita Pizza", category: "Mains", price: 16, image: "🍕", recipe: [["Flour", 0.25], ["Mozzarella", 0.2], ["Fresh Tomatoes", 0.15]] },
  { id: 8, name: "Coca Cola", category: "Drinks", price: 3.5, image: "🥤", recipe: [["Soft Drink Bottles", 1]] },
];

// How popular each dish is overall, and how its popularity shifts through the day:
// [morning, lunch, afternoon, dinner, late]
const POPULARITY: Record<string, { base: number; daypart: number[] }> = {
  "Wagyu Beef Burger": { base: 24, daypart: [0.4, 1.4, 0.8, 1.5, 0.8] },
  "Truffle Fries": { base: 20, daypart: [0.5, 1.2, 1.0, 1.2, 1.2] },
  "Spicy Tuna Roll": { base: 6, daypart: [0.1, 0.8, 0.6, 2.2, 1.0] },
  "Matcha Latte": { base: 10, daypart: [3.0, 0.8, 2.4, 0.6, 0.4] },
  "Chocolate Lava Cake": { base: 4, daypart: [0.2, 0.8, 2.0, 1.4, 1.0] },
  "Caesar Salad": { base: 6, daypart: [0.6, 1.8, 0.9, 0.7, 0.3] },
  "Margherita Pizza": { base: 16, daypart: [0.2, 1.3, 0.8, 1.6, 1.4] },
  "Coca Cola": { base: 14, daypart: [0.5, 1.2, 1.5, 1.2, 1.5] },
};

// Orders by local hour of day, and by weekday (Monday first)
const HOUR_WEIGHT: Record<number, number> = { 8: 2, 9: 3, 10: 4, 11: 8, 12: 16, 13: 18, 14: 10, 15: 6, 16: 6, 17: 9, 18: 16, 19: 22, 20: 20, 21: 12, 22: 5 };
const WEEKDAY_WEIGHT = [0.85, 0.7, 0.85, 1.0, 1.45, 1.5, 1.2];

const daypartOf = (h: number) => (h < 11 ? 0 : h < 15 ? 1 : h < 18 ? 2 : h < 22 ? 3 : 4);

// Ingredient price rises in the last 12 days (the system's own cost figures stay old, on purpose)
const PRICE_RISE: Record<string, number> = {
  "Wagyu Beef Patties": 0.14, "Tuna": 0.2, "Mozzarella": 0.15, "Chicken Breast": 0.12,
  "Truffle Oil": 0.25, "Chocolate": 0.18, "Fresh Tomatoes": 0.38, "Fresh Lettuce": 0.2,
};

const FIXED_COSTS = { rent: 3_200_000, labor: 7_000_000, utilities: 1_200_000, insurance: 500_000, other: 900_000 };

const roundRwf = (n: number) => Math.round(n);

export function generateDemoData() {
  if (typeof window === "undefined") return;
  if (!window.confirm("Load FIXED demo data?\n\nThis overwrites all current data in THIS BRANCH only.\nSame seed = identical numbers every time.")) return;

  const rand = mulberry32(SEED);
  const randInt = (a: number, b: number) => Math.floor(rand() * (b - a + 1)) + a;
  const weighted = (ws: number[]) => {
    let r = rand() * ws.reduce((a, b) => a + b, 0);
    for (let i = 0; i < ws.length; i++) if ((r -= ws[i]) <= 0) return i;
    return ws.length - 1;
  };

  const now = Date.now();
  const todayStart = Math.floor((now + LOCAL_OFFSET_MS) / DAY_MS) * DAY_MS - LOCAL_OFFSET_MS; // local midnight, as UTC ms
  const dayStart = (off: number) => todayStart - off * DAY_MS;
  const weekdayOf = (t: number) => (new Date(t + LOCAL_OFFSET_MS).getUTCDay() + 6) % 7;
  const localHour = (t: number) => new Date(t + LOCAL_OFFSET_MS).getUTCHours();

  /* ---- menu ---- */
  const menu: MenuItem[] = MENU.map((m) => ({
    id: m.id, name: m.name, category: m.category, price: roundRwf(m.price * RWF), image: m.image,
    recipe: m.recipe.map(([name, quantity]) => ({ ingredient_id: ID(name), quantity, bulk_amount: 1, bulk_yield: 1 })),
  }));

  /* ---- orders: 950 over 30 days, with realistic rhythm ---- */
  const dayWeights = Array.from({ length: DAYS }, (_, off) => WEEKDAY_WEIGHT[weekdayOf(dayStart(off) + 12 * 3600000)]);
  const hours = Object.keys(HOUR_WEIGHT).map(Number);
  const hourWeights = hours.map((h) => HOUR_WEIGHT[h]);
  const types: Order["type"][] = ["dine-in", "dine-in", "dine-in", "dine-in", "dine-in", "dine-in", "takeaway", "takeaway", "takeaway", "delivery"];

  const times: number[] = [];
  for (let i = 0; i < ORDER_COUNT; i++) {
    let created = 0;
    for (let tries = 0; tries < 30 && !created; tries++) {
      const c = dayStart(weighted(dayWeights)) + hours[weighted(hourWeights)] * 3600000 + randInt(0, 59) * 60000 + randInt(0, 59) * 1000;
      if (c < now - 10 * 60000) created = c;
    }
    times.push(created || now - 3 * 3600000 - i * 1000);
  }
  times.sort((a, b) => a - b);

  const orders: Order[] = times.map((created, i) => {
    const dp = daypartOf(localHour(created));
    const itemWeights = menu.map((m) => POPULARITY[m.name].base * POPULARITY[m.name].daypart[dp]);
    const lines = new Map<string, OrderItem>();
    const count = [1, 1, 1, 1, 1, 2, 2, 2, 3, 3][randInt(0, 9)];
    for (let k = 0; k < count; k++) {
      const m = menu[weighted(itemWeights)];
      const qty = rand() < 0.75 ? 1 : 2;
      const have = lines.get(m.name);
      if (have) have.quantity += qty;
      else lines.set(m.name, { name: m.name, quantity: qty, price: m.price });
    }
    const items = [...lines.values()];
    const subtotal = items.reduce((s, it) => s + it.price * it.quantity, 0);
    return {
      id: `ord-${i}`, order_number: 1001 + i, items, status: "delivered", type: types[randInt(0, types.length - 1)],
      total: roundRwf(subtotal * TAX), payment_method: rand() < 0.6 ? "card" : "cash",
      staff_name: STAFF[i % STAFF.length], created_at: new Date(created).toISOString(),
    };
  });

  // 3 live orders so the kitchen screen is alive
  const live = (n: number, status: Order["status"], ageMin: number, table: string, lines: [string, number][]): Order => {
    const items = lines.map(([name, quantity]) => ({ name, quantity, price: menu.find((m) => m.name === name)!.price }));
    return {
      id: `ord-live-${n}`, order_number: 1001 + ORDER_COUNT + n, items, status, type: "dine-in",
      total: roundRwf(items.reduce((s, it) => s + it.price * it.quantity, 0) * TAX), payment_method: "card",
      staff_name: STAFF[n % STAFF.length], table_number: table, created_at: new Date(now - ageMin * 60000).toISOString(),
    };
  };
  orders.push(
    live(0, "new", 1, "T4", [["Wagyu Beef Burger", 2], ["Truffle Fries", 1]]),
    live(1, "cooking", 7, "T7", [["Margherita Pizza", 1], ["Coca Cola", 2]]),
    live(2, "ready", 12, "T2", [["Caesar Salad", 1], ["Chocolate Lava Cake", 2]])
  );

  /* ---- what the recipes used up over 30 days (feeds purchases and stock) ---- */
  const used = new Map<string, number>();
  const recipeOf = new Map(menu.map((m) => [m.name, m.recipe ?? []]));
  for (const o of orders.slice(0, ORDER_COUNT)) {
    for (const it of o.items) for (const line of recipeOf.get(it.name) ?? []) used.set(line.ingredient_id, (used.get(line.ingredient_id) ?? 0) + line.quantity * it.quantity);
  }
  INGREDIENTS.forEach((d, i) => {
    if (d.daily) used.set(`ing-${i}`, d.daily * DAYS);
    if (d.weekly) used.set(`ing-${i}`, (d.weekly * DAYS) / 7);
  });

  /* ---- suppliers ---- */
  const suppliers: Supplier[] = SUPPLIERS.map((name, i) => ({
    id: `sup-${i}`, name, contact: `Contact ${i + 1} - 078 000 01${String(i).padStart(2, "0")}`,
    email: `info@${name.toLowerCase().replace(/[^a-z]/g, "")}.com`,
  }));

  /* ---- purchases: each supplier delivers weekly; prices rose recently; one bulk buy ---- */
  const purchases: Purchase[] = [];
  const bought = new Map<string, number>();
  let pn = 0;
  const bulkTarget = 9; // supplier 1 made a big purchase about 9 days ago

  for (let s = 0; s < SUPPLIERS.length; s++) {
    const deliveryWeekday = (s * 2 + 1) % 7;
    const offsets: number[] = [];
    for (let off = 0; off < DAYS; off++) {
      const at = dayStart(off) + 9 * 3600000;
      if (weekdayOf(at) === deliveryWeekday && at < now) offsets.push(off);
    }
    const mine = INGREDIENTS.map((d, i) => ({ d, id: `ing-${i}` })).filter((x) => x.d.supplier === s);
    const bulkOff = s === 1 ? offsets.reduce((best, o) => (Math.abs(o - bulkTarget) < Math.abs(best - bulkTarget) ? o : best), offsets[0]) : -1;

    for (const off of offsets) {
      const at = dayStart(off) + 9 * 3600000;
      const items: PurchaseItem[] = [];
      for (const { d, id } of mine) {
        const need = ((used.get(id) ?? 0) * 1.05) / offsets.length * (off === bulkOff ? 2.6 : 1);
        if (need <= 0) continue;
        const qty = d.unit === "pieces" || d.unit === "ml" ? Math.ceil(need) : Math.ceil(need * 10) / 10;
        const rise = off <= 12 ? 1 + (PRICE_RISE[d.name] ?? 0) : 1;
        const unitCost = roundRwf(d.cost * RWF * rise * (0.985 + rand() * 0.03));
        items.push({ ingredient_id: id, ingredient_name: d.name, quantity: qty, unit: d.unit, cost_per_unit: unitCost, total_cost: roundRwf(unitCost * qty) });
        bought.set(id, (bought.get(id) ?? 0) + qty);
      }
      if (items.length === 0) continue;
      pn++;
      const pending = off <= 9 || (pn % 7 === 0 && off <= 24);
      purchases.push({
        id: `pur-${pn}`, supplier_id: `sup-${s}`, supplier_name: SUPPLIERS[s], items,
        total_cost: items.reduce((a, b) => a + b.total_cost, 0),
        payment_status: pending ? "pending" : "paid",
        purchase_date: new Date(at).toISOString(), created_at: new Date(at).toISOString(),
      });
    }
  }
  purchases.sort((a, b) => a.purchase_date.localeCompare(b.purchase_date));

  /* ---- ingredients: stock = what we bought - what the recipes used, with a few days of cover left ---- */
  const ingredients: Ingredient[] = INGREDIENTS.map((d, i) => {
    const id = `ing-${i}`;
    const dailyUse = (used.get(id) ?? 0) / DAYS;
    const cover = 3 + (i % 3);
    const target = Math.max(d.threshold * 1.3, dailyUse * cover);
    const net = (bought.get(id) ?? 0) - (used.get(id) ?? 0);
    const stock = net + Math.max(0, target - net);
    const tracking = d.daily ? "daily" : d.weekly ? "weekly" : "recipe";
    return {
      id, name: d.name, unit: d.unit,
      current_stock: d.unit === "pieces" || d.unit === "ml" ? Math.round(stock) : Number(stock.toFixed(1)),
      cost_per_unit: roundRwf(d.cost * RWF), reorder_threshold: d.threshold,
      tracking_type: tracking, daily_usage: d.daily, weekly_usage: d.weekly,
    };
  });

  /* ---- save everything (branch-scoped) ---- */
  const set = (k: string, v: unknown) => localStorage.setItem(scopedKey(k), JSON.stringify(v));
  set("suppliers", suppliers);
  set("ingredients", ingredients);
  set("purchases", purchases);
  set("orders", orders);
  set("menuItems", menu);
  set("fixedCosts", { ...FIXED_COSTS, lastUpdated: new Date().toISOString() });
  set("intelSettings", {
    tolerance_pct: 5, target_margin_pct: 65, open_hour: 8, close_hour: 23,
    cash_on_hand: 4_200_000, cash_updated_at: new Date(now).toISOString(), min_reserve: 2_000_000, payment_terms_days: 14,
  });
  ["inventoryDeductions", "availabilityEvents", "stockCounts"].forEach((k) => localStorage.removeItem(scopedKey(k)));

  const sum = (xs: number[]) => roundRwf(xs.reduce((a, b) => a + b, 0));
  const revenue = sum(orders.map((o) => o.total));
  const spending = sum(purchases.map((p) => p.total_cost));
  const unpaid = sum(purchases.filter((p) => p.payment_status === "pending").map((p) => p.total_cost));

  const manifest = {
    seed: SEED, currency: "RWF",
    counts: { suppliers: suppliers.length, ingredients: ingredients.length, purchases: purchases.length, orders: orders.length, menuItems: menu.length },
    allTime: { revenue, spending, unpaidToSuppliers: unpaid },
  };
  console.log("=== SEED MANIFEST (ground truth, RWF) ===");
  console.log(JSON.stringify(manifest, null, 2));
  localStorage.setItem(scopedKey("seedManifest"), JSON.stringify(manifest));

  alert(
    `Demo data loaded (seed ${SEED})\n\n` +
    `Orders: ${orders.length}\nRevenue (30 days): ${formatRwf(revenue)}\n` +
    `Supplier purchases: ${formatRwf(spending)}\nStill unpaid to suppliers: ${formatRwf(unpaid)}\n\n` +
    `Full manifest in console (F12).`
  );
  window.location.reload();
}

export function clearAllData() {
  if (typeof window === "undefined") return;
  if (!window.confirm("Delete ALL data in THIS BRANCH? This cannot be undone.")) return;
  [
    "orders", "purchases", "ingredients", "suppliers", "menuItems", "fixedCosts", "seedManifest",
    "availabilityEvents", "inventoryDeductions", "stockCounts", "intelSettings",
  ].forEach((k) => localStorage.removeItem(scopedKey(k)));
  alert("All data cleared for this branch.");
  window.location.reload();
}