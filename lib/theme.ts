export type ThemeId = "emerald" | "liquid-frost" | "savanna-ember";

export interface ThemeConfig {
  id: ThemeId;
  swatch: { bg: string; accent: string; text: string };
}

export const THEMES: ThemeConfig[] = [
  { id: "emerald", swatch: { bg: "#09090b", accent: "#10b981", text: "#fafafa" } },
  { id: "liquid-frost", swatch: { bg: "#dce2e7", accent: "#8295a9", text: "#43515e" } },
  { id: "savanna-ember", swatch: { bg: "#fff6ec", accent: "#cf3028", text: "#241713" } },
];

export const DEFAULT_THEME: ThemeId = "emerald";
export const THEME_STORAGE_KEY = "resto_theme";
export const THEME_EVENT = "theme-change";

const THEME_CLASSES = ["theme-liquid-frost", "theme-savanna-ember"];

function isValidTheme(v: unknown): v is ThemeId {
  return v === "emerald" || v === "liquid-frost" || v === "savanna-ember";
}

export function getTheme(): ThemeId {
  if (typeof window === "undefined") return DEFAULT_THEME;
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    return isValidTheme(raw) ? raw : DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function applyTheme(id: ThemeId): void {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  html.classList.add("dark"); // Keep the original Emerald base theme active by default.
  html.dataset.theme = id;
  for (const cls of THEME_CLASSES) html.classList.remove(cls);
  if (id === "liquid-frost") html.classList.add("theme-liquid-frost");
  if (id === "savanna-ember") html.classList.add("theme-savanna-ember");
}

export function setTheme(id: ThemeId): void {
  if (typeof window === "undefined") return;
  try { localStorage.setItem(THEME_STORAGE_KEY, id); } catch { /* ignore */ }
  applyTheme(id);
  window.dispatchEvent(new Event(THEME_EVENT));
}

/** Runs in <head> before React hydrates → no flash of the wrong theme. */
export const THEME_BOOTSTRAP_SCRIPT =
  `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}")||"${DEFAULT_THEME}";if(t!=="emerald"&&t!=="liquid-frost"&&t!=="savanna-ember")t="${DEFAULT_THEME}";var h=document.documentElement;h.classList.add("dark");h.dataset.theme=t;h.classList.remove("theme-liquid-frost","theme-savanna-ember");if(t==="liquid-frost")h.classList.add("theme-liquid-frost");if(t==="savanna-ember")h.classList.add("theme-savanna-ember");}catch(e){}})();`;