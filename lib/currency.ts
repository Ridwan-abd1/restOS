/**
 * Currency layer for RestoOS.
 *
 * RULE: all money in storage is ALWAYS in RWF (the restaurant's own currency).
 * USD is a display-only view:  usd = rwf / rate
 * where `rate` = how many RWF equal 1 USD, typed by the user in Settings.
 *
 * This file has no React in it, so seed.ts, storage.ts and plain functions can use it.
 * Components should use the `useCurrency()` hook from "@/lib/use-currency".
 *
 * SCOPED PER-BRANCH: each branch can display its own currency/rate.
 */

import { scopedKey } from "./branches/store";

export type DisplayCurrency = "RWF" | "USD";

export interface CurrencySettings {
  display: DisplayCurrency;
  /** RWF per 1 USD */
  rate: number;
  /** ISO time the rate was last changed by the user ("" = never) */
  rateUpdatedAt: string;
}

export const CURRENCY_STORAGE_KEY = "currencySettings";
export const CURRENCY_EVENT = "currencyChange";

/** Placeholder only. The owner should type today's real rate in Settings. */
export const DEFAULT_RATE = 1450;

export const DEFAULT_CURRENCY_SETTINGS: CurrencySettings = {
  display: "RWF",
  rate: DEFAULT_RATE,
  rateUpdatedAt: "",
};

const safe = (n: number): number => (Number.isFinite(n) ? n : 0);

/** Turns the raw localStorage string into valid settings (never throws). */
export function parseCurrencySettings(raw: string | null | undefined): CurrencySettings {
  if (!raw) return DEFAULT_CURRENCY_SETTINGS;
  try {
    const p = JSON.parse(raw) as Partial<CurrencySettings>;
    const rate =
      typeof p.rate === "number" && Number.isFinite(p.rate) && p.rate > 0 ? p.rate : DEFAULT_RATE;
    return {
      display: p.display === "USD" ? "USD" : "RWF",
      rate,
      rateUpdatedAt: typeof p.rateUpdatedAt === "string" ? p.rateUpdatedAt : "",
    };
  } catch {
    return DEFAULT_CURRENCY_SETTINGS;
  }
}

export function getCurrencySettings(): CurrencySettings {
  if (typeof window === "undefined") return DEFAULT_CURRENCY_SETTINGS;
  try {
    return parseCurrencySettings(localStorage.getItem(scopedKey(CURRENCY_STORAGE_KEY)));
  } catch {
    return DEFAULT_CURRENCY_SETTINGS;
  }
}

/**
 * Save the display currency and/or the exchange rate.
 * A rate that is not a positive number is ignored.
 */
export function saveCurrencySettings(
  update: Partial<Pick<CurrencySettings, "display" | "rate">>
): CurrencySettings {
  const current = getCurrencySettings();
  const next: CurrencySettings = { ...current };

  if (update.display === "RWF" || update.display === "USD") {
    next.display = update.display;
  }
  if (typeof update.rate === "number" && Number.isFinite(update.rate) && update.rate > 0) {
    if (update.rate !== current.rate) next.rateUpdatedAt = new Date().toISOString();
    next.rate = update.rate;
  }

  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(scopedKey(CURRENCY_STORAGE_KEY), JSON.stringify(next));
      window.dispatchEvent(new Event(CURRENCY_EVENT));
    } catch {
      /* storage unavailable: keep going with the in-memory value */
    }
  }
  return next;
}

/* ------------------------------------------------------------------ */
/* Conversions                                                         */
/* ------------------------------------------------------------------ */

/** RWF (stored) -> number in the display currency */
export function toDisplay(rwf: number, s: CurrencySettings = getCurrencySettings()): number {
  return s.display === "USD" ? safe(rwf) / s.rate : safe(rwf);
}

/** number typed by the user in the display currency -> RWF (to store) */
export function fromDisplay(value: number, s: CurrencySettings = getCurrencySettings()): number {
  return s.display === "USD" ? Number((safe(value) * s.rate).toFixed(2)) : safe(value);
}

/* ------------------------------------------------------------------ */
/* Formatting                                                          */
/* ------------------------------------------------------------------ */

const rwfFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "RWF",
  maximumFractionDigits: 0,
});

const usdFormat = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const rwfCompact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "RWF",
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

const usdCompact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

/** Always RWF, whatever the screen shows. Use this for MoMo messages. e.g. RWF 15,000 */
export function formatRwf(rwf: number): string {
  const n = safe(rwf);
  return rwfFormat.format(Math.abs(n) < 0.5 ? 0 : n);
}

/** Always USD. e.g. $10.34 */
export function formatUsd(usd: number): string {
  const n = safe(usd);
  return usdFormat.format(Math.abs(n) < 0.005 ? 0 : n);
}

/** Money stored in RWF, shown in the user's chosen currency. */
export function formatMoney(rwf: number, s: CurrencySettings = getCurrencySettings()): string {
  return s.display === "USD" ? formatUsd(safe(rwf) / s.rate) : formatRwf(rwf);
}

/** Short form for chart axes. e.g. RWF 1.2M or $12.4K */
export function formatMoneyCompact(
  rwf: number,
  s: CurrencySettings = getCurrencySettings()
): string {
  return s.display === "USD"
    ? usdCompact.format(safe(rwf) / s.rate)
    : rwfCompact.format(safe(rwf));
}

/** "RWF" or "$": handy for form labels like "Cost per unit (RWF)". */
export function currencyLabel(s: CurrencySettings = getCurrencySettings()): string {
  return s.display === "USD" ? "$" : "RWF";
}

/** e.g. "1 USD = 1,450 RWF" */
export function exchangeRateLabel(s: CurrencySettings = getCurrencySettings()): string {
  return `1 USD = ${s.rate.toLocaleString("en-US", { maximumFractionDigits: 2 })} RWF`;
}