"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BookOpen,
  ChefHat,
  ChevronDown,
  ClipboardList,
  History,
  Languages,
  MoreVertical,
  Package,
  QrCode,
  Receipt,
  Settings,
  ShoppingBag,
  Store,
  TrendingUp,
  Truck,
  Users,
  UtensilsCrossed,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { SessionBadge } from "@/components/session-badge";
import { useStaff } from "@/lib/staff/use-staff";
import { routePermission, can, isPublicPath } from "@/lib/staff/permissions";
import { useI18n } from "@/lib/i18n/use-i18n";

type IconType = typeof ShoppingBag;
type NavItem = {
  href: string;
  label: string;
  icon: IconType;
  ready?: boolean;
};
type NavGroup = {
  label: string;
  icon: IconType;
  items: NavItem[];
};

const primary: NavItem[] = [
  { href: "/dashboard", label: "nav.dashboard", icon: BarChart3 },
  { href: "/pos", label: "nav.pos", icon: ShoppingBag },
  { href: "/kitchen", label: "nav.kitchen", icon: ChefHat },
  { href: "/delivery", label: "nav.delivery", icon: Truck },
  { href: "/menu", label: "nav.menu", icon: UtensilsCrossed },
  { href: "/admin/qr", label: "nav.qr", icon: QrCode },
  { href: "/intelligence", label: "nav.hub", icon: TrendingUp }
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
    label: "nav.system",
    icon: Settings,
    items: [
      { href: "/staff", label: "nav.staff", icon: Users },
      { href: "/activity", label: "nav.activity", icon: History },
      { href: "/settings", label: "nav.settings", icon: Settings },
      { href: "/branches", label: "nav.branches", icon: ClipboardList },
    ],
  },
];

const BRAND_A = "SAVANNA";
const BRAND_B = "KITCHEN";
const BRAND_TAGLINE = "Fresh Food, Great Taste";
const emptySubscribe = () => () => {};

function SavannaLogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 300 280"
      role="img"
      aria-label="Savanna Kitchen logo"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
    >
      <path
        d="M91 153C65 148 49 128 53 103C57 77 82 61 108 68C115 37 143 19 173 24C194 27 209 41 217 60C242 45 273 55 285 81C299 111 281 143 254 151L255 199C254 209 246 216 236 216H115C105 216 97 210 96 201L91 153Z"
        stroke="#FFF6EC"
        strokeWidth="13"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M176 203C143 178 149 144 169 118C174 139 186 145 190 157C204 135 210 111 207 87C239 120 249 148 240 174C234 194 217 207 196 211Z"
        fill="#F4B64B"
      />
      <path
        d="M194 199C180 184 184 166 197 151C198 164 208 169 210 180C213 190 205 199 194 199Z"
        fill="#CF3028"
      />
      <path
        d="M53 226C105 205 183 205 251 224C225 249 167 260 111 249C88 245 67 237 53 226Z"
        fill="#FFF6EC"
      />
      <path
        d="M55 222C110 201 186 202 250 222"
        stroke="#F4B64B"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M70 253C118 271 194 271 245 250"
        stroke="#FFF6EC"
        strokeWidth="8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const { t, locale, setLocale } = useI18n();
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [moreOpen, setMoreOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const { modeOn, current } = useStaff();

  const checkPermission = (href: string): boolean => {
    if (!isMounted) return true;
    if (!modeOn) return true;
    if (!current) return false;

    const requiredPermission = routePermission(href);
    if (!requiredPermission) return true;
    return can(current.role, requiredPermission);
  };

  const visible = (items: NavItem[]) =>
    items.filter(
      (item) => item.ready !== false && checkPermission(item.href)
    );

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  }, [locale]);

  useEffect(() => {
    if (!moreOpen && !languageOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) {
        setMoreOpen(false);
        setLanguageOpen(false);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMoreOpen(false);
        setLanguageOpen(false);
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [moreOpen, languageOpen]);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const closeMenus = () => {
    setMoreOpen(false);
    setLanguageOpen(false);
  };

  const renderLink = (item: NavItem, extra?: string) => {
    const Icon = item.icon;

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={closeMenus}
        aria-current={isActive(item.href) ? "page" : undefined}
        className={cn(
          "nav-link-glass inline-flex min-h-9 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-[clamp(0.72rem,0.78vw,0.86rem)]",
          isActive(item.href) && "is-active",
          extra
        )}
      >
        <Icon className="size-4 shrink-0" />
        <span>{t(item.label)}</span>
      </Link>
    );
  };

  if (isPublicPath(pathname)) return null;

  const visibleGroups = groups.filter(
    (group) => visible(group.items).length > 0
  );

  return (
    <nav
      ref={navRef}
      aria-label="Savanna Kitchen navigation"
      className="navbar-shell sticky top-0 z-50 mx-auto mt-3 w-[calc(100%-1rem)] max-w-[1760px] rounded-2xl sm:w-[calc(100%-1.5rem)]"
    >
      <div className="mx-auto max-w-[1760px] px-2 sm:px-4 lg:px-5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2 sm:gap-x-4">
          <Link
            href="/dashboard"
            onClick={closeMenus}
            className="order-1 flex min-w-0 shrink-0 items-center gap-2"
            aria-label="Savanna Kitchen home"
          >
            <span
              className="flex size-9 shrink-0 items-center justify-center rounded-xl sm:size-10"
              style={{
                background: "linear-gradient(145deg, #f68a39, #d93428)",
                boxShadow: "0 8px 18px rgba(207, 48, 40, 0.24), inset 0 1px 0 rgba(255, 255, 255, 0.4)",
              }}
            >
              <SavannaLogoMark className="size-8 sm:size-9" />
            </span>
            <span className="hidden min-w-0 flex-col leading-none sm:flex">
              <span className="whitespace-nowrap text-[15px] font-black tracking-tight md:text-base">
                <span style={{ color: "var(--theme-text-primary)" }}>{BRAND_A}</span>{" "}
                <strong style={{ color: "var(--theme-accent)" }}>{BRAND_B}</strong>
              </span>
              <span className="mt-1 hidden whitespace-nowrap text-[9px] font-semibold uppercase tracking-[.14em] text-[var(--theme-text-muted)] lg:block">
                {BRAND_TAGLINE}
              </span>
            </span>
          </Link>

          {/* Desktop primary links: a fixed horizontal row, never a scroll rail. */}
          <div className="order-2 hidden min-w-0 flex-1 items-center justify-center gap-1 xl:flex">
            {visible(primary).map((item) => renderLink(item))}
          </div>

          {/* Actions stay at the visual end of the navbar. */}
          <div className="order-3 ms-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
            <SessionBadge />

            <div className="relative">
              <button
                type="button"
                onClick={() => { setMoreOpen((value) => !value); setLanguageOpen(false); }}
                aria-label="More navigation"
                aria-haspopup="menu"
                aria-expanded={moreOpen}
                title="More navigation"
                className="btn-glass-secondary inline-flex size-9 items-center justify-center rounded-xl"
              >
                <MoreVertical className="size-4" />
              </button>
              {moreOpen && (
                <div
                  role="menu"
                  aria-label="Navigation"
                  className="nav-dropdown-glass absolute end-0 top-full z-[70] mt-2 max-h-[min(70vh,36rem)] w-[min(19rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl p-2 shadow-2xl"
                >
                  <div className="grid gap-1 xl:hidden">
                    {visible(primary).map((item) => renderLink(item, "w-full justify-start"))}
                  </div>
                  {visibleGroups.map((group, index) => {
                    const GroupIcon = group.icon;
                    const items = visible(group.items);
                    return (
                      <section
                        key={group.label}
                        className={index === 0 ? "" : "mt-3 border-t pt-3"}
                        style={index === 0 ? undefined : { borderColor: "var(--theme-border)" }}
                      >
                        <div className="mb-1 flex items-center gap-2 px-2 py-1 text-[10px] font-bold uppercase tracking-[.16em] text-[var(--theme-text-muted)]">
                          <GroupIcon className="size-3.5" />
                          <span>{t(group.label)}</span>
                        </div>
                        <div className="grid gap-1">
                          {items.map((item) => renderLink(item, "w-full justify-start"))}
                        </div>
                      </section>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => { setLanguageOpen((value) => !value); setMoreOpen(false); }}
                aria-label={t("nav.language")}
                aria-haspopup="menu"
                aria-expanded={languageOpen}
                title={t("nav.language")}
                className="btn-glass-secondary inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-2.5"
              >
                <Languages className="size-4 shrink-0" />
                <span className="text-xs font-bold uppercase">{locale}</span>
                <ChevronDown className={cn("size-3 transition-transform", languageOpen && "rotate-180")} />
              </button>
              {languageOpen && (
                <div
                  role="menu"
                  aria-label={t("nav.language")}
                  className="nav-dropdown-glass absolute end-0 top-full z-[70] mt-2 w-44 rounded-2xl p-2 shadow-xl"
                >
                  <div className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-[.15em] text-[var(--theme-text-muted)]">
                    {t("nav.language")}
                  </div>
                  <button
                    type="button" role="menuitemradio" aria-checked={locale === "en"}
                    onClick={() => { setLocale("en"); setLanguageOpen(false); }}
                    className={cn("flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-[var(--theme-surface-hover)]", locale === "en" && "is-active")}
                  >
                    <span>English</span><span className="text-xs font-bold text-[var(--theme-text-muted)]">EN</span>
                  </button>
                  <button
                    type="button" role="menuitemradio" aria-checked={locale === "ar"}
                    onClick={() => { setLocale("ar"); setLanguageOpen(false); }}
                    className={cn("flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-[var(--theme-surface-hover)]", locale === "ar" && "is-active")}
                  >
                    <span lang="ar" dir="rtl">العربية</span><span className="text-xs font-bold text-[var(--theme-text-muted)]">AR</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
}
