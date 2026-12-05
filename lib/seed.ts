import type { Supplier, Ingredient, Purchase, Order, MenuItem } from "./storage";
import { formatRwf } from "./currency";

const SEED = 20261130;
const DAYS = 30;
const ORDER_COUNT = 400;
const PURCHASE_COUNT = 150;

/**
 * All demo money is in RWF. The numbers below were tuned in a 1-unit scale,
 * so every price and cost is multiplied by this to keep every margin identical.
 */
const RWF_SCALE = 1000;

/** Deterministic PRNG — same seed, same sequence, every run. */
function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STAFF_NAMES = ["Sarah M.", "Ahmed K.", "John D.", "Maria G.", "David L.", "Emma W.", "James T.", "Lisa R."];

const SUPPLIER_NAMES = [
  "Fresh Farms Co.", "Premium Meats Ltd.", "Dairy Direct", "Spice World", "Veggie Co.",
  "Beverage Plus", "Seafood Express", "Bakery Supplies", "Coffee Roasters", "Eco Packaging",
];

// cost = base cost per unit (multiplied by RWF_SCALE when loaded)
const INGREDIENTS_DB = [
  { name: "Wagyu Beef Patties", unit: "pieces", cost: 4.5, threshold: 20 },
  { name: "Regular Beef", unit: "kg", cost: 12.0, threshold: 5 },
  { name: "Chicken Breast", unit: "kg", cost: 8.5, threshold: 5 },
  { name: "Jasmine Rice", unit: "kg", cost: 2.5, threshold: 10 },
  { name: "Truffle Oil", unit: "liters", cost: 45.0, threshold: 2 },
  { name: "Olive Oil", unit: "liters", cost: 15.0, threshold: 3 },
  { name: "Fresh Tomatoes", unit: "kg", cost: 3.0, threshold: 5 },
  { name: "Onions", unit: "kg", cost: 1.5, threshold: 5 },
  { name: "Garlic", unit: "kg", cost: 6.0, threshold: 2 },
  { name: "Burger Buns", unit: "pieces", cost: 0.8, threshold: 30 },
  { name: "Cheddar Cheese", unit: "kg", cost: 10.0, threshold: 3 },
  { name: "Mozzarella", unit: "kg", cost: 12.0, threshold: 3 },
  { name: "Fresh Lettuce", unit: "kg", cost: 4.0, threshold: 3 },
  { name: "Potatoes", unit: "kg", cost: 2.0, threshold: 10 },
  { name: "French Fries (Frozen)", unit: "boxes", cost: 15.0, threshold: 5 },
  { name: "Espresso Beans", unit: "kg", cost: 25.0, threshold: 3 },
  { name: "Whole Milk", unit: "liters", cost: 1.2, threshold: 10 },
  { name: "Oat Milk", unit: "liters", cost: 2.5, threshold: 5 },
  { name: "Sugar", unit: "kg", cost: 1.0, threshold: 5 },
  { name: "Salt & Pepper", unit: "kg", cost: 3.0, threshold: 2 },
  { name: "Soy Sauce", unit: "liters", cost: 4.0, threshold: 2 },
  { name: "Sushi Rice", unit: "kg", cost: 3.5, threshold: 5 },
  { name: "Fresh Salmon", unit: "kg", cost: 22.0, threshold: 3 },
  { name: "Tuna", unit: "kg", cost: 28.0, threshold: 2 },
  { name: "Chocolate", unit: "kg", cost: 8.0, threshold: 3 },
  { name: "Vanilla Extract", unit: "ml", cost: 0.5, threshold: 100 },
  { name: "Flour", unit: "kg", cost: 1.2, threshold: 10 },
  { name: "Butter", unit: "kg", cost: 6.0, threshold: 3 },
  { name: "Eggs", unit: "pieces", cost: 0.3, threshold: 30 },
  { name: "Takeout Boxes", unit: "pieces", cost: 0.4, threshold: 100 },
];

