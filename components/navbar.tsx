"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3, BookOpen, ChefHat, ChevronDown, ClipboardList, History,
  Menu as MenuIcon, MoreVertical, Package, QrCode, Receipt, Settings, ShoppingBag,
  Store, TrendingUp, Truck, Users, UtensilsCrossed, X,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { useCurrency } from "@/lib/use-currency";
import { exchangeRateLabel } from "@/lib/currency";
import { SessionBadge } from "@/components/session-badge";
import { useStaff } from "@/lib/staff/use-staff";
import { routePermission, can, isPublicPath } from "@/lib/staff/permissions";
import { useI18n } from "@/lib/i18n/use-i18n";

type IconType = typeof ShoppingBag;
type NavItem = { href: string; label: string; icon: IconType; ready?: boolean };
type NavGroup = { label: string; icon: IconType; items: NavItem[] };

const primary: NavItem[] = [
  { href: "/dashboard", label: "nav.dashboard", icon: BarChart3 },
  { href: "/pos", label: "nav.pos", icon: ShoppingBag },
  { href: "/kitchen", label: "nav.kitchen", icon: ChefHat },
  { href: "/delivery", label: "nav.delivery", icon: Truck },
  { href: "/menu", label: "nav.menu", icon: UtensilsCrossed },

  { href: "/admin/qr", label: "nav.qr", icon: QrCode },
];

const groups: NavGroup[] = [
  {
    label: "nav.manage", icon: Package,
    items: [
      { href: "/recipes", label: "nav.recipes", icon: BookOpen },
      { href: "/ingredients", label: "nav.ingredients", icon: Package },
      { href: "/suppliers", label: "nav.suppliers", icon: Store },
      { href: "/purchases", label: "nav.purchases", icon: Receipt },
      { href: "/loans", label: "nav.loans", icon: Receipt },
    ],
  },
  {
    label: "nav.intelligence", icon: TrendingUp,
    items: [{ href: "/intelligence", label: "nav.hub", icon: TrendingUp }],
  },
  {
    label: "nav.system", icon: Settings,
    items: [
      { href: "/staff", label: "nav.staff", icon: Users },
      { href: "/activity", label: "nav.activity", icon: History },
      { href: "/settings", label: "nav.settings", icon: Settings },
      { href: "/branches", label: "nav.branches", icon: ClipboardList },
    ],
  },
];

const settingsItem: NavItem = { href: "/settings", label: "nav.settings", icon: Settings };
const emptySubscribe = () => () => {};

/* Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ Branding (fixed across all themes) Ã¢â€â‚¬Ã¢â€â‚¬Ã¢â€â‚¬ */
const BRAND_A = "SAVANNA";
const BRAND_B = "KITCHEN";
const BRAND_TAGLINE = "Fresh Food, Great Taste";

function SavannaLogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 280" role="img" aria-label="Savanna Kitchen logo"
      className={className} xmlns="http://www.w3.org/2000/svg" fill="none">
      <path d="M91 153C65 148 49 128 53 103C57 77 82 61 108 68C115 37 143 19 173 24C194 27 209 41 217 60C242 45 273 55 285 81C299 111 281 143 254 151L255 199C254 209 246 216 236 216H115C105 216 97 210 96 201L91 153Z"
        stroke="#FFF6EC" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M176 203C143 178 149 144 169 118C174 139 186 145 190 157C204 135 210 111 207 87C239 120 249 148 240 174C234 194 217 207 196 211Z"
        fill="#F4B64B" />
      <path d="M194 199C180 184 184 166 197 151C198 164 208 169 210 180C213 190 205 199 194 199Z"
        fill="#CF3028" />
      <path d="M53 226C105 205 183 205 251 224C225 249 167 260 111 249C88 245 67 237 53 226Z"
        fill="#FFF6EC" />
      <path d="M55 222C110 201 186 202 250 222" stroke="#F4B64B" strokeWidth="8" strokeLinecap="round" />
      <path d="M70 253C118 271 194 271 245 250" stroke="#FFF6EC" strokeWidth="8" strokeLinecap="round" />
    </svg>
  );
}

function CurrencySwitch() {
  const { t } = useI18n();
  const { display, settings, setCurrency } = useCurrency();
  const rateIsPlaceholder = display === "USD" && settings.rateUpdatedAt === "";
  return (
    <div role="group" aria-label={t("nav.displayCurrency")} className="glass-panel flex items-center gap-1 rounded-xl p-1">
      {(["RWF", "USD"] as const).map((code) => {
        const active = display === code;
        return (
          <button key={code} type="button" aria-pressed={active}
            onClick={() => setCurrency({ display: code })}
            title={code === "USD"
              ? t("nav.showInUsd").replace("{rate}", exchangeRateLabel(settings))
              : t("nav.showInRwf")}
            className={cn("rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors",
              active ? "btn-glass-primary"
                : "border-transparent text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-hover)] hover:text-[var(--theme-text-primary)]")}
          >
            {code}
          </button>
        );
      })}
      {rateIsPlaceholder && (
        <Link href="/settings" aria-label={t("nav.rateNotSetAria")} title={t("nav.rateNotSetTitle")}
          className="mx-1 size-2 rounded-full bg-amber-500 ring-2 ring-amber-500/20" />
      )}
    </div>
  );
}

