"use client";

import { Fragment, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { WEEKDAYS, hourLabel } from "@/lib/intel/time";

/* ---------- Kpi: a single stat card ---------- */
export function Kpi({
  icon: Icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  tone?: "good" | "warn";
}) {
  return (
    <div className="glass-strong rounded-2xl p-4">
      <div className="flex items-center gap-2 text-zinc-400">
        <Icon className="size-4" />
        <span className="text-xs font-medium uppercase tracking-wider">{label}</span>
      </div>
      <p
        className={cn(
          "mt-2 text-2xl font-bold tabular-nums",
          tone === "good" ? "text-brand-soft" : tone === "warn" ? "text-amber-300" : "text-white"
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/* ---------- Panel: a glass section with a header ---------- */
export function Panel({
  title,
  icon: Icon,
  description,
  actions,
  children,
  className,
}: {
  title: string;
  icon?: LucideIcon;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("glass-strong rounded-2xl p-5", className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          {Icon && (
            <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-white/5">
              <Icon className="size-4 text-brand-soft" />
            </div>
          )}
          <div>
            <h2 className="text-base font-semibold text-white">{title}</h2>
            {description && <p className="mt-0.5 max-w-2xl text-xs leading-relaxed text-muted-foreground">{description}</p>}
          </div>
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/* ---------- Segmented: a row of toggle buttons ---------- */
export function Segmented<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { id: T; label: string }[];
}) {
  return (
    <div role="group" aria-label={label} className="flex items-center rounded-lg border border-white/10 bg-black/25 p-0.5 text-xs font-semibold">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "rounded-md border px-2.5 py-1 transition-colors",
            value === o.id ? "glass-brand" : "border-transparent text-zinc-400 hover:text-white"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Heatmap: weekday x hour grid ---------- */
export function Heatmap({
  cells,
  min,
  max,
  from,
  to,
  mode,
  format,
}: {
  cells: number[][];
  min: number;
  max: number;
  from: number;
  to: number;
  mode: "sequential" | "diverging";
  format: (v: number) => string;
}) {
  const [hover, setHover] = useState<{ w: number; h: number } | null>(null);
  const hours = Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);

  const color = (v: number): string => {
    if (mode === "diverging") {
      const extent = Math.max(Math.abs(min), Math.abs(max)) || 1;
      const t = Math.max(-1, Math.min(1, v / extent));
      if (t >= 0) return `rgba(52, 211, 153, ${(0.08 + t * 0.72).toFixed(3)})`;
      return `rgba(248, 113, 113, ${(0.08 + -t * 0.72).toFixed(3)})`;
    }
    const span = max - min || 1;
    const t = Math.max(0, Math.min(1, (v - min) / span));
    return `rgba(52, 211, 153, ${(0.06 + t * 0.74).toFixed(3)})`;
  };

  const legendBg =
    mode === "diverging"
      ? "linear-gradient(90deg, rgba(248,113,113,0.8), rgba(255,255,255,0.06), rgba(52,211,153,0.8))"
      : "linear-gradient(90deg, rgba(52,211,153,0.06), rgba(52,211,153,0.8))";

  return (
    <div>
      <div className="overflow-x-auto">
        <div
          className="grid min-w-[560px] gap-[3px]"
          style={{ gridTemplateColumns: `3rem repeat(${hours.length}, minmax(1.35rem, 1fr))` }}
        >
          {/* header row: hour labels */}
          <div />
          {hours.map((h) => (
            <div key={`h-${h}`} className="pb-1 text-center text-[10px] tabular-nums text-zinc-500">
              {h % 3 === 0 ? String(h) : ""}
            </div>
          ))}
          {/* one row per weekday */}
          {WEEKDAYS.map((day, w) => (
            <Fragment key={day}>
              <div className="flex items-center pr-2 text-[11px] font-medium text-zinc-400">{day}</div>
              {hours.map((h) => {
                const v = cells[w]?.[h] ?? 0;
                const isHover = hover?.w === w && hover?.h === h;
                return (
                  <div
                    key={`${w}-${h}`}
                    onMouseEnter={() => setHover({ w, h })}
                    onMouseLeave={() => setHover(null)}
                    className={cn("aspect-square min-h-[1.3rem] rounded-[4px]", isHover && "ring-1 ring-white/70")}
                    style={{ background: color(v) }}
                    title={`${day} ${hourLabel(h)} — ${format(v)}`}
                  />
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>

      {/* hover readout + legend */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="min-h-[1rem] tabular-nums text-zinc-300">
          {hover ? `${WEEKDAYS[hover.w]} ${hourLabel(hover.h)} · ${format(cells[hover.w]?.[hover.h] ?? 0)}` : "Hover a square for details"}
        </div>
        <div className="flex items-center gap-2 text-zinc-500">
          <span className="tabular-nums">{format(min)}</span>
          <div className="h-2 w-24 rounded-full" style={{ background: legendBg }} />
          <span className="tabular-nums">{format(max)}</span>
        </div>
      </div>
    </div>
  );
}
export function Banner({ level = "info", title, children }: { level?: "info" | "good" | "bad"; title: string; children?: ReactNode }) {
  const box: Record<string, string> = {
    info: "border-sky-400/30 bg-sky-400/10",
    good: "border-emerald-400/30 bg-emerald-400/10",
    bad: "border-red-400/30 bg-red-400/10",
  };
  const text: Record<string, string> = {
    info: "text-sky-200",
    good: "text-emerald-200",
    bad: "text-red-200",
  };
  return (
    <div className={`rounded-xl border p-4 ${box[level]} ${text[level]}`}>
      <p className="font-semibold text-white">{title}</p>
      {children ? <div className="mt-1 text-sm opacity-90">{children}</div> : null}
    </div>
  );
}
