import { supabase } from "@/lib/supabase";

// ═══════════════════════════════════════════════════════════
// FRESH DEMO DATA (prices in RWF)
// ═══════════════════════════════════════════════════════════

const MENU_SEED = [
  { name: "Beef Brochette", category: "Mains", price: 8000, image: "🍢", status: "available", recipe: [{ ingredient_id: "ing-beef", quantity: 0.3 }, { ingredient_id: "ing-onions", quantity: 0.1 }] },
  { name: "Isombe", category: "Mains", price: 5000, image: "🥬", status: "available", recipe: [] },
  { name: "Pilau", category: "Mains", price: 6000, image: "🍚", status: "available", recipe: [{ ingredient_id: "ing-rice", quantity: 0.25 }, { ingredient_id: "ing-beef", quantity: 0.15 }] },
  { name: "Grilled Chicken", category: "Mains", price: 12000, image: "🍗", status: "available", recipe: [{ ingredient_id: "ing-chicken", quantity: 0.5 }] },
  { name: "Grilled Fish (Mukeke)", category: "Mains", price: 10000, image: "🐟", status: "available", recipe: [{ ingredient_id: "ing-fish", quantity: 0.6 }] },
  { name: "Bugali & Beans", category: "Mains", price: 3500, image: "🫘", status: "available", recipe: [{ ingredient_id: "ing-beans", quantity: 0.3 }, { ingredient_id: "ing-flour", quantity: 0.2 }] },
  { name: "Fried Plantains", category: "Sides", price: 2500, image: "🍌", status: "available", recipe: [{ ingredient_id: "ing-plantains", quantity: 0.4 }] },
  { name: "Chips", category: "Sides", price: 3000, image: "🍟", status: "available", recipe: [] },
  { name: "Samosa", category: "Starters", price: 1500, image: "🥟", status: "available", recipe: [] },
  { name: "Spring Rolls", category: "Starters", price: 2000, image: "🌯", status: "available", recipe: [] },
  { name: "Ikivuguto", category: "Desserts", price: 2000, image: "🥛", status: "available", recipe: [] },
  { name: "Banana Cake", category: "Desserts", price: 3000, image: "🍰", status: "available", recipe: [] },
  { name: "Primus Beer", category: "Drinks", price: 1500, image: "🍺", status: "available", recipe: [] },
  { name: "Mango Juice", category: "Drinks", price: 2000, image: "🥭", status: "available", recipe: [] },
];

// Two ingredients seeded LOW on purpose so the dashboard shows a Low Stock alert
const INGREDIENTS_SEED = [
  { id: "ing-beef", name: "Beef", unit: "kg", current_stock: 25, reorder_threshold: 10, cost_per_unit: 7000 },
  { id: "ing-chicken", name: "Chicken", unit: "kg", current_stock: 18, reorder_threshold: 8, cost_per_unit: 5500 },
  { id: "ing-fish", name: "Fish (Mukeke)", unit: "kg", current_stock: 6, reorder_threshold: 8, cost_per_unit: 8000 },
  { id: "ing-rice", name: "Rice", unit: "kg", current_stock: 40, reorder_threshold: 15, cost_per_unit: 1200 },
  { id: "ing-beans", name: "Beans", unit: "kg", current_stock: 30, reorder_threshold: 12, cost_per_unit: 900 },
  { id: "ing-tomatoes", name: "Tomatoes", unit: "kg", current_stock: 4, reorder_threshold: 10, cost_per_unit: 1000 },
  { id: "ing-onions", name: "Onions", unit: "kg", current_stock: 20, reorder_threshold: 8, cost_per_unit: 800 },
  { id: "ing-oil", name: "Cooking Oil", unit: "L", current_stock: 15, reorder_threshold: 10, cost_per_unit: 3000 },
  { id: "ing-plantains", name: "Plantains", unit: "kg", current_stock: 22, reorder_threshold: 10, cost_per_unit: 700 },
  { id: "ing-flour", name: "Flour", unit: "kg", current_stock: 28, reorder_threshold: 12, cost_per_unit: 1100 },
];

