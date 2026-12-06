/** Kigali is UTC+2 all year. All "day" and "hour" math in the intelligence modules uses local time. */
export const DAY_MS = 86400000;
export const LOCAL_OFFSET_MS = 2 * 3600000;

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const WEEKDAYS_LONG = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const;

export const ms = (iso: string) => new Date(iso).getTime();
export const localHour = (t: number) => new Date(t + LOCAL_OFFSET_MS).getUTCHours();
/** Monday = 0 ... Sunday = 6 */
export const localWeekday = (t: number) => (new Date(t + LOCAL_OFFSET_MS).getUTCDay() + 6) % 7;
/** The moment (UTC ms) of local midnight for the day containing t */
export const localDayStart = (t: number) => Math.floor((t + LOCAL_OFFSET_MS) / DAY_MS) * DAY_MS - LOCAL_OFFSET_MS;
/** "2026-12-04" in local time */
export const localDateKey = (t: number) => new Date(t + LOCAL_OFFSET_MS).toISOString().slice(0, 10);
export const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;
export const shortDate = (t: number) =>
  new Date(t + LOCAL_OFFSET_MS).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });