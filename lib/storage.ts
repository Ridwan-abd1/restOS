// =====================================================================
// RestoOS storage layer (localStorage)
// ALL MONEY IS STORED IN RWF. See lib/currency.ts for the USD view.
// =====================================================================

// ---------- Types ----------
export interface Supplier {
  id: string;
  name: string;
  contact: string;
  email: string;
}

export interface Ingredient {
  id: string;
  name: string;
  unit: string;
  current_stock: number;
  cost_per_unit: number;
  reorder_threshold: number;
  tracking_type: "recipe" | "daily" | "weekly";
  daily_usage?: number;
  weekly_usage?: number;
}

export interface PurchaseItem {
  ingredient_id: string;
  ingredient_name: string;
  quantity: number;
  unit: string;
  cost_per_unit: number;
  total_cost: number;
}

export interface Purchase {
  id: string;
  supplier_id: string;
  supplier_name: string;
  items: PurchaseItem[];
  total_cost: number;
  payment_status: "paid" | "pending";
  purchase_date: string;
  created_at: string;
}

export interface OrderItem {
  name: string;
  quantity: number;
  price: number;
  notes?: string;
}

export interface InventoryDeduction {
  id: string;
  order_id: string;
  order_number: number;
  menu_item_name: string;
  ingredient_id: string;
  ingredient_name: string;
  /** TOTAL quantity taken out of stock for this menu item in this order (recipe qty x number sold) */
  quantity: number;
  unit: string;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: number;
  items: OrderItem[];
  status: "new" | "cooking" | "ready" | "out_for_delivery" | "delivered";
  type: "dine-in" | "takeaway" | "delivery" | `table-${string}`;
  total: number;
  payment_method?: "cash" | "card" | "momo" | "airtel";
  staff_name?: string;
  customer_name?: string;
  customer_phone?: string;
  delivery_address?: string;
  table_number?: string;
  driver_name?: string;
  delivery_status?: "preparing" | "out_for_delivery" | "delivered";
  created_at: string;
  delivered_at?: string;
  delivery_pin?: string;
}

export interface MenuItem {
  id: number;
  name: string;
  name_ar?: string;
  description_ar?: string;
  category: string;
  price: number;
  image: string;
  status?: "available" | "delayed" | "unavailable";
  prep_time_minutes?: number;
  recipe?: {
    ingredient_id: string;
    quantity: number;
    bulk_amount?: number;
    bulk_yield?: number;
  }[];
  last_status_change?: string;
}

// ---------- Helpers ----------

/** Unique id that cannot collide even if two are made in the same millisecond. */
const makeId = (prefix: string): string =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Round to 4 decimals so stock maths does not drift (0.1 + 0.2 problem). */
const round4 = (n: number): number => Math.round(n * 10000) / 10000;

// Default menu items (seeded on first load). Prices are in RWF.
export const defaultMenuItems: MenuItem[] = [
  { id: 1, name: "Wagyu Beef Burger", category: "Mains", price: 18000, image: "ðŸ”" },
  { id: 2, name: "Truffle Fries", category: "Sides", price: 8500, image: "ðŸŸ" },
  { id: 3, name: "Spicy Tuna Roll", category: "Mains", price: 14000, image: "ðŸ£" },
  { id: 4, name: "Matcha Latte", category: "Drinks", price: 6000, image: "ðŸµ" },
  { id: 5, name: "Chocolate Lava Cake", category: "Desserts", price: 9000, image: "ðŸ°" },
  { id: 6, name: "Caesar Salad", category: "Starters", price: 12000, image: "ðŸ¥—" },
  { id: 7, name: "Margherita Pizza", category: "Mains", price: 16000, image: "ðŸ•" },
  { id: 8, name: "Coca Cola", category: "Drinks", price: 3500, image: "ðŸ¥¤" },
];

