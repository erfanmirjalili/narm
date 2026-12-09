import { describe, expect, it } from "vitest";
import {
  isThemePreference,
  resolveTheme,
  THEME_SCRIPT,
  THEME_STORAGE_KEY,
} from "./theme";

describe("theme preference", () => {
  it("accepts only the three known values", () => {
    expect(isThemePreference("light")).toBe(true);
    expect(isThemePreference("dark")).toBe(true);
    expect(isThemePreference("system")).toBe(true);
    expect(isThemePreference("sepia")).toBe(false);
    expect(isThemePreference(null)).toBe(false);
  });

  it("ignores the system preference when the user picked a side", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("follows the system preference in system mode", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
  });

  it("embeds the shared storage key in the pre-paint script", () => {
    expect(THEME_SCRIPT).toContain(THEME_STORAGE_KEY);
    expect(THEME_SCRIPT).toContain('classList.toggle("dark"');
  });
});
