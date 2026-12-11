"use client";

import { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { useStaff } from "@/lib/staff/use-staff";
import { signOut } from "@/lib/staff/store";
import { ROLE_LABEL } from "@/lib/staff/permissions";
import { cn } from "@/lib/utils";

export function SessionBadge() {
  const { modeOn, current } = useStaff();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Wait until after hydration to render
  if (!mounted) return null;

  // Don't show anything if staff mode is off, or nobody is signed in
  if (!modeOn || !current) return null;

  return (
    <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-1 pr-3 text-sm shadow-sm backdrop-blur-md">
      <span className="glass-brand flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white">
        {current.name[0].toUpperCase()}
      </span>
      <div className="hidden flex-col leading-tight sm:flex">
        <span className="text-xs font-medium text-white">{current.name}</span>
        <span className="text-[10px] text-zinc-400">{ROLE_LABEL[current.role]}</span>
      </div>
      <button
        onClick={() => {
          if (confirm("Sign out?")) signOut();
        }}
        className="ml-1 flex size-7 items-center justify-center rounded-full text-zinc-400 transition-colors hover:bg-red-500/20 hover:text-red-400"
        title="Sign out"
      >
        <LogOut className="size-3.5" />
      </button>
    </div>
  );
}