// ---------- Storage helper ----------
export const storage = {
  // Suppliers
  getSuppliers: (): Supplier[] => {
    if (typeof window === "undefined") return [];
    let suppliers = localStorage.getItem("suppliers");
    if (!suppliers) {
      const sampleSuppliers: Supplier[] = [
        { id: "sup-1", name: "Fresh Farms Co.", contact: "John Doe - 555-0192", email: "john@freshfarms.com" },
        { id: "sup-2", name: "Premium Meats Ltd.", contact: "Sarah Smith - 555-0193", email: "sarah@premiummeats.com" },
      ];
      localStorage.setItem("suppliers", JSON.stringify(sampleSuppliers));
      suppliers = JSON.stringify(sampleSuppliers);
    }
    return JSON.parse(suppliers);
  },

  saveSupplier: (supplier: Omit<Supplier, "id">): Supplier => {
    if (typeof window === "undefined") return {} as Supplier;
    const suppliers = storage.getSuppliers();
    const newSupplier: Supplier = { ...supplier, id: makeId("sup") };
    suppliers.push(newSupplier);
    localStorage.setItem("suppliers", JSON.stringify(suppliers));
    return newSupplier;
  },

  // Ingredients (cost_per_unit in RWF)
  getIngredients: (): Ingredient[] => {
    if (typeof window === "undefined") return [];
    let ingredients = localStorage.getItem("ingredients");
    if (!ingredients) {
      const sampleIngredients: Ingredient[] = [
        { id: "ing-1", name: "Jasmine Rice", unit: "kg", current_stock: 2.5, cost_per_unit: 2500, reorder_threshold: 5, tracking_type: "recipe" },
        { id: "ing-2", name: "Wagyu Beef Patties", unit: "pieces", current_stock: 20, cost_per_unit: 4000, reorder_threshold: 10, tracking_type: "recipe" },
        { id: "ing-3", name: "Truffle Oil", unit: "liters", current_stock: 1.2, cost_per_unit: 45000, reorder_threshold: 2, tracking_type: "recipe" },
      ];
      localStorage.setItem("ingredients", JSON.stringify(sampleIngredients));
      ingredients = JSON.stringify(sampleIngredients);
    }
    return JSON.parse(ingredients);
  },

  saveIngredient: (ingredient: Omit<Ingredient, "id">): Ingredient => {
    if (typeof window === "undefined") return {} as Ingredient;
    const ingredients = storage.getIngredients();
    const newIngredient: Ingredient = {
      ...ingredient,
      id: makeId("ing"),
      tracking_type: ingredient.tracking_type || "recipe",
    };
    ingredients.push(newIngredient);
    localStorage.setItem("ingredients", JSON.stringify(ingredients));
    return newIngredient;
  },

  updateIngredient: (id: string, updates: Partial<Ingredient>): void => {
    if (typeof window === "undefined") return;
    const ingredients = storage.getIngredients();
    const updated = ingredients.map((i: Ingredient) => (i.id === id ? { ...i, ...updates } : i));
    localStorage.setItem("ingredients", JSON.stringify(updated));
  },

  // Purchases (money in RWF)
  getPurchases: (): Purchase[] => {
    if (typeof window === "undefined") return [];
    const purchases = localStorage.getItem("purchases");
    return purchases ? JSON.parse(purchases) : [];
  },

  savePurchase: (purchase: Omit<Purchase, "id" | "created_at">): Purchase => {
    if (typeof window === "undefined") return {} as Purchase;
    const purchases = storage.getPurchases();
    const newPurchase: Purchase = {
      ...purchase,
      id: makeId("pur"),
      created_at: new Date().toISOString(),
    };
    purchases.push(newPurchase);
    localStorage.setItem("purchases", JSON.stringify(purchases));

    // Update ingredient stock
    const ingredients = storage.getIngredients();
    purchase.items.forEach((item) => {
      const ingredient = ingredients.find((i: Ingredient) => i.id === item.ingredient_id);
      if (ingredient) {
        ingredient.current_stock = round4(ingredient.current_stock + item.quantity);
      }
    });
    localStorage.setItem("ingredients", JSON.stringify(ingredients));

    return newPurchase;
  },

  // Orders (total in RWF)
  getOrders: (): Order[] => {
    if (typeof window === "undefined") return [];
    const orders = localStorage.getItem("orders");
    return orders ? JSON.parse(orders) : [];
  },

  saveOrder: (order: Omit<Order, "id" | "order_number" | "created_at">): Order => {
    if (typeof window === "undefined") return {} as Order;
    const orders = storage.getOrders();
    // Next number = highest existing number + 1 (first order ever is 1001)
    const highest = orders.reduce((max, o) => Math.max(max, o.order_number), 1000);
    const newOrder: Order = {
      ...order,
      id: makeId("ord"),
      order_number: highest + 1,
      delivery_pin: String(Math.floor(1000 + Math.random() * 9000)),
      created_at: new Date().toISOString(),
};
    orders.push(newOrder);
    localStorage.setItem("orders", JSON.stringify(orders));
    return newOrder;
  },

  updateOrder: (id: string, updates: Partial<Order>): void => {
    if (typeof window === "undefined") return;
    const orders = storage.getOrders();
    const updated = orders.map((o: Order) => (o.id === id ? { ...o, ...updates } : o));
    localStorage.setItem("orders", JSON.stringify(updated));
  },

  // Menu Items (price in RWF)
  getMenuItems: (): MenuItem[] => {
    if (typeof window === "undefined") return [];
    let items = localStorage.getItem("menuItems");
    if (!items) {
      localStorage.setItem("menuItems", JSON.stringify(defaultMenuItems));
      items = JSON.stringify(defaultMenuItems);
    }
    return JSON.parse(items);
  },

  saveMenuItem: (item: Omit<MenuItem, "id">): MenuItem => {
    if (typeof window === "undefined") return {} as MenuItem;
    const items = storage.getMenuItems();
    const newItem: MenuItem = {
      ...item,
      id: items.length > 0 ? Math.max(...items.map((i) => i.id)) + 1 : 1,
      recipe: item.recipe || [],
    };
    items.push(newItem);
    localStorage.setItem("menuItems", JSON.stringify(items));
    return newItem;
  },

  updateMenuItem: (id: number, updates: Partial<MenuItem>): void => {
    if (typeof window === "undefined") return;
    const items = storage.getMenuItems();
    const updated = items.map((i: MenuItem) =>
      i.id === id ? { ...i, ...updates, recipe: updates.recipe !== undefined ? updates.recipe : i.recipe } : i
    );
    localStorage.setItem("menuItems", JSON.stringify(updated));
  },

  deleteMenuItem: (id: number): void => {
    if (typeof window === "undefined") return;
    const items = storage.getMenuItems().filter((i: MenuItem) => i.id !== id);
    localStorage.setItem("menuItems", JSON.stringify(items));
  },

  // Delete helpers
  deleteOrder: (id: string): void => {
    if (typeof window === "undefined") return;
    const orders = storage.getOrders().filter((o: Order) => o.id !== id);
    localStorage.setItem("orders", JSON.stringify(orders));
  },

  deletePurchase: (id: string): void => {
    if (typeof window === "undefined") return;
    const purchases = storage.getPurchases().filter((p: Purchase) => p.id !== id);
    localStorage.setItem("purchases", JSON.stringify(purchases));
  },

  deleteSupplier: (id: string): void => {
    if (typeof window === "undefined") return;
    const suppliers = storage.getSuppliers().filter((s: Supplier) => s.id !== id);
    localStorage.setItem("suppliers", JSON.stringify(suppliers));
  },

  deleteIngredient: (id: string): void => {
    if (typeof window === "undefined") return;
    const ingredients = storage.getIngredients().filter((i: Ingredient) => i.id !== id);
    localStorage.setItem("ingredients", JSON.stringify(ingredients));
  },

  // Fixed Costs, MONTHLY, in RWF (for break-even calculations)
  getFixedCosts: (): {
    rent: number;
    labor: number;
    utilities: number;
    insurance: number;
    other: number;
    lastUpdated: string;
  } => {
    const empty = { rent: 0, labor: 0, utilities: 0, insurance: 0, other: 0, lastUpdated: "" };
    if (typeof window === "undefined") return empty;
    const costs = localStorage.getItem("fixedCosts");
    return costs ? JSON.parse(costs) : empty;
  },

  saveFixedCosts: (costs: {
    rent: number;
    labor: number;
    utilities: number;
    insurance: number;
    other: number;
  }): void => {
    if (typeof window === "undefined") return;
    const withTimestamp = { ...costs, lastUpdated: new Date().toISOString() };
    localStorage.setItem("fixedCosts", JSON.stringify(withTimestamp));
  },

  // Inventory Deductions: the foundation for shrinkage detection
  getDeductions: (): InventoryDeduction[] => {
    if (typeof window === "undefined") return [];
    const raw = localStorage.getItem("inventoryDeductions");
    return raw ? JSON.parse(raw) : [];
  },

  deductInventoryForOrder: (
    order: Order
  ): {
    deducted: InventoryDeduction[];
    skipped: string[];
  } => {
    if (typeof window === "undefined") return { deducted: [], skipped: [] };

    const menuItems = storage.getMenuItems();
    const ingredients = storage.getIngredients();
    const existingDeductions = storage.getDeductions();
    const newDeductions: InventoryDeduction[] = [];
    const skipped: string[] = [];

    // Total usage per ingredient across all items in this order,
    // plus which menu item caused each part of it.
    const usageMap = new Map<
      string,
      {
        totalQty: number;
        unit: string;
        lines: { menuItemName: string; quantity: number }[];
      }
    >();

    order.items.forEach((orderItem) => {
      const menuItem = menuItems.find((m) => m.name === orderItem.name);
      if (!menuItem) {
        skipped.push(`${orderItem.name}: menu item not found`);
        return;
      }
      if (!menuItem.recipe || menuItem.recipe.length === 0) {
        skipped.push(`${orderItem.name}: no recipe mapped`);
        return;
      }

      menuItem.recipe.forEach((recipeLine) => {
        const ingredient = ingredients.find((i) => i.id === recipeLine.ingredient_id);
        if (!ingredient) {
          skipped.push(`${orderItem.name}: ingredient ${recipeLine.ingredient_id} not found`);
          return;
        }

        // Daily/weekly-tracked ingredients are not deducted per dish
        if (ingredient.tracking_type !== "recipe") return;

        // Recipe quantity x number of this dish sold in the order
        const lineQty = recipeLine.quantity * orderItem.quantity;
        const existing = usageMap.get(recipeLine.ingredient_id);

        if (existing) {
          existing.totalQty += lineQty;
          existing.lines.push({ menuItemName: orderItem.name, quantity: lineQty });
        } else {
          usageMap.set(recipeLine.ingredient_id, {
            totalQty: lineQty,
            unit: ingredient.unit,
            lines: [{ menuItemName: orderItem.name, quantity: lineQty }],
          });
        }
      });
    });

    // Apply deductions to inventory
    const updatedIngredients = ingredients.map((ing) => {
      const usage = usageMap.get(ing.id);
      if (!usage) return ing;

      usage.lines.forEach((line) => {
        newDeductions.push({
          id: makeId("ded"),
          order_id: order.id,
          order_number: order.order_number,
          menu_item_name: line.menuItemName,
          ingredient_id: ing.id,
          ingredient_name: ing.name,
          quantity: round4(line.quantity),
          unit: ing.unit,
          created_at: new Date().toISOString(),
        });
      });

      return { ...ing, current_stock: round4(ing.current_stock - usage.totalQty) };
    });

    localStorage.setItem("ingredients", JSON.stringify(updatedIngredients));
    localStorage.setItem(
      "inventoryDeductions",
      JSON.stringify([...existingDeductions, ...newDeductions].slice(-5000))
    );

    window.dispatchEvent(new Event("inventoryChange"));

    return { deducted: newDeductions, skipped };
  },

  setMenuItemStatus: (
    id: number,
    status: "available" | "delayed" | "unavailable",
    opts?: {
      channel?: "manager" | "pos" | "kitchen" | "auto";
      staff_name?: string;
      prep_time_minutes?: number;
    }
  ): void => {
    if (typeof window === "undefined") return;

    const items = storage.getMenuItems();
    const target = items.find((i) => i.id === id);
    if (!target) return;
    if ((target.status ?? "available") === status) return; // no-op

    const timestamp = new Date().toISOString();

    const updated = items.map((i) =>
      i.id === id
        ? {
            ...i,
            status,
            prep_time_minutes: status === "delayed" ? opts?.prep_time_minutes : undefined,
            last_status_change: timestamp,
          }
        : i
    );
    localStorage.setItem("menuItems", JSON.stringify(updated));
    window.dispatchEvent(new Event("availabilityChange"));
  },

  // Real COGS (Cost of Goods Sold) per menu item, in RWF
  calculateItemCost: (menuItem: MenuItem): number => {
    if (!menuItem.recipe || menuItem.recipe.length === 0) return 0;

    const ingredients = storage.getIngredients();
    let totalCost = 0;

    menuItem.recipe.forEach((recipeLine) => {
      const ingredient = ingredients.find((i) => i.id === recipeLine.ingredient_id);
      if (ingredient) {
        totalCost += recipeLine.quantity * ingredient.cost_per_unit;
      }
    });

    return Number(totalCost.toFixed(2));
  },

  // Profitability for all menu items
  calculateMenuProfitability: () => {
    const menuItems = storage.getMenuItems();
    const orders = storage.getOrders();

    return menuItems.map((item) => {
      const cost = storage.calculateItemCost(item);
      const profit = item.price - cost;
      const margin = item.price > 0 ? (profit / item.price) * 100 : 0;

      // Count how many times this item was sold
      const soldCount = orders.reduce((sum, order) => {
        return (
          sum +
          order.items
            .filter((oi) => oi.name === item.name)
            .reduce((s, oi) => s + oi.quantity, 0)
        );
      }, 0);

      const totalRevenue = soldCount * item.price;
      const totalProfit = soldCount * profit;

      return {
        item,
        cost,
        profit,
        margin,
        soldCount,
        totalRevenue,
        totalProfit,
      };
    });
  },
};
