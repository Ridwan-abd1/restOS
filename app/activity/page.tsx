"use client";

import { useMemo, useState } from "react";
import { Download, Filter, History, Search, ShieldAlert, Trash2, X } from "lucide-react";
import { PageHeader, PageShell } from "@/components/page-header";
import { Panel } from "@/components/intel/ui";
import { useMounted } from "@/lib/use-mounted";
import { getActivity, activityCsv, type ActivityEntry } from "@/lib/staff/store";
import { ACTIONS, ACTION_GROUPS, type ActionGroup } from "@/lib/staff/permissions";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/use-i18n";

export default function ActivityPage() {
  const mounted = useMounted();
  const { t } = useI18n();
  if (!mounted) {
    return (
      <>
        <PageHeader icon={History} title={t("activity.title")} description={t("activity.subtitle")} />
        <PageShell><div className="glass-flat h-64 animate-pulse rounded-2xl" /></PageShell>
      </>
    );
  }
  return <ActivityBody />;
}

function ActivityBody() {
  const { t } = useI18n();
  const [tick, setTick] = useState(0);
  const [search, setSearch] = useState("");
  const [groups, setGroups] = useState<ActionGroup[]>([]);
  const [staffFilter, setStaffFilter] = useState("");
  const [sensitiveOnly, setSensitiveOnly] = useState(false);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [timeFrom, setTimeFrom] = useState("");
  const [timeTo, setTimeTo] = useState("");

  const raw = useMemo(() => [...getActivity()].reverse(), [tick]);

  const staffNames = useMemo(() => {
    const names = new Set(raw.map((e) => e.staff_name).filter(Boolean));
    return [...names].sort();
  }, [raw]);

  const filtered = useMemo(() => {
    return raw.filter((entry) => {
      if (search) {
        const q = search.toLowerCase();
        const haystack = [
          entry.summary, entry.details, entry.target, entry.staff_name,
          ACTIONS[entry.action]?.label ?? "",
        ].join(" ").toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (groups.length > 0) {
        const g = ACTIONS[entry.action]?.group;
        if (!g || !groups.includes(g)) return false;
      }
      if (staffFilter && entry.staff_name !== staffFilter) return false;
      if (sensitiveOnly && !entry.sensitive) return false;
      if (dateFrom || dateTo) {
        const d = new Date(entry.at);
        if (dateFrom && d < new Date(dateFrom + "T00:00:00")) return false;
        if (dateTo && d > new Date(dateTo + "T23:59:59")) return false;
      }
      if (timeFrom || timeTo) {
        const d = new Date(entry.at);
        const mins = d.getHours() * 60 + d.getMinutes();
        if (timeFrom) {
          const [h, m] = timeFrom.split(":").map(Number);
          if (mins < h * 60 + m) return false;
        }
        if (timeTo) {
          const [h, m] = timeTo.split(":").map(Number);
          if (mins > h * 60 + m) return false;
        }
      }
      return true;
    });
  }, [raw, search, groups, staffFilter, sensitiveOnly, dateFrom, dateTo, timeFrom, timeTo]);

  const activeFilterCount = [
    search ? 1 : 0,
    groups.length > 0 ? 1 : 0,
    staffFilter ? 1 : 0,
    sensitiveOnly ? 1 : 0,
    dateFrom || dateTo ? 1 : 0,
    timeFrom || timeTo ? 1 : 0,
  ].reduce((a, b) => a + b, 0);

  const clearFilters = () => {
    setSearch("");
    setGroups([]);
    setStaffFilter("");
    setSensitiveOnly(false);
    setDateFrom("");
    setDateTo("");
    setTimeFrom("");
    setTimeTo("");
  };

  const toggleGroup = (g: ActionGroup) => {
    setGroups((prev) => prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]);
  };

  const setDatePreset = (days: number | null) => {
    if (days === null) {
      setDateFrom("");
      setDateTo("");
      return;
    }
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - days);
    setDateFrom(from.toISOString().split("T")[0]);
    setDateTo(to.toISOString().split("T")[0]);
  };

  const downloadCsv = () => {
    const csv = activityCsv(filtered);
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `activity-log-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const clearLog = () => {
    if (confirm(t("activity.eraseConfirm"))) {
      localStorage.removeItem("activityLog");
      setTick((t) => t + 1);
    }
  };

  return (
    <>
      <PageHeader icon={History} title={t("activity.title")} description={t("activity.subtitle2")} />
      <PageShell className="space-y-4">
        <Panel title={t("activity.filters")} icon={Filter}>
          <div className="space-y-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-500" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("activity.searchPlaceholder")}
                className="glass-input h-10 w-full rounded-lg pl-9 pr-3 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {ACTION_GROUPS.map((g) => (
                <button
                  key={g}
                  onClick={() => toggleGroup(g)}
                  className={cn(
                    "rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors",
                    groups.includes(g)
                      ? "border-brand-deep bg-brand-deep/20 text-brand-soft"
                      : "border-white/10 bg-white/5 text-zinc-400 hover:bg-white/10"
                  )}
                >
                  {g}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <select
                value={staffFilter}
                onChange={(e) => setStaffFilter(e.target.value)}
                className="glass-input h-9 rounded-lg px-2 text-sm"
              >
                <option value="">{t("activity.allStaff")}</option>
                {staffNames.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>

              <label className="flex items-center gap-2 text-sm text-zinc-300">
                <input
                  type="checkbox"
                  checked={sensitiveOnly}
                  onChange={(e) => setSensitiveOnly(e.target.checked)}
                  className="size-4 rounded"
                />
                {t("activity.sensitiveOnly")}
              </label>

              <div className="flex gap-1">
                <button onClick={() => setDatePreset(0)} className="rounded-md border border-white/10 px-2 py-1 text-xs text-zinc-400 hover:bg-white/10">{t("activity.today")}</button>
                <button onClick={() => setDatePreset(7)} className="rounded-md border border-white/10 px-2 py-1 text-xs text-zinc-400 hover:bg-white/10">{t("activity.days7")}</button>
                <button onClick={() => setDatePreset(30)} className="rounded-md border border-white/10 px-2 py-1 text-xs text-zinc-400 hover:bg-white/10">{t("activity.days30")}</button>
                <button onClick={() => setDatePreset(null)} className="rounded-md border border-white/10 px-2 py-1 text-xs text-zinc-400 hover:bg-white/10">{t("common.all")}</button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-500">{t("activity.from")}</span>
                <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="glass-input h-9 rounded-lg px-2 text-sm" />
                <input type="time" value={timeFrom} onChange={(e) => setTimeFrom(e.target.value)} className="glass-input h-9 rounded-lg px-2 text-sm" />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-zinc-500">{t("activity.to")}</span>
                <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="glass-input h-9 rounded-lg px-2 text-sm" />
                <input type="time" value={timeTo} onChange={(e) => setTimeTo(e.target.value)} className="glass-input h-9 rounded-lg px-2 text-sm" />
              </div>
              {activeFilterCount > 0 && (
                <button onClick={clearFilters} className="flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-zinc-400 hover:bg-white/10">
                  <X className="size-3.5" /> {activeFilterCount === 1
                    ? t("activity.clearOneFilter")
                    : t("activity.clearFilters").replace("{count}", String(activeFilterCount))}
                </button>
              )}
            </div>
          </div>
        </Panel>

        <div className="flex items-center justify-between">
          <p className="text-sm text-zinc-400">
            {t("activity.showingPrefix")}
            <span className="font-semibold text-white">{filtered.length}</span>
            {t("activity.showingMiddle")}
            {raw.length}
            {t("activity.showingSuffix")}
          </p>
          <div className="flex gap-2">
            <button onClick={downloadCsv} disabled={filtered.length === 0} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-zinc-300 hover:bg-white/10 disabled:opacity-40">
              <Download className="size-4" /> CSV
            </button>
            <button onClick={clearLog} disabled={raw.length === 0} className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-zinc-300 hover:bg-white/10 disabled:opacity-40">
              <Trash2 className="size-4" /> {t("common.clear")}
            </button>
          </div>
        </div>

        <Panel title={t("activity.eventsCount").replace("{count}", String(filtered.length))}>
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-zinc-500">
              {raw.length === 0 ? t("activity.noActivity") : t("activity.noMatches")}
            </p>
          ) : (
            <div className="space-y-1">
              {filtered.map((entry) => (
                <LogRow key={entry.id} entry={entry} />
              ))}
            </div>
          )}
        </Panel>
      </PageShell>
    </>
  );
}

function LogRow({ entry }: { entry: ActivityEntry }) {
  const { t } = useI18n();
  const actionDef = ACTIONS[entry.action];
  const time = new Date(entry.at).toLocaleString("en-GB", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Kigali",
  });

  const roleLabel = (r: string) => {
    const k = `common.role.${r}`;
    const v = t(k);
    return v === k ? r : v;
  };

  return (
    <div className={cn(
      "flex flex-wrap items-start gap-3 rounded-lg border p-3 text-sm",
      entry.sensitive ? "border-red-400/20 bg-red-400/5" : "border-white/5 bg-white/[0.02]"
    )}>
      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/5 text-zinc-400">
        {entry.sensitive ? <ShieldAlert className="size-4 text-red-400" /> : <span className="text-xs font-bold">{entry.staff_name[0] ?? "?"}</span>}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="font-medium text-white">{entry.staff_name}</span>
          <span className="text-zinc-500">·</span>
          <span className="text-xs text-zinc-500">{roleLabel(entry.role)}</span>
          <span className="text-zinc-500">·</span>
          <span className="text-xs text-zinc-500">{time}</span>
          {actionDef?.group && (
            <>
              <span className="text-zinc-500">·</span>
              <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-zinc-400">{actionDef.group}</span>
            </>
          )}
        </div>
        <p className="mt-0.5 text-zinc-200">
          <span className="font-medium">{actionDef?.label ?? entry.action}</span>
          {entry.summary && entry.summary !== actionDef?.label && <span className="text-zinc-400">: {entry.summary}</span>}
        </p>
        {entry.details && <p className="mt-0.5 text-xs text-zinc-500">{entry.details}</p>}
        {entry.target && <p className="mt-0.5 text-xs text-zinc-500">{t("activity.targetLabel")} <span className="font-mono">{entry.target}</span></p>}
      </div>
    </div>
  );
}