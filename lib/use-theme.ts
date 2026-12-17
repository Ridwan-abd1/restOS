"use client";
import { useCallback, useSyncExternalStore } from "react";
import {
  getTheme, setTheme as _setTheme, THEME_EVENT, THEMES, DEFAULT_THEME, type ThemeId,
} from "./theme";

function subscribe(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(THEME_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

const SERVER_SNAPSHOT: ThemeId = DEFAULT_THEME;
function getSnapshot(): ThemeId { return getTheme(); }

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
  const setTheme = useCallback((id: ThemeId) => _setTheme(id), []);
  const config = THEMES.find((t) => t.id === theme) ?? THEMES[0];
  return { theme, config, setTheme, themes: THEMES };
}