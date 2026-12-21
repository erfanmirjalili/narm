/**
 * Theme preference shared by the browser script and the React switcher.
 *
 * Keeping the storage key and the resolution rule in one place means the
 * pre-paint script in `app/layout.tsx` and the UI can never disagree.
 */

export const THEME_STORAGE_KEY = "narm-theme";

/** Palettes a user can pick explicitly. */
export type ThemePreference = "dark" | "forest" | "violet" | "pink" | "system";
/**
 * Concrete `data-theme` values a page can end up rendering. `"light"` is a
 * hidden palette used only when "system" resolves on a light-preferring OS; it
 * is not offered in the picker.
 */
export type ResolvedTheme = Exclude<ThemePreference, "system"> | "light";

export const DEFAULT_THEME_PREFERENCE: ThemePreference = "dark";

/**
 * "Light mode" is a property of the palette, not of its name: only the hidden
 * `light` fallback renders light surfaces; every selectable palette is dark.
 */
export function isLightTheme(theme: ResolvedTheme): boolean {
  return theme === "light";
}

type ThemeOption = {
  value: ThemePreference;
  label: string;
  /** CSS gradient used as the colour preview inside the switcher. */
  swatch: string;
};

export const THEME_OPTIONS: ThemeOption[] = [
  {
    value: "dark",
    label: "تاریک",
    swatch: "linear-gradient(135deg, #070d1a 0 46%, #172138 46% 74%, #818cf8 74% 100%)",
  },
  {
    value: "system",
    label: "هماهنگ با سیستم",
    swatch: "linear-gradient(135deg, #f4f6fb 0 50%, #070d1a 50% 100%)",
  },
  {
    value: "forest",
    label: "جنگل",
    swatch: "linear-gradient(135deg, #07140f 0 46%, #123027 46% 74%, #4ade80 74% 100%)",
  },
  {
    value: "violet",
    label: "بنفشه",
    swatch: "linear-gradient(135deg, #0d0819 0 46%, #211638 46% 74%, #c084fc 74% 100%)",
  },
  {
    value: "pink",
    label: "صورتی",
    swatch: "linear-gradient(135deg, #170a12 0 46%, #4a1833 46% 74%, #ff7ab8 74% 100%)",
  },
];

export function isThemePreference(value: unknown): value is ThemePreference {
  return (
    value === "dark" ||
    value === "forest" ||
    value === "violet" ||
    value === "pink" ||
    value === "system"
  );
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === "system") {
    return systemPrefersDark ? "dark" : "light";
  }
  return preference;
}

/**
 * Runs before first paint so a saved theme is applied with no flash.
 * Kept tiny and dependency-free; the CSS default is dark if storage fails.
 * Retired values (formerly "light"/"teal") are ignored and fall back to dark.
 */
export const THEME_SCRIPT = `(function(){try{var key=${JSON.stringify(
  THEME_STORAGE_KEY,
)};var valid=["dark","forest","violet","pink","system"];var stored=localStorage.getItem(key);var pref=valid.indexOf(stored)>=0?stored:${JSON.stringify(
  DEFAULT_THEME_PREFERENCE,
)};var theme=pref==="system"?(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):pref;var root=document.documentElement;var light=theme==="light";root.setAttribute("data-theme",theme);root.classList.toggle("dark",!light);root.style.colorScheme=light?"light":"dark";}catch(e){}})();`;
