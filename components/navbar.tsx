"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  ChefHat,
  ChevronDown,
  Menu as MenuIcon,
  Package,
  QrCode,
  Receipt,
  Settings,
  ShoppingBag,
  Store,
  TrendingDown,
  TrendingUp,
  Truck,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/lib/use-currency";
import { exchangeRateLabel } from "@/lib/currency";

type IconType = typeof ShoppingBag;

type NavItem = {
  href: string;
  label: string;
  icon: IconType;
  /** Set to false until the page exists. Hidden items never show. */
  ready?: boolean;
};

type NavGroup = { label: string; icon: IconType; items: NavItem[] };
const primary: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { href: "/pos", label: "POS", icon: ShoppingBag },
  { href: "/kitchen", label: "Kitchen", icon: ChefHat },
  { href: "/delivery", label: "Delivery", icon: Truck },
  { href: "/menu", label: "Menu", icon: UtensilsCrossed },
  { href: "/admin/qr", label: "QR Codes", icon: QrCode }, // <-- Added here
];

const groups: NavGroup[] = [
  {
    label: "Manage",
    icon: Package,
    items: [
      { href: "/recipes", label: "Recipes", icon: BookOpen },
      { href: "/ingredients", label: "Ingredients", icon: Package },
      { href: "/suppliers", label: "Suppliers", icon: Store },
      { href: "/purchases", label: "Purchases", icon: Receipt },
    ],
  },
  {
    label: "Insights",
    icon: TrendingUp,
    items: [
      { href: "/profitability", label: "Profitability", icon: TrendingUp },
      { href: "/analytics", label: "Analytics", icon: TrendingDown },
    ],
  },
];

const settingsItem: NavItem = { href: "/settings", label: "Settings", icon: Settings };

const visible = (items: NavItem[]) => items.filter((i) => i.ready !== false);

const linkBase =
  "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-sm font-medium whitespace-nowrap transition-colors";
const linkActive = "glass-brand";
const linkIdle = "border-transparent text-zinc-400 hover:bg-white/10 hover:text-white";

/** RWF | USD quick switch. The exchange rate itself is set in Settings. */
function CurrencySwitch() {
  const { display, settings, setCurrency } = useCurrency();
  const rateIsPlaceholder = display === "USD" && settings.rateUpdatedAt === "";

  return (
    <div
      role="group"
      aria-label="Display currency"
      className="flex items-center rounded-lg border border-white/10 bg-black/25 p-0.5 text-xs font-semibold"
    >
      {(["RWF", "USD"] as const).map((code) => (
        <button
          key={code}
          type="button"
          aria-pressed={display === code}
          onClick={() => setCurrency({ display: code })}
          title={
            code === "USD"
              ? `Show amounts in USD (${exchangeRateLabel(settings)})`
              : "Show amounts in RWF"
          }
          className={cn(
            "rounded-md border px-2.5 py-1 transition-colors",
            display === code
              ? "glass-brand"
              : "border-transparent text-zinc-400 hover:text-white"
          )}
        >
          {code}
        </button>
      ))}
      {rateIsPlaceholder && (
        <Link
          href="/settings"
          aria-label="Exchange rate not set yet. Open Settings."
          title="Exchange rate is still a placeholder. Tap to set it in Settings."
          className="mx-1.5 size-2 rounded-full bg-amber-400"
        />
      )}
    </div>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  // Apply the "reduce motion" choice saved from Settings.
  useEffect(() => {
    try {
      if (localStorage.getItem("restoMotion") === "off") {
        document.documentElement.dataset.motion = "off";
      }
    } catch {
      /* storage unavailable: leave animations on */
    }
  }, []);

  // Close an open dropdown on outside click or Escape.
  useEffect(() => {
    if (!openGroup) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) setOpenGroup(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenGroup(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openGroup]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const closeAll = () => {
    setOpenGroup(null);
    setMobileOpen(false);
  };

  const renderLink = (item: NavItem, extra?: string) => {
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={closeAll}
        aria-current={isActive(item.href) ? "page" : undefined}
        className={cn(linkBase, isActive(item.href) ? linkActive : linkIdle, extra)}
      >
        <Icon className="size-4 shrink-0" />
        {item.label}
      </Link>
    );
  };

  const SettingsIcon = settingsItem.icon;

  // Rider and customer pages are public: no staff navigation there.
  if (pathname.startsWith("/driver") || pathname.startsWith("/track")) return null;

  return (
    <nav ref={navRef} className="glass-strong sticky top-0 z-50 w-full rounded-none border-x-0 border-t-0">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-3">
          {/* Logo */}
          <Link href="/dashboard" onClick={closeAll} className="flex items-center gap-2" aria-label="RestoOS home">
            <div
              className="flex size-8 items-center justify-center rounded-lg shadow-lg"
              style={{ background: "linear-gradient(135deg, var(--brand-soft), var(--brand-deep))" }}
            >
              <span className="text-lg font-bold text-white">R</span>
            </div>
            <span className="hidden text-xl font-bold text-white xl:block">RestoOS</span>
          </Link>

          {/* Desktop navigation */}
          <div className="hidden flex-1 items-center gap-1 lg:flex">
            {visible(primary).map((item) => renderLink(item))}

            {groups.map((group) => {
              const items = visible(group.items);
              const open = openGroup === group.label;
              const groupActive = items.some((i) => isActive(i.href));
              const GroupIcon = group.icon;
              return (
                <div key={group.label} className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={open}
                    onClick={() => setOpenGroup(open ? null : group.label)}
                    className={cn(linkBase, groupActive || open ? linkActive : linkIdle)}
                  >
                    <GroupIcon className="size-4" />
                    {group.label}
                    <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
                  </button>
                  {open && (
                    <div
                      role="menu"
                      className="animate-in fade-in-0 slide-in-from-top-1 absolute left-0 top-full z-50 mt-2 w-56 rounded-xl border border-white/10 bg-popover p-1.5 shadow-2xl duration-150"
                    >
                      {items.map((item) => renderLink(item, "w-full border-transparent"))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Right side */}
          <div className="flex items-center gap-2">
            <CurrencySwitch />
            <Link
              href={settingsItem.href}
              onClick={closeAll}
              title="Settings"
              aria-label="Settings"
              className={cn(
                "hidden rounded-lg border p-2 transition-colors lg:block",
                isActive(settingsItem.href) ? linkActive : linkIdle
              )}
            >
              <SettingsIcon className="size-4" />
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
              className="rounded-lg border border-white/10 p-2 text-zinc-300 transition-colors hover:bg-white/10 lg:hidden"
            >
              {mobileOpen ? <X className="size-5" /> : <MenuIcon className="size-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / tablet menu */}
        {mobileOpen && (
          <div className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-white/10 pb-4 lg:hidden">
            <div className="grid gap-1 pt-3">{visible(primary).map((item) => renderLink(item))}</div>
            {groups.map((group) => (
              <div key={group.label} className="mt-3">
                <p className="px-2.5 pb-1 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                  {group.label}
                </p>
                <div className="grid gap-1">{visible(group.items).map((item) => renderLink(item))}</div>
              </div>
            ))}
            <div className="mt-3 grid gap-1">{renderLink(settingsItem)}</div>
          </div>
        )}
      </div>
    </nav>
  );
}
