import { describe, expect, it } from "vitest";
import {
  DEFAULT_THEME_PREFERENCE,
  isLightTheme,
  isThemePreference,
  resolveTheme,
  THEME_OPTIONS,
  THEME_SCRIPT,
  THEME_STORAGE_KEY,
} from "./theme";

describe("theme preference", () => {
  it("accepts only the selectable palettes and system", () => {
    expect(isThemePreference("dark")).toBe(true);
    expect(isThemePreference("system")).toBe(true);
    expect(isThemePreference("forest")).toBe(true);
    expect(isThemePreference("violet")).toBe(true);
    expect(isThemePreference("pink")).toBe(true);
    // Retired palettes are no longer valid preferences and fall back to dark.
    expect(isThemePreference("light")).toBe(false);
    expect(isThemePreference("teal")).toBe(false);
    expect(isThemePreference("sepia")).toBe(false);
    expect(isThemePreference(null)).toBe(false);
  });

  it("ignores the system preference when the user picked a side", () => {
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("forest", false)).toBe("forest");
    expect(resolveTheme("violet", true)).toBe("violet");
    expect(resolveTheme("pink", true)).toBe("pink");
  });

  it("follows the system preference in system mode", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    // Light is kept only as the hidden system-light fallback.
    expect(resolveTheme("system", false)).toBe("light");
  });

  it("knows which palettes render light", () => {
    expect(isLightTheme("light")).toBe(true);
    expect(isLightTheme("dark")).toBe(false);
    expect(isLightTheme("forest")).toBe(false);
    expect(isLightTheme("violet")).toBe(false);
    expect(isLightTheme("pink")).toBe(false);
  });

  it("offers the default dark theme plus four alternatives", () => {
    expect(DEFAULT_THEME_PREFERENCE).toBe("dark");
    expect(THEME_OPTIONS.map((option) => option.value)).toEqual([
      "dark",
      "system",
      "forest",
      "violet",
      "pink",
    ]);
    expect(THEME_OPTIONS.map((option) => option.label)).not.toContain("روشن");
    expect(THEME_OPTIONS.map((option) => option.label)).not.toContain("فیروزه‌ای");
    for (const option of THEME_OPTIONS) {
      expect(option.swatch).toContain("linear-gradient");
    }
  });

  it("embeds the storage key and data-theme in the pre-paint script", () => {
    expect(THEME_SCRIPT).toContain(THEME_STORAGE_KEY);
    expect(THEME_SCRIPT).toContain('setAttribute("data-theme"');
    expect(THEME_SCRIPT).toContain('classList.toggle("dark"');
    expect(THEME_SCRIPT).toContain('"forest"');
    expect(THEME_SCRIPT).toContain('"violet"');
    expect(THEME_SCRIPT).toContain('"pink"');
  });
});
