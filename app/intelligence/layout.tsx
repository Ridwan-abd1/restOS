"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Clock, DollarSign, Package, Tag, TrendingUp, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";

const tabs = [
  { href: "/intelligence", label: "Hub", icon: TrendingUp },
  { href: "/intelligence/demand", label: "Demand & Time", icon: Clock },
  { href: "/intelligence/pricing", label: "Pricing Lab", icon: Tag },
  { href: "/intelligence/shrinkage", label: "Inventory", icon: Package },
  { href: "/intelligence/cashflow", label: "Cash Flow", icon: Wallet },
];

export default function IntelligenceLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      {/* Sub-Navbar — matches the main navbar's glass-strong look exactly */}
      <div className="glass-strong sticky top-16 z-40 w-full rounded-none border-x-0 border-t-0 border-b border-white/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex h-14 items-center gap-1 overflow-x-auto no-scrollbar">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive =
                tab.href === "/intelligence"
                  ? pathname === "/intelligence"
                  : pathname === tab.href || pathname.startsWith(tab.href + "/");
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-sm font-medium whitespace-nowrap transition-colors",
                    isActive
                      ? "glass-brand"
                      : "border-transparent text-zinc-400 hover:bg-white/10 hover:text-white"
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  {tab.label}
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Page Content */}
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {children}
      </div>
    </div>
  );
}