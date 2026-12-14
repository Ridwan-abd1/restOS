"use client";
import { useState } from "react";
import Link from "next/link";
import { Building2, Check, ChevronDown, Settings2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useBranch } from "@/lib/branches/use-branch";
import { useI18n } from "@/lib/i18n/use-i18n";

export function BranchSwitcher() {
  const { t } = useI18n();
  const { branches, activeBranch, switchBranch } = useBranch();
  const [open, setOpen] = useState(false);

  if (branches.length === 0) return null;

  const activeBranches = branches.filter((b) => b.isActive);

  // Single branch — just a chip, no dropdown
  if (activeBranches.length <= 1) {
    return (
      <Link
        href="/branches"
        className="hidden items-center gap-1.5 rounded-lg border border-white/10 bg-black/25 px-2 py-1 text-xs font-semibold text-zinc-300 hover:bg-white/5 xl:flex"
        title={t("branches.manage")}
      >
        <Building2 className="size-3.5 text-emerald-400" />
        <span className="max-w-[110px] truncate">{activeBranch?.name}</span>
      </Link>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-black/25 px-2 py-1 text-xs font-semibold text-zinc-300 hover:bg-white/5"
      >
        <Building2 className="size-3.5 text-emerald-400" />
        <span className="max-w-[110px] truncate">{activeBranch?.name}</span>
        <ChevronDown className={cn("size-3 transition-transform", open && "rotate-180")} />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            role="menu"
            className="absolute left-0 top-full z-50 mt-1.5 w-60 rounded-xl border border-white/10 bg-popover p-1.5 shadow-2xl"
          >
            <p className="px-2 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              {t("branches.switchLabel")}
            </p>
            <div className="max-h-64 overflow-y-auto">
              {activeBranches.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    if (b.id !== activeBranch?.id) switchBranch(b.id);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors",
                    b.id === activeBranch?.id
                      ? "bg-emerald-500/10 text-emerald-400"
                      : "text-zinc-300 hover:bg-white/5"
                  )}
                >
                  <Building2 className="size-3.5 shrink-0" />
                  <span className="flex-1 truncate">{b.name}</span>
                  {b.id === activeBranch?.id && <Check className="size-3.5 shrink-0" />}
                </button>
              ))}
            </div>
            <div className="my-1 h-px bg-white/10" />
            <Link
              href="/branches"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-zinc-300 hover:bg-white/5"
            >
              <Settings2 className="size-3.5 shrink-0" />
              <span>{t("branches.manage")}</span>
            </Link>
          </div>
        </>
      )}
    </div>
  );
}