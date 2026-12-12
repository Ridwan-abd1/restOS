"use client";

import { useSyncExternalStore } from "react";
import { LogOut } from "lucide-react";
import { useStaff } from "@/lib/staff/use-staff";
import { signOut } from "@/lib/staff/store";
import { ROLE_LABEL } from "@/lib/staff/permissions";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/use-i18n";

// Module-scope subscribe so React doesn't re-subscribe on every render.
const emptySubscribe = () => () => {};

export function SessionBadge() {
  const { t } = useI18n();
  // Returns false on server + during hydration, true after mount.
  // Zero setState calls → no React 19 warning, no cascading render.
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const { modeOn, current } = useStaff();

  if (!mounted) return null;
  if (!modeOn || !current) return null;

  return (
    <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-1 pr-3 text-sm shadow-sm backdrop-blur-md">
      <span className="glass-brand flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white">
        {current.name[0].toUpperCase()}
      </span>
      {/* name shown only on xl+ — keeps navbar tight on 1024-1280px */}
      <div className="hidden flex-col leading-tight xl:flex">
        <span className="text-xs font-medium text-white">{current.name}</span>
        <span className="text-[10px] text-zinc-400">{ROLE_LABEL[current.role]}</span>
      </div>
      <button
        onClick={() => {
          if (confirm(t("common.signOutConfirm"))) signOut();
        }}
        className="ml-1 flex size-7 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-red-500/20 hover:text-red-400"
        title={t("common.signOut")}
      >
        <LogOut className="size-3.5" />
      </button>
    </div>
  );
}