const MENU_ITEMS: MenuItem[] = [
  {
    id: 1, name: "Wagyu Beef Burger", category: "Mains", price: 18 * RWF_SCALE, image: "🍔",
    recipe: [
      { ingredient_id: "ing-0", quantity: 1, bulk_amount: 1, bulk_yield: 1 }, // Wagyu Beef Patties
      { ingredient_id: "ing-9", quantity: 1, bulk_amount: 1, bulk_yield: 1 }, // Burger Buns
      { ingredient_id: "ing-10", quantity: 0.05, bulk_amount: 1, bulk_yield: 20 }, // Cheddar Cheese
    ],
  },
  {
    id: 2, name: "Truffle Fries", category: "Sides", price: 8.5 * RWF_SCALE, image: "🍟",
    recipe: [
      { ingredient_id: "ing-14", quantity: 0.2, bulk_amount: 1, bulk_yield: 5 }, // French Fries
      { ingredient_id: "ing-4", quantity: 0.01, bulk_amount: 1, bulk_yield: 100 }, // Truffle Oil
    ],
  },
  {
    id: 3, name: "Spicy Tuna Roll", category: "Starters", price: 14 * RWF_SCALE, image: "🍣",
    recipe: [
      { ingredient_id: "ing-23", quantity: 0.15, bulk_amount: 1, bulk_yield: 6 }, // Tuna
      { ingredient_id: "ing-21", quantity: 0.1, bulk_amount: 1, bulk_yield: 10 }, // Sushi Rice
    ],
  },
  {
    id: 4, name: "Matcha Latte", category: "Drinks", price: 6 * RWF_SCALE, image: "🍵",
    recipe: [], // Beverage, no recipe mapped for simplicity
  },
  {
    id: 5, name: "Chocolate Lava Cake", category: "Desserts", price: 9 * RWF_SCALE, image: "🍫",
    recipe: [
      { ingredient_id: "ing-24", quantity: 0.1, bulk_amount: 1, bulk_yield: 10 }, // Chocolate
      { ingredient_id: "ing-28", quantity: 1, bulk_amount: 1, bulk_yield: 1 }, // Eggs
    ],
  },
  {
    id: 6, name: "Caesar Salad", category: "Starters", price: 12 * RWF_SCALE, image: "🥗",
    recipe: [
      { ingredient_id: "ing-12", quantity: 0.2, bulk_amount: 1, bulk_yield: 5 }, // Fresh Lettuce
      { ingredient_id: "ing-6", quantity: 0.1, bulk_amount: 1, bulk_yield: 10 }, // Fresh Tomatoes
    ],
  },
  {
    id: 7, name: "Margherita Pizza", category: "Mains", price: 16 * RWF_SCALE, image: "🍕",
    recipe: [
      { ingredient_id: "ing-26", quantity: 0.2, bulk_amount: 1, bulk_yield: 5 }, // Flour
      { ingredient_id: "ing-11", quantity: 0.1, bulk_amount: 1, bulk_yield: 10 }, // Mozzarella
      { ingredient_id: "ing-6", quantity: 0.1, bulk_amount: 1, bulk_yield: 10 }, // Fresh Tomatoes
    ],
  },
  {
    id: 8, name: "Coca Cola", category: "Drinks", price: 3.5 * RWF_SCALE, image: "🥤",
    recipe: [],
  },
];

/** Monthly fixed costs for the demo restaurant, in RWF. */
const DEMO_FIXED_COSTS = {
  rent: 3_200_000,
  labor: 8_000_000,
  utilities: 1_200_000,
  insurance: 500_000,
  other: 900_000,
};

const roundRwf = (n: number) => Math.round(n);

