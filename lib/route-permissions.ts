import type { Permission } from "@/lib/staff/permissions";

// ─────────────────────────────────────────────────────────────
// Route → Permission map. This is the ONLY place route access
// is defined. Navbar and AccessGuard both read from here.
// ─────────────────────────────────────────────────────────────

export const ROUTE_PERMISSIONS: Record<string, Permission> = {
  "/dashboard": "reports",
  "/pos": "pos",
  "/kitchen": "kitchen",
  "/menu": "menu_edit",
  "/recipes": "inventory",
  "/ingredients": "inventory",
  "/suppliers": "inventory",
  "/purchases": "inventory",
  "/loans": "money",
  "/orders": "reports",
  "/delivery": "delivery",
  "/intelligence": "reports",
  "/intelligence/demand": "reports",
  "/intelligence/pricing": "money",
  "/intelligence/shrinkage": "inventory",
  "/intelligence/cashflow": "money",
  "/intelligence/profitability": "reports",
  "/intelligence/analytics": "reports",
  "/staff": "staff",
  "/activity": "activity",
  "/settings": "settings",
  "/admin/qr": "settings",
  "/admin/data": "settings",
};

// Customer-facing routes. No auth, no admin UI, ever.
const PUBLIC_PREFIXES = ["/welcome", "/order", "/order-online", "/track", "/driver"];

export function isPublicPath(pathname: string): boolean {
  if (pathname === "/") return true;
  return PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export function requiredPermissionFor(pathname: string): Permission | null {
  if (ROUTE_PERMISSIONS[pathname]) return ROUTE_PERMISSIONS[pathname];
  // Longest-prefix match for nested routes (e.g. /purchases/history)
  const match = Object.keys(ROUTE_PERMISSIONS)
    .filter((r) => pathname.startsWith(r + "/"))
    .sort((a, b) => b.length - a.length)[0];
  return match ? ROUTE_PERMISSIONS[match] : null;
}