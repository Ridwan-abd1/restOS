/* Roles, permissions and the activity vocabulary. Pure data and functions: no storage, no React. */

export type Role = "owner" | "manager" | "waiter" | "kitchen";

export type Permission =
  | "pos" | "kitchen" | "menu_status" | "menu_edit" | "inventory" | "delivery"
  | "reports" | "money" | "staff" | "activity" | "settings";

export const ROLES: Role[] = ["owner", "manager", "waiter", "kitchen"];

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner",
  manager: "Manager",
  waiter: "Waiter",
  kitchen: "Kitchen",
};

export const ROLE_BLURB: Record<Role, string> = {
  owner: "Sees everything, including profit and cash, and manages staff and settings.",
  manager: "Runs the day: orders, kitchen, menu, stock, delivery and sales reports. No profit, cash or staff settings.",
  waiter: "Takes orders at the POS. Nothing else.",
  kitchen: "Sees the kitchen display and can mark dishes delayed or 86'd.",
};

export const PERMISSIONS: Record<Permission, { label: string; blurb: string }> = {
  pos: { label: "Take orders", blurb: "POS" },
  kitchen: { label: "Kitchen display", blurb: "See and update orders in the kitchen" },
  menu_status: { label: "86 and delay dishes", blurb: "Menu page: mark a dish delayed or unavailable" },
  menu_edit: { label: "Edit menu and prices", blurb: "Change dishes, prices and recipes" },
  inventory: { label: "Stock and purchases", blurb: "Ingredients, recipes, suppliers, purchases, stock counts" },
  delivery: { label: "Delivery desk", blurb: "Dispatch riders and watch deliveries" },
  reports: { label: "Sales reports", blurb: "Dashboard, intelligence hub and demand patterns" },
  money: { label: "Profit and cash", blurb: "Pricing lab, cash flow and loans" },
  staff: { label: "Manage staff", blurb: "Add staff, change roles, reset PINs" },
  activity: { label: "Activity log", blurb: "See who did what and when" },
  settings: { label: "Settings and data", blurb: "Currency, fixed costs, QR codes, demo data" },
};

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: ["pos", "kitchen", "menu_status", "menu_edit", "inventory", "delivery", "reports", "money", "staff", "activity", "settings"],
  manager: ["pos", "kitchen", "menu_status", "menu_edit", "inventory", "delivery", "reports", "activity"],
  waiter: ["pos"],
  kitchen: ["kitchen", "menu_status"],
};

export const can = (role: Role | null | undefined, p: Permission): boolean =>
  !!role && ROLE_PERMISSIONS[role].includes(p);

const ROUTES: [string, Permission][] = [
  ["/dashboard", "reports"],
  ["/intelligence/demand", "reports"],
  ["/intelligence/pricing", "money"],
  ["/intelligence/shrinkage", "inventory"],
  ["/intelligence/cashflow", "money"],
  ["/intelligence", "reports"],
  ["/pos", "pos"],
  ["/kitchen", "kitchen"],
  ["/menu", "menu_status"],
  ["/recipes", "inventory"],
  ["/ingredients", "inventory"],
  ["/suppliers", "inventory"],
  ["/purchases", "inventory"],
  ["/delivery", "delivery"],
  ["/loans", "money"],
  ["/admin/qr", "settings"],
  ["/admin/data", "settings"],
  ["/settings", "settings"],
  ["/staff", "staff"],
  ["/activity", "activity"],
];

const PUBLIC_PREFIXES = ["/welcome", "/order", "/order-online", "/track", "/driver", "/api"];

export const isPublicPath = (path: string) =>
  path === "/" || PUBLIC_PREFIXES.some((p) => path === p || path.startsWith(p + "/"));

export function routePermission(path: string): Permission | null {
  const hit = ROUTES.filter(([prefix]) => path === prefix || path.startsWith(prefix + "/")).sort(
    (a, b) => b[0].length - a[0].length
  )[0];
  return hit ? hit[1] : null;
}

export const roleHome = (role: Role): string =>
  role === "waiter" ? "/pos" : role === "kitchen" ? "/kitchen" : "/dashboard";

export type ActionGroup = "Security" | "Staff" | "Orders" | "Menu" | "Inventory" | "Money" | "Data";

export const ACTION_GROUPS: ActionGroup[] = ["Security", "Staff", "Orders", "Menu", "Inventory", "Money", "Data"];

export type ActionId =
  | "sign_in" | "sign_out" | "sign_in_failed" | "locked" | "access_denied"
  | "staff_created" | "staff_updated" | "pin_reset"
  | "order_created" | "order_status_changed" | "order_deleted"
  | "item_status_changed" | "price_changed" | "item_created" | "item_updated" | "item_deleted"
  | "ingredient_created" | "ingredient_updated" | "ingredient_deleted" | "cost_updated"
  | "purchase_created" | "purchase_deleted" | "purchase_paid" | "supplier_created" | "supplier_deleted" | "stock_count_saved"
  | "fixed_costs_changed" | "settings_changed"
  | "demo_loaded" | "data_cleared";

export const ACTIONS: Record<ActionId, { label: string; group: ActionGroup; sensitive?: boolean }> = {
  sign_in: { label: "Signed in", group: "Security" },
  sign_out: { label: "Signed out", group: "Security" },
  sign_in_failed: { label: "Wrong PIN", group: "Security", sensitive: true },
  locked: { label: "Account locked", group: "Security", sensitive: true },
  access_denied: { label: "Blocked from a page", group: "Security", sensitive: true },
  staff_created: { label: "Staff account created", group: "Staff", sensitive: true },
  staff_updated: { label: "Staff account changed", group: "Staff", sensitive: true },
  pin_reset: { label: "PIN reset", group: "Staff", sensitive: true },
  order_created: { label: "Order taken", group: "Orders" },
  order_status_changed: { label: "Order status changed", group: "Orders" },
  order_deleted: { label: "Order deleted", group: "Orders", sensitive: true },
  item_status_changed: { label: "Dish availability changed", group: "Menu" },
  price_changed: { label: "Price changed", group: "Menu", sensitive: true },
  item_created: { label: "Dish added", group: "Menu" },
  item_updated: { label: "Dish edited", group: "Menu" },
  item_deleted: { label: "Dish deleted", group: "Menu", sensitive: true },
  ingredient_created: { label: "Ingredient added", group: "Inventory" },
  ingredient_updated: { label: "Ingredient edited", group: "Inventory" },
  ingredient_deleted: { label: "Ingredient deleted", group: "Inventory", sensitive: true },
  cost_updated: { label: "Ingredient cost changed", group: "Money", sensitive: true },
  purchase_created: { label: "Purchase recorded", group: "Inventory" },
  purchase_deleted: { label: "Purchase deleted", group: "Inventory", sensitive: true },
  purchase_paid: { label: "Supplier bill paid", group: "Money" },
  supplier_created: { label: "Supplier added", group: "Inventory" },
  supplier_deleted: { label: "Supplier deleted", group: "Inventory", sensitive: true },
  stock_count_saved: { label: "Stock counted", group: "Inventory" },
  fixed_costs_changed: { label: "Fixed costs changed", group: "Money", sensitive: true },
  settings_changed: { label: "Cash settings changed", group: "Money", sensitive: true },
  demo_loaded: { label: "Demo data loaded", group: "Data", sensitive: true },
  data_cleared: { label: "All data cleared", group: "Data", sensitive: true },
};
/* END OF PERMISSIONS.TS */