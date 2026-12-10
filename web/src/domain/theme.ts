/**
 * Theme preference shared by the browser script and the React toggle.
 *
 * Keeping the storage key and the resolution rule in one place means the
 * pre-paint script in `app/layout.tsx` and the UI can never disagree.
 */

export const THEME_STORAGE_KEY = "narm-theme";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: "light", label: "روشن" },
  { value: "dark", label: "تاریک" },
  { value: "system", label: "هماهنگ با سیستم" },
];

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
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
 * Runs before first paint so a dark-mode user never sees a white flash.
 * Kept tiny and dependency-free; failures fall back to the light default.
 */
export const THEME_SCRIPT = `(function(){try{var key=${JSON.stringify(
  THEME_STORAGE_KEY,
)};var stored=localStorage.getItem(key);var pref=stored==="light"||stored==="dark"||stored==="system"?stored:"system";var dark=pref==="dark"||(pref==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);var root=document.documentElement;root.classList.toggle("dark",dark);root.style.colorScheme=dark?"dark":"light";}catch(e){}})();`;