function LanguageSwitch() {
  const { t, locale, setLocale } = useI18n();
  return (
    <div role="group" aria-label={t("nav.language")} className="glass-panel flex items-center gap-1 rounded-xl p-1">
      {(["en", "ar"] as const).map((code) => {
        const active = locale === code;
        return (
          <button key={code} type="button" aria-pressed={active}
            onClick={() => setLocale(code)}
            className={cn("rounded-lg border px-2 py-1 text-[10px] font-bold transition-colors",
              active ? "btn-glass-primary"
                : "border-transparent text-[var(--theme-text-muted)] hover:bg-[var(--theme-surface-hover)] hover:text-[var(--theme-text-primary)]")}
          >
            {code.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const { t, locale } = useI18n();
  const isMounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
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

  const visible = (items: NavItem[]) =>
    items.filter((item) => item.ready !== false && checkPermission(item.href));

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  }, [locale]);

  useEffect(() => {
    try {
      if (localStorage.getItem("restoMotion") === "off") {
        document.documentElement.dataset.motion = "off";
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!openGroup && !moreOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) { setOpenGroup(null); setMoreOpen(false); }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenGroup(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openGroup, moreOpen]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const closeAll = () => { setOpenGroup(null); setMobileOpen(false); setMoreOpen(false); };

  const renderLink = (item: NavItem, extra?: string) => {
    const Icon = item.icon;
    return (
      <Link key={item.href} href={item.href} onClick={closeAll}
        aria-current={isActive(item.href) ? "page" : undefined}
        className={cn("nav-link-glass whitespace-nowrap text-sm",
          isActive(item.href) && "is-active", extra)}
      >
        <Icon className="size-4 shrink-0" />
        <span>{t(item.label)}</span>
      </Link>
    );
  };

  const SettingsIcon = settingsItem.icon;
  if (isPublicPath(pathname)) return null;
  const visibleGroups = groups.filter((group) => visible(group.items).length > 0);

  return (
    <nav ref={navRef} aria-label="Savanna Kitchen navigation"
      className="navbar-shell sticky top-0 z-50 mx-auto mt-3 w-[calc(100%-1.5rem)] max-w-[1760px] rounded-2xl">
      <div className="mx-auto max-w-[1760px] px-3 sm:px-5 lg:px-6">
        <div className="flex min-h-16 items-center justify-between gap-3 py-2">
          <Link href="/dashboard" onClick={closeAll}
            className="group flex shrink-0 items-center gap-2.5" aria-label="Savanna Kitchen home">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl"
              style={{
                background: "linear-gradient(145deg, #f68a39, #d93428)",
                boxShadow: "0 8px 18px rgba(207, 48, 40, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.4)",
              }}>
              <SavannaLogoMark className="size-9" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="text-[17px] font-black tracking-tight sm:text-lg"
                style={{ color: "var(--theme-text-primary)" }}>
                {BRAND_A} <strong style={{ color: "var(--theme-accent)" }}>{BRAND_B}</strong>
              </span>
              <span className="mt-1 text-[9px] font-semibold uppercase tracking-[.19em]"
                style={{ color: "var(--theme-text-muted)" }}>
                {BRAND_TAGLINE}
              </span>
            </span>
          </Link>

          <div className="hidden min-w-0 flex-1 items-center justify-center gap-1 xl:flex">
            {visible(primary).map((item) => renderLink(item))}
            {visibleGroups.map((group) => {
              const items = visible(group.items);
              const open = openGroup === group.label;
              const groupActive = items.some((item) => isActive(item.href));
              const GroupIcon = group.icon;
              return (
                <div key={group.label} className="relative">
                  <button type="button" aria-haspopup="menu" aria-expanded={open}
                    onClick={() => setOpenGroup(open ? null : group.label)}
                    className={cn("nav-link-glass whitespace-nowrap text-sm", (groupActive || open) && "is-active")}>
                    <GroupIcon className="size-4" />
                    <span>{t(group.label)}</span>
                    <ChevronDown className={cn("size-3 transition-transform", open && "rotate-180")} />
                  </button>
                  {open && (
                    <div role="menu"
                      className="nav-dropdown-glass animate-in fade-in-0 slide-in-from-top-1 absolute start-0 top-full z-50 mt-2 w-60 rounded-2xl p-2 shadow-xl duration-150">
                      <div className="mb-1 px-2 py-1 text-[10px] font-bold uppercase tracking-[.16em] text-[var(--theme-text-muted)]">
                        {t(group.label)}
                      </div>
                      <div className="grid gap-1">
                        {items.map((item) => renderLink(item, "w-full justify-start"))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden items-center gap-2 lg:flex">
              <LanguageSwitch />
              <CurrencySwitch />
            </div>
            <SessionBadge />
            <button type="button" onClick={() => setMobileOpen((v) => !v)}
              aria-label={mobileOpen ? t("nav.closeMenu") : t("nav.openMenu")}
              aria-expanded={mobileOpen}
              className="btn-glass-secondary inline-flex size-10 items-center justify-center rounded-xl xl:hidden">
              {mobileOpen ? <X className="size-5" /> : <MenuIcon className="size-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t pb-4 pt-3 xl:hidden" style={{ borderColor: "var(--theme-border)" }}>
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <LanguageSwitch />
              <CurrencySwitch />
            </div>
            <div className="grid gap-1">
              {visible(primary).map((item) => renderLink(item, "w-full justify-start"))}
            </div>
            {visibleGroups.map((group) => (
              <section key={group.label} className="mt-4">
                <p className="mb-1 px-2 text-[10px] font-bold uppercase tracking-[.17em] text-[var(--theme-text-muted)]">
                  {t(group.label)}
                </p>
                <div className="grid gap-1">
                  {visible(group.items).map((item) => renderLink(item, "w-full justify-start"))}
                </div>
              </section>
            ))}
            {checkPermission(settingsItem.href) && (
              <div className="mt-3 grid gap-1">{renderLink(settingsItem, "w-full justify-start")}</div>
            )}
          </div>
        )}
      </div>
    </nav>
  );
}