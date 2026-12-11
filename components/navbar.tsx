"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3, BookOpen, ChefHat, ChevronDown, ClipboardList, History, Menu as MenuIcon, Package,
  QrCode, Receipt, Settings, ShoppingBag, Store, TrendingUp, Truck,
  Users, UtensilsCrossed, X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useCurrency } from "@/lib/use-currency";
import { exchangeRateLabel } from "@/lib/currency";
import { SessionBadge } from "@/components/session-badge";
import { useStaff } from "@/lib/staff/use-staff";
import { routePermission, can } from "@/lib/staff/permissions";
import { useI18n } from "@/lib/i18n/use-i18n";

type IconType = typeof ShoppingBag;

type NavItem = {
  href: string;
  label: string;
  icon: IconType;
  ready?: boolean;
};

type NavGroup = { label: string; icon: IconType; items: NavItem[] };

const primary: NavItem[] = [
  { href: "/dashboard", label: "nav.dashboard", icon: BarChart3 },
  { href: "/pos", label: "nav.pos", icon: ShoppingBag },
  { href: "/kitchen", label: "nav.kitchen", icon: ChefHat },
  { href: "/delivery", label: "nav.delivery", icon: Truck },
  { href: "/menu", label: "nav.menu", icon: UtensilsCrossed },
  { href: "/orders", label: "nav.orders", icon: Package },
  { href: "/admin/qr", label: "nav.qr", icon: QrCode },
];

const groups: NavGroup[] = [
  {
    label: "nav.Manage",
    icon: Package,
    items: [
      { href: "/recipes", label: "nav.Recipes", icon: BookOpen },
      { href: "/ingredients", label: "nav.Ingredients", icon: Package },
      { href: "/suppliers", label: "nav.Suppliers", icon: Store },
      { href: "/purchases", label: "nav.Purchases", icon: Receipt },
      { href: "/loans", label: "nav.Loans", icon: Receipt },
    ],
  },
  {
    label: "nav.Intelligence",
    icon: TrendingUp,
    items: [{ href: "/intelligence", label: "nav.Intelligence Hub", icon: TrendingUp }],
  },
  {
    label: "nav.System",
    icon: Settings,
    items: [
      { href: "/staff", label: "nav.Staff", icon: Users },
      { href: "/activity", label: "nav.Activity", icon: History },
      { href: "/settings", label: "nav.Settings", icon: Settings },
    ],
  },
];

const settingsItem: NavItem = { href: "/settings", label: "nav.Settings", icon: Settings };

const linkBase =
  "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-sm font-medium whitespace-nowrap transition-colors";
const linkActive = "glass-brand";
const linkIdle = "border-transparent text-zinc-400 hover:bg-white/10 hover:text-white";