const SUPPLIERS_SEED = [
  { id: "sup-kigali-fresh", name: "Kigali Fresh Market", contact: "Aline Uwase", phone: "0788111222", email: "aline@kigalifresh.rw" },
  { id: "sup-nyabugogo", name: "Nyabugogo Wholesale", contact: "Jean Bosco", phone: "0788333444", email: "jbosco@nyabugogo.rw" },
  { id: "sup-mountain", name: "Mountain Fresh Veg", contact: "Claudine Mukamana", phone: "0788555666", email: "claudine@mountainveg.rw" },
];

// Demo orders spread over the last 7 days so the dashboard isn't empty
function buildDemoOrders() {
  const now = Date.now();
  const day = 86400000;
  const mk = (
    i: number,
    daysAgo: number,
    type: string,
    items: { name: string; quantity: number; price: number }[],
    payment: "cash" | "card"
  ) => ({
    id: `demo-order-${i}`,
    order_number: 1000 + i,
    items,
    status: "completed",
    type,
    total: items.reduce((s, it) => s + it.price * it.quantity, 0),
    payment_method: payment,
    created_at: new Date(now - daysAgo * day - (i % 5) * 3600000).toISOString(),
  });

  return [
    mk(1, 0, "dine-in", [{ name: "Beef Brochette", quantity: 2, price: 8000 }, { name: "Primus Beer", quantity: 2, price: 1500 }], "cash"),
    mk(2, 0, "takeaway", [{ name: "Pilau", quantity: 1, price: 6000 }, { name: "Mango Juice", quantity: 1, price: 2000 }], "card"),
    mk(3, 1, "dine-in", [{ name: "Grilled Chicken", quantity: 1, price: 12000 }, { name: "Chips", quantity: 1, price: 3000 }], "cash"),
    mk(4, 2, "dine-in", [{ name: "Grilled Fish (Mukeke)", quantity: 2, price: 10000 }, { name: "Fried Plantains", quantity: 1, price: 2500 }], "card"),
    mk(5, 3, "takeaway", [{ name: "Samosa", quantity: 4, price: 1500 }, { name: "Mango Juice", quantity: 2, price: 2000 }], "cash"),
    mk(6, 4, "dine-in", [{ name: "Isombe", quantity: 2, price: 5000 }, { name: "Bugali & Beans", quantity: 1, price: 3500 }], "cash"),
    mk(7, 5, "dine-in", [{ name: "Beef Brochette", quantity: 3, price: 8000 }, { name: "Primus Beer", quantity: 3, price: 1500 }], "card"),
    mk(8, 6, "takeaway", [{ name: "Banana Cake", quantity: 2, price: 3000 }, { name: "Ikivuguto", quantity: 2, price: 2000 }], "cash"),
  ];
}

// ═══════════════════════════════════════════════════════════
// ACTIONS
// ═══════════════════════════════════════════════════════════

// Delete order respects foreign-key dependencies
const TABLES_IN_DELETE_ORDER = [
  "delivery_locations",
  "deliveries",
  "purchases",
  "orders",
  "loans",
  "riders",
  "menu_items",
  "ingredients",
  "suppliers",
];

export async function deleteAllSupabaseData() {
  for (const table of TABLES_IN_DELETE_ORDER) {
    const { error } = await supabase
      .from(table)
      .delete()
      .not("id", "is", null); // works for BOTH bigint and text ids

    if (error) {
      console.warn(`Could not clear ${table}: ${error.message}`);
    }
  }
}

export async function loadDemoData() {
  // Wipe first so clicking twice never duplicates
  await deleteAllSupabaseData();

  const { error: menuErr } = await supabase.from("menu_items").insert(MENU_SEED);
  if (menuErr) throw new Error(`Menu seed failed: ${menuErr.message}`);

  const { error: ingErr } = await supabase.from("ingredients").insert(INGREDIENTS_SEED);
  if (ingErr) throw new Error(`Ingredients seed failed: ${ingErr.message}`);

  const { error: supErr } = await supabase.from("suppliers").insert(SUPPLIERS_SEED);
  if (supErr) throw new Error(`Suppliers seed failed: ${supErr.message}`);

  const { error: ordErr } = await supabase.from("orders").insert(buildDemoOrders());
  if (ordErr) throw new Error(`Orders seed failed: ${ordErr.message}`);
}

export function clearLocalStorage() {
  if (typeof window !== "undefined") {
    localStorage.clear();
  }
}