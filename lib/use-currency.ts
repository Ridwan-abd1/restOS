"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  CURRENCY_EVENT,
  CURRENCY_STORAGE_KEY,
  DEFAULT_CURRENCY_SETTINGS,
  DEFAULT_RATE,
  saveCurrencySettings,
  formatMoney,
  formatMoneyCompact,
  currencyLabel,
  toDisplay as toDisplayFn,
  fromDisplay as fromDisplayFn,
  type CurrencySettings,
} from "./currency";
import { scopedKey } from "./branches/store";

function subscribe(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(CURRENCY_EVENT, callback);
  window.addEventListener("branch-changed", callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(CURRENCY_EVENT, callback);
    window.removeEventListener("branch-changed", callback);
    window.removeEventListener("storage", callback);
  };
}

// Stable server snapshot — MUST match what SSR renders.
const SERVER_SNAPSHOT = "";

function getSnapshot(): string {
  if (typeof window === "undefined") return SERVER_SNAPSHOT;
  try {
    return localStorage.getItem(scopedKey(CURRENCY_STORAGE_KEY)) ?? SERVER_SNAPSHOT;
  } catch {
    return SERVER_SNAPSHOT;
  }
}

export function useCurrency() {
  const raw = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);

  // When raw is "" (SSR + hydration phase), return the PURE default constant.
  // NEVER call getCurrencySettings() here — it reads localStorage during render,
  // which causes a hydration mismatch because the server sees defaults while
  // the client sees the user's real values.
  const settings = useMemo<CurrencySettings>(() => {
    if (!raw) return DEFAULT_CURRENCY_SETTINGS;
    try {
      const parsed = JSON.parse(raw) as Partial<CurrencySettings>;
      const rate =
        typeof parsed.rate === "number" && Number.isFinite(parsed.rate) && parsed.rate > 0
          ? parsed.rate
          : DEFAULT_RATE;
      return {
        display: parsed.display === "USD" ? "USD" : "RWF",
        rate,
        rateUpdatedAt: typeof parsed.rateUpdatedAt === "string" ? parsed.rateUpdatedAt : "",
      };
    } catch {
      return DEFAULT_CURRENCY_SETTINGS;
    }
  }, [raw]);

  const setCurrency = useCallback(
    (update: Partial<Pick<CurrencySettings, "display" | "rate">>) => {
      saveCurrencySettings(update);
    },
    []
  );

  const money = useCallback((rwf: number) => formatMoney(rwf, settings), [settings]);
  const compact = useCallback((rwf: number) => formatMoneyCompact(rwf, settings), [settings]);
  const toDisplay = useCallback((rwf: number) => toDisplayFn(rwf, settings), [settings]);
  const fromDisplay = useCallback((value: number) => fromDisplayFn(value, settings), [settings]);
  const symbol = currencyLabel(settings);

  return {
    settings,
    display: settings.display,
    rate: settings.rate,
    money,
    compact,
    toDisplay,
    fromDisplay,
    symbol,
    setCurrency,
  };
}