/**
 * Theme preference shared by the browser script and the React switcher.
 *
 * Keeping the storage key and the resolution rule in one place means the
 * pre-paint script in `app/layout.tsx` and the UI can never disagree.
 */

export const THEME_STORAGE_KEY = "narm-theme";

export type ThemePreference = "light" | "dark" | "forest" | "violet" | "system";
export type ResolvedTheme = Exclude<ThemePreference, "system">;

export const DEFAULT_THEME_PREFERENCE: ThemePreference = "dark";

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
    value: "light",
    label: "روشن",
    swatch: "linear-gradient(135deg, #f4f6fb 0 46%, #eef1f8 46% 74%, #4f46e5 74% 100%)",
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
];

export function isThemePreference(value: unknown): value is ThemePreference {
  return (
    value === "light" ||
    value === "dark" ||
    value === "forest" ||
    value === "violet" ||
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
 */
export const THEME_SCRIPT = `(function(){try{var key=${JSON.stringify(
  THEME_STORAGE_KEY,
)};var valid=["light","dark","forest","violet","system"];var stored=localStorage.getItem(key);var pref=valid.indexOf(stored)>=0?stored:${JSON.stringify(
  DEFAULT_THEME_PREFERENCE,
)};var theme=pref==="system"?(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):pref;var root=document.documentElement;root.setAttribute("data-theme",theme);root.classList.toggle("dark",theme!=="light");root.style.colorScheme=theme==="light"?"light":"dark";}catch(e){}})();`;
