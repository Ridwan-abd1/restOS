const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const pad = (n: number) => String(n).padStart(2, "0");

function toDate(value: string | number | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

/** 30 Nov 2026 */
export function formatDate(value: string | number | Date): string {
  const d = toDate(value);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** 30 Nov */
export function formatDayMonth(value: string | number | Date): string {
  const d = toDate(value);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** Nov */
export function formatMonth(value: string | number | Date): string {
  const d = toDate(value);
  if (Number.isNaN(d.getTime())) return "—";
  return MONTHS[d.getMonth()];
}

/** Nov 26 */
export function formatMonthYear(value: string | number | Date): string {
  const d = toDate(value);
  if (Number.isNaN(d.getTime())) return "—";
  return `${MONTHS[d.getMonth()]} ${String(d.getFullYear()).slice(2)}`;
}

/** 30 Nov 2026 · 19:42 */
export function formatDateTime(value: string | number | Date): string {
  const d = toDate(value);
  if (Number.isNaN(d.getTime())) return "—";
  return `${formatDate(d)} · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 1 Nov 2026 → 30 Nov 2026 */
export function formatRangeLabel(start: Date, end: Date): string {
  return `${formatDate(start)} → ${formatDate(end)}`;
}

/** yyyy-mm-dd — for <input type="date"> values and bucket keys */
export function dayKey(value: string | number | Date): string {
  const d = toDate(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** yyyy-mm — bucket key */
export function monthKey(value: string | number | Date): string {
  const d = toDate(value);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function startOfDay(value: string | number | Date): Date {
  const d = new Date(toDate(value));
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfDay(value: string | number | Date): Date {
  const d = new Date(toDate(value));
  d.setHours(23, 59, 59, 999);
  return d;
}

/* ---- Money helpers live in lib/currency.ts; re-exported here for convenience ---- */
export {
  formatMoney,
  formatMoneyCompact,
  formatRwf,
  formatUsd,
} from "./currency";