function CurrencySwitch() {
  const { display, settings, setCurrency } = useCurrency();
  const rateIsPlaceholder = display === "USD" && settings.rateUpdatedAt === "";
  return (
    <div role="group" aria-label="Display currency" className="flex items-center rounded-lg border border-white/10 bg-black/25 p-0.5 text-xs font-semibold">
      {(["RWF", "USD"] as const).map((code) => (
        <button
          key={code}
          type="button"
          aria-pressed={display === code}
          onClick={() => setCurrency({ display: code })}
          title={code === "USD" ? `Show amounts in USD (${exchangeRateLabel(settings)})` : "Show amounts in RWF"}
          className={cn("rounded-md border px-2.5 py-1 transition-colors", display === code ? "glass-brand" : "border-transparent text-zinc-400 hover:text-white")}
        >
          {code}
        </button>
      ))}
      {rateIsPlaceholder && (
        <Link href="/settings" aria-label="Exchange rate not set yet. Open Settings." title="Exchange rate is still a placeholder. Tap to set it in Settings." className="mx-1.5 size-2 rounded-full bg-amber-400" />
      )}
    </div>
  );
}
function LanguageSwitch() {
  const { locale, setLocale } = useI18n();
  return (
    <div role="group" aria-label="Language" className="flex items-center rounded-lg border border-white/10 bg-black/25 p-0.5 text-xs font-semibold">
      <button
        onClick={() => setLocale("en")}
        className={cn("rounded-md border px-2.5 py-1 transition-colors", locale === "en" ? "glass-brand" : "border-transparent text-zinc-400 hover:text-white")}
      >
        EN
      </button>
      <button
        onClick={() => setLocale("ar")}
        className={cn("rounded-md border px-2.5 py-1 transition-colors", locale === "ar" ? "glass-brand" : "border-transparent text-zinc-400 hover:text-white")}
      >
        AR
      </button>
    </div>
  );
}
export default function Navbar() {
  const pathname = usePathname();
  const { t, locale, setLocale } = useI18n(); // ← ADD THIS
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  // 🎭 Phase 4: Role-Aware Logic
  const { modeOn, current } = useStaff();

  const checkPermission = (href: string): boolean => {
    // If staff mode is OFF, show everything (Owner setup mode)
    if (!modeOn) return true;
    // If mode is ON but nobody is signed in yet, hide everything
    if (!current) return false;
    // Check specific route permission
    const req = routePermission(href);
    if (!req) return true; // Public route
    return can(current.role, req);
  };

  const visible = (items: NavItem[]) => items.filter((i) => i.ready !== false && checkPermission(i.href));

  useEffect(() => {
    try {
      if (localStorage.getItem("restoMotion") === "off") document.documentElement.dataset.motion = "off";
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!openGroup) return;
    const onPointerDown = (e: PointerEvent) => { if (!navRef.current?.contains(e.target as Node)) setOpenGroup(null); };
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape") setOpenGroup(null); };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openGroup]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const closeAll = () => { setOpenGroup(null); setMobileOpen(false); };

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
        {t(item.label)}
      </Link>
    );
  };

  const SettingsIcon = settingsItem.icon;

  // Hide navbar completely on public tracking pages
  if (pathname.startsWith("/driver") || pathname.startsWith("/track")) return null;

  // Filter out groups that have NO visible items for this role
  const visibleGroups = groups.filter((g) => visible(g.items).length > 0);

  return (
    <nav ref={navRef} className="glass-strong sticky top-0 z-50 w-full rounded-none border-x-0 border-t-0">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-3">
          <Link href="/dashboard" onClick={closeAll} className="flex items-center gap-2" aria-label="RestoOS home">
            <div className="flex size-8 items-center justify-center rounded-lg shadow-lg" style={{ background: "linear-gradient(135deg, var(--brand-soft), var(--brand-deep))" }}>
              <span className="text-lg font-bold text-white">R</span>
            </div>
            <span className="hidden text-xl font-bold text-white xl:block">RestoOS</span>
          </Link>

          <div className="hidden flex-1 items-center gap-1 lg:flex">
            {visible(primary).map((item) => renderLink(item))}
            {visibleGroups.map((group) => {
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
                    <div role="menu" className="animate-in fade-in-0 slide-in-from-top-1 absolute left-0 top-full z-50 mt-2 w-56 rounded-xl border border-white/10 bg-popover p-1.5 shadow-2xl duration-150">
                      {items.map((item) => renderLink(item, "w-full border-transparent"))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <SessionBadge />
            <LanguageSwitch />   {/* ← ADD THIS */}
            <CurrencySwitch />
            {checkPermission(settingsItem.href) && (
              <Link
                href={settingsItem.href}
                onClick={closeAll}
                title="Settings"
                aria-label="Settings"
                className={cn("hidden rounded-lg border p-2 transition-colors lg:block", isActive(settingsItem.href) ? linkActive : linkIdle)}
              >
                <SettingsIcon className="size-4" />
              </Link>
            )}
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

        {mobileOpen && (
          <div className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-white/10 pb-4 lg:hidden">
            <div className="grid gap-1 pt-3">{visible(primary).map((item) => renderLink(item))}</div>
            {visibleGroups.map((group) => (
              <div key={group.label} className="mt-3">
                <p className="px-2.5 pb-1 text-xs font-semibold uppercase tracking-wider text-zinc-500">{t(group.label)}</p>
                <div className="grid gap-1">{visible(group.items).map((item) => renderLink(item))}</div>
              </div>
            ))}
            {checkPermission(settingsItem.href) && <div className="mt-3 grid gap-1">{renderLink(settingsItem)}</div>}
          </div>
        )}
      </div>
    </nav>
  );
}