import { describe, expect, it } from "vitest";
import {
  DEFAULT_THEME_PREFERENCE,
  isThemePreference,
  resolveTheme,
  THEME_OPTIONS,
  THEME_SCRIPT,
  THEME_STORAGE_KEY,
} from "./theme";

describe("theme preference", () => {
  it("accepts only the known values", () => {
    expect(isThemePreference("light")).toBe(true);
    expect(isThemePreference("dark")).toBe(true);
    expect(isThemePreference("system")).toBe(true);
    expect(isThemePreference("forest")).toBe(true);
    expect(isThemePreference("violet")).toBe(true);
    expect(isThemePreference("sepia")).toBe(false);
    expect(isThemePreference(null)).toBe(false);
  });

  it("ignores the system preference when the user picked a side", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
    expect(resolveTheme("forest", false)).toBe("forest");
    expect(resolveTheme("violet", true)).toBe("violet");
  });

  it("follows the system preference in system mode", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });

  it("offers the default dark theme plus four alternatives", () => {
    expect(DEFAULT_THEME_PREFERENCE).toBe("dark");
    expect(THEME_OPTIONS.map((option) => option.value)).toEqual([
      "dark",
      "light",
      "system",
      "forest",
      "violet",
    ]);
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
  });
});
