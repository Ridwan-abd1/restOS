"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  CURRENCY_EVENT,
  CURRENCY_STORAGE_KEY,
  currencyLabel,
  formatMoney,
  formatMoneyCompact,
  fromDisplay,
  parseCurrencySettings,
  saveCurrencySettings,
  toDisplay,
} from "./currency";

function subscribe(onChange: () => void) {
  window.addEventListener(CURRENCY_EVENT, onChange);
  window.addEventListener("storage", onChange); // other tabs
  return () => {
    window.removeEventListener(CURRENCY_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// Snapshots are plain strings so React can compare them safely.
const getSnapshot = (): string => {
  try {
    return localStorage.getItem(CURRENCY_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
};
const getServerSnapshot = (): string => "";

/**
 * Usage in a component:
 *   const { money, symbol } = useCurrency();
 *   <p>{money(item.price)}</p>              // price is stored in RWF
 *   onChange={(e) => setPrice(fromDisplay(Number(e.target.value)))}
 * Every component using it updates instantly when Settings changes currency or rate.
 */
export function useCurrency() {
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const settings = useMemo(() => parseCurrencySettings(raw), [raw]);

  const money = useCallback((rwf: number) => formatMoney(rwf, settings), [settings]);
  const compact = useCallback((rwf: number) => formatMoneyCompact(rwf, settings), [settings]);
  const show = useCallback((rwf: number) => toDisplay(rwf, settings), [settings]);
  const parse = useCallback((value: number) => fromDisplay(value, settings), [settings]);

  return {
    settings,
    display: settings.display,
    rate: settings.rate,
    symbol: currencyLabel(settings),
    /** RWF amount -> formatted text in the chosen currency */
    money,
    /** RWF amount -> short text for chart axes */
    compact,
    /** RWF amount -> number in the chosen currency (for input fields) */
    toDisplay: show,
    /** number typed in the chosen currency -> RWF to store */
    fromDisplay: parse,
    setCurrency: saveCurrencySettings,
  };
}
