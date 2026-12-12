"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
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
    label: "nav.manage",
    icon: Package,
    items: [
      { href: "/recipes", label: "nav.recipes", icon: BookOpen },
      { href: "/ingredients", label: "nav.ingredients", icon: Package },
      { href: "/suppliers", label: "nav.suppliers", icon: Store },
      { href: "/purchases", label: "nav.purchases", icon: Receipt },
      { href: "/loans", label: "nav.loans", icon: Receipt },
    ],
  },
  {
    label: "nav.intelligence",
    icon: TrendingUp,
    items: [{ href: "/intelligence", label: "nav.hub", icon: TrendingUp }],
  },
  {
    label: "nav.system",
    icon: Settings,
    items: [
      { href: "/staff", label: "nav.staff", icon: Users },
      { href: "/activity", label: "nav.activity", icon: History },
      { href: "/settings", label: "nav.settings", icon: Settings },
    ],
  },
];

const settingsItem: NavItem = { href: "/settings", label: "nav.settings", icon: Settings };

const linkBase =
  "flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors";
const linkActive = "glass-brand";
const linkIdle = "border-transparent text-zinc-400 hover:bg-white/10 hover:text-white";

const emptySubscribe = () => () => {};

function CurrencySwitch() {
  const { t } = useI18n();
  const { display, settings, setCurrency } = useCurrency();
  const rateIsPlaceholder = display === "USD" && settings.rateUpdatedAt === "";
  return (
    <div role="group" aria-label={t("nav.displayCurrency")} className="flex items-center rounded-lg border border-white/10 bg-black/25 p-0.5 text-[10px] font-semibold">
      {(["RWF", "USD"] as const).map((code) => (
        <button
          key={code}
          type="button"
          aria-pressed={display === code}
          onClick={() => setCurrency({ display: code })}
          title={code === "USD" ? t("nav.showInUsd").replace("{rate}", exchangeRateLabel(settings)) : t("nav.showInRwf")}
          className={cn("rounded-md border px-1.5 py-0.5 transition-colors", display === code ? "glass-brand" : "border-transparent text-zinc-400 hover:text-white")}
        >
          {code}
        </button>
      ))}
      {rateIsPlaceholder && (
        <Link href="/settings" aria-label={t("nav.rateNotSetAria")} title={t("nav.rateNotSetTitle")} className="mx-1 size-2 rounded-full bg-amber-400" />
      )}
    </div>
  );
}
function LanguageSwitch() {
  const { t, locale, setLocale } = useI18n();
  return (
    <div role="group" aria-label={t("nav.language")} className="flex items-center rounded-lg border border-white/10 bg-black/25 p-0.5 text-[10px] font-semibold">
      <button
        onClick={() => setLocale("en")}
        className={cn("rounded-md border px-1.5 py-0.5 transition-colors", locale === "en" ? "glass-brand" : "border-transparent text-zinc-400 hover:text-white")}
      >
        EN
      </button>
      <button
        onClick={() => setLocale("ar")}
        className={cn("rounded-md border px-1.5 py-0.5 transition-colors", locale === "ar" ? "glass-brand" : "border-transparent text-zinc-400 hover:text-white")}
      >
        AR
      </button>
    </div>
  );
}
export default function Navbar() {
  const pathname = usePathname();
  const { t } = useI18n();
  // True only after hydration — gates permission filtering so server/client match.
  const isMounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);

  const { modeOn, current } = useStaff();

  const checkPermission = (href: string): boolean => {
    if (!isMounted) return true;
    if (!modeOn) return true;
    if (!current) return false;
    const req = routePermission(href);
    if (!req) return true;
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
        <Icon className="size-3.5 shrink-0" />
        {t(item.label)}
      </Link>
    );
  };

  const SettingsIcon = settingsItem.icon;

  if (pathname.startsWith("/driver") || pathname.startsWith("/track")) return null;

  const visibleGroups = groups.filter((g) => visible(g.items).length > 0);

  return (
    <nav ref={navRef} className="glass-strong sticky top-0 z-50 w-full rounded-none border-x-0 border-t-0">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-3">
          <Link href="/dashboard" onClick={closeAll} className="flex items-center gap-2" aria-label={t("nav.homeAria")}>
            <div className="flex size-8 items-center justify-center rounded-lg shadow-lg" style={{ background: "linear-gradient(135deg, var(--brand-soft), var(--brand-deep))" }}>
              <span className="text-lg font-bold text-white">R</span>
            </div>
            <span className="hidden text-xl font-bold text-white xl:block">RestoOS</span>
          </Link>

          {/* Center nav — visible lg+ */}
          <div className="hidden flex-1 items-center gap-0.5 lg:flex">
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
                    <GroupIcon className="size-3.5" />
                    {t(group.label)}
                    <ChevronDown className={cn("size-3 transition-transform", open && "rotate-180")} />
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

            {/* Toggles only on xl+ where there's room */}
            <div className="hidden items-center gap-2 xl:flex">
              <LanguageSwitch />
              <CurrencySwitch />
            </div>

            {checkPermission(settingsItem.href) && (
              <Link
                href={settingsItem.href}
                onClick={closeAll}
                title={t("nav.settings")}
                aria-label={t("nav.settings")}
                className={cn("hidden rounded-lg border p-2 transition-colors lg:block", isActive(settingsItem.href) ? linkActive : linkIdle)}
              >
                <SettingsIcon className="size-4" />
              </Link>
            )}

            {/* Hamburger shows below xl so toggles are always reachable */}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? t("nav.closeMenu") : t("nav.openMenu")}
              aria-expanded={mobileOpen}
              className="rounded-lg border border-white/10 p-2 text-zinc-300 transition-colors hover:bg-white/10 xl:hidden"
            >
              {mobileOpen ? <X className="size-5" /> : <MenuIcon className="size-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-white/10 pb-4 xl:hidden">
            {/* Toggles at top — always shown in drawer */}
            <div className="flex items-center gap-2 border-b border-white/10 px-3 py-3">
              <LanguageSwitch />
              <CurrencySwitch />
            </div>

            {/* Nav items only when header nav is hidden (< lg) */}
            <div className="lg:hidden">
              <div className="grid gap-1 pt-3">{visible(primary).map((item) => renderLink(item))}</div>
              {visibleGroups.map((group) => (
                <div key={group.label} className="mt-3">
                  <p className="px-2.5 pb-1 text-xs font-semibold uppercase tracking-wider text-zinc-500">{t(group.label)}</p>
                  <div className="grid gap-1">{visible(group.items).map((item) => renderLink(item))}</div>
                </div>
              ))}
              {checkPermission(settingsItem.href) && <div className="mt-3 grid gap-1">{renderLink(settingsItem)}</div>}
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}