export function generateDemoData() {
  if (typeof window === "undefined") return;

  const ok = window.confirm(
    "Load FIXED demo data?\n\nThis overwrites all current data.\nSame seed = identical numbers every time."
  );
  if (!ok) return;

  const rand = mulberry32(SEED);
  const pick = <T,>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
  const randInt = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;

  const anchor = new Date();
  anchor.setHours(0, 0, 0, 0);

  const dateForDayOffset = (offset: number) => {
    const d = new Date(anchor);
    d.setDate(d.getDate() - offset);
    d.setHours(randInt(8, 21), randInt(0, 59), 0, 0);
    return d;
  };

  // 1. Suppliers — 10
  const suppliers: Supplier[] = SUPPLIER_NAMES.map((name, i) => ({
    id: `sup-${i}`,
    name,
    contact: `Contact ${i + 1} - 555-01${String(i).padStart(2, "0")}`,
    email: `info@${name.toLowerCase().replace(/[^a-z]/g, "")}.com`,
  }));

  // 2. Ingredients — 30, with tracking types
  const ingredients: Ingredient[] = INGREDIENTS_DB.map((ing, i) => {
    const base = ing.unit === "pieces" ? 100 : ing.unit === "liters" || ing.unit === "ml" ? 20 : 30;

    let factor = 1;
    if (ing.name.includes("Beef") || ing.name.includes("Salmon") || ing.name.includes("Truffle")) {
      factor = 0.65; // 35% shrinkage
    } else if (ing.name.includes("Rice") || ing.name.includes("Oil")) {
      factor = 0.85; // 15% shrinkage
    }

    // Onions, Garlic, Salt & Pepper are daily; Olive Oil is weekly
    let tracking_type: "recipe" | "daily" | "weekly" = "recipe";
    let daily_usage: number | undefined = undefined;
    let weekly_usage: number | undefined = undefined;

    if (ing.name === "Onions" || ing.name === "Garlic" || ing.name === "Salt & Pepper") {
      tracking_type = "daily";
      daily_usage = ing.unit === "kg" ? 2 : 0.5;
    } else if (ing.name === "Olive Oil") {
      tracking_type = "weekly";
      weekly_usage = 5;
    }

    return {
      id: `ing-${i}`,
      name: ing.name,
      unit: ing.unit,
      current_stock: Number((base * factor).toFixed(1)),
      cost_per_unit: roundRwf(ing.cost * RWF_SCALE),
      reorder_threshold: ing.threshold,
      tracking_type,
      daily_usage,
      weekly_usage,
    };
  });

  // 3. Purchases — 150, exactly 5 per day
  const purchases: Purchase[] = [];
  for (let i = 0; i < PURCHASE_COUNT; i++) {
    const supplier = suppliers[i % suppliers.length];
    const itemCount = (i % 4) + 1;
    const when = dateForDayOffset(i % DAYS);
    const items = [];
    let total = 0;

    for (let j = 0; j < itemCount; j++) {
      const ing = ingredients[(i * 7 + j) % ingredients.length];
      // Smaller purchase sizes than the first version of this seed, which had food cost
      // near 76% of sales. These land near a believable 35-40%.
      const qty = ing.unit === "pieces" ? randInt(5, 27) : Number((rand() * 4.6 + 0.5).toFixed(1));
      const lineCost = roundRwf(ing.cost_per_unit * qty);
      total += lineCost;
      items.push({
        ingredient_id: ing.id,
        ingredient_name: ing.name,
        quantity: qty,
        unit: ing.unit,
        cost_per_unit: ing.cost_per_unit,
        total_cost: lineCost,
      });
    }

    purchases.push({
      id: `pur-${i}`,
      supplier_id: supplier.id,
      supplier_name: supplier.name,
      items,
      total_cost: roundRwf(total),
      payment_status: i % 5 === 0 ? "pending" : "paid",
      purchase_date: when.toISOString(),
      created_at: when.toISOString(),
    });
  }

  // 4. Orders — 400 finished orders, round-robin across 30 days.
  //    Past orders are "delivered" so they do NOT clutter the kitchen screen.
  const types: Array<Order["type"]> = ["dine-in", "dine-in", "dine-in", "takeaway", "delivery"];
  const orders: Order[] = [];

  for (let i = 0; i < ORDER_COUNT; i++) {
    const itemCount = (i % 5) + 1;
    const when = dateForDayOffset(i % DAYS);
    const items = [];
    let subtotal = 0;

    for (let j = 0; j < itemCount; j++) {
      const menu = pick(MENU_ITEMS);
      const qty = randInt(1, 3);
      subtotal += menu.price * qty;
      items.push({ name: menu.name, quantity: qty, price: menu.price });
    }

    orders.push({
      id: `ord-${i}`,
      order_number: 1000 + i,
      items,
      status: "delivered",
      type: types[i % types.length],
      total: roundRwf(subtotal * 1.1),
      payment_method: rand() > 0.4 ? "card" : "cash",
      staff_name: STAFF_NAMES[i % STAFF_NAMES.length],
      created_at: when.toISOString(),
    });
  }

  // 5. Three LIVE orders so the kitchen screen is alive in the demo
  const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
  const byName = (name: string) => MENU_ITEMS.find((m) => m.name === name)!;
  const liveOrder = (
    n: number,
    status: Order["status"],
    ageMin: number,
    table: string,
    lines: Array<[string, number]>
  ): Order => {
    const items = lines.map(([name, quantity]) => ({ name, quantity, price: byName(name).price }));
    const subtotal = items.reduce((s, it) => s + it.price * it.quantity, 0);
    return {
      id: `ord-live-${n}`,
      order_number: 1000 + ORDER_COUNT + n,
      items,
      status,
      type: "dine-in",
      total: roundRwf(subtotal * 1.1),
      payment_method: "card",
      staff_name: STAFF_NAMES[n % STAFF_NAMES.length],
      table_number: table,
      created_at: minutesAgo(ageMin),
    };
  };

  orders.push(
    liveOrder(0, "new", 1, "T4", [["Wagyu Beef Burger", 2], ["Truffle Fries", 1]]),
    liveOrder(1, "cooking", 7, "T7", [["Margherita Pizza", 1], ["Coca Cola", 2]]),
    liveOrder(2, "ready", 12, "T2", [["Caesar Salad", 1], ["Chocolate Lava Cake", 2]])
  );

  // Save ALL data to localStorage
  localStorage.setItem("suppliers", JSON.stringify(suppliers));
  localStorage.setItem("ingredients", JSON.stringify(ingredients));
  localStorage.setItem("purchases", JSON.stringify(purchases));
  localStorage.setItem("orders", JSON.stringify(orders));
  localStorage.setItem("menuItems", JSON.stringify(MENU_ITEMS));
  localStorage.setItem(
    "fixedCosts",
    JSON.stringify({ ...DEMO_FIXED_COSTS, lastUpdated: new Date().toISOString() })
  );
  // Old audit trails from a previous data set would not match this one
  localStorage.removeItem("inventoryDeductions");
  localStorage.removeItem("availabilityEvents");

  // ---- Manifest: ground truth to compare the dashboard against ----
  const sum = (arr: number[]) => roundRwf(arr.reduce((a, b) => a + b, 0));
  const totalRevenue = sum(orders.map((o) => o.total));
  const totalSpending = sum(purchases.map((p) => p.total_cost));

  const inLastDays = (iso: string, days: number) => {
    const cutoff = new Date(anchor);
    cutoff.setDate(cutoff.getDate() - (days - 1));
    return new Date(iso) >= cutoff;
  };

  const todayOrders = orders.filter((o) => inLastDays(o.created_at, 1));
  const todayPurchases = purchases.filter((p) => inLastDays(p.purchase_date, 1));
  const weekOrders = orders.filter((o) => inLastDays(o.created_at, 7));
  const weekPurchases = purchases.filter((p) => inLastDays(p.purchase_date, 7));

  const manifest = {
    seed: SEED,
    currency: "RWF",
    counts: {
      suppliers: suppliers.length,
      ingredients: ingredients.length,
      purchases: purchases.length,
      orders: orders.length,
      menuItems: MENU_ITEMS.length,
    },
    allTime: {
      revenue: totalRevenue,
      spending: totalSpending,
      profit: roundRwf(totalRevenue - totalSpending),
      foodCostPct: totalRevenue ? Number(((totalSpending / totalRevenue) * 100).toFixed(1)) : 0,
    },
    today: {
      orders: todayOrders.length,
      revenue: sum(todayOrders.map((o) => o.total)),
      purchases: todayPurchases.length,
      spending: sum(todayPurchases.map((p) => p.total_cost)),
    },
    last7Days: {
      orders: weekOrders.length,
      revenue: sum(weekOrders.map((o) => o.total)),
      purchases: weekPurchases.length,
      spending: sum(weekPurchases.map((p) => p.total_cost)),
    },
  };

  console.log("=== SEED MANIFEST (ground truth, RWF) ===");
  console.log(JSON.stringify(manifest, null, 2));
  localStorage.setItem("seedManifest", JSON.stringify(manifest));

  alert(
    `Fixed demo data loaded (seed ${SEED})\n\n` +
      `ALL TIME\n` +
      `  Orders: ${manifest.counts.orders}\n` +
      `  Revenue: ${formatRwf(totalRevenue)}\n` +
      `  Spending: ${formatRwf(totalSpending)}\n` +
      `  Profit: ${formatRwf(manifest.allTime.profit)}\n` +
      `  Food cost: ${manifest.allTime.foodCostPct}%\n\n` +
      `TODAY\n` +
      `  Orders: ${manifest.today.orders}  Revenue: ${formatRwf(manifest.today.revenue)}\n` +
      `  Purchases: ${manifest.today.purchases}  Spending: ${formatRwf(manifest.today.spending)}\n\n` +
      `Full manifest in console (F12).`
  );

  window.location.reload();
}

export function clearAllData() {
  if (typeof window === "undefined") return;
  if (!window.confirm("Delete ALL data? This cannot be undone.")) return;

  [
    "orders",
    "purchases",
    "ingredients",
    "suppliers",
    "menuItems",
    "fixedCosts",
    "seedManifest",
    "availabilityEvents",
    "inventoryDeductions",
  ].forEach((k) => localStorage.removeItem(k));

  alert("All data cleared.");
  window.location.reload();
}
