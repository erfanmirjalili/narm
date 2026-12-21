import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { THEME_OPTIONS } from "./theme";

/**
 * Regression guard for WCAG AA (4.5:1) text contrast on every palette.
 *
 * The test parses the real tokens out of `globals.css`, so a future palette
 * tweak cannot silently make a semantic token unreadable on one of the
 * surfaces or soft backgrounds it is paired with.
 */
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

const CSS_THEMES = ["dark", "light", "forest", "violet", "pink"] as const;
const MIN_RATIO = 4.5;
const SURFACES = ["bg", "surface", "surface-2", "surface-3"] as const;

const INK_PAIRS: Array<[foreground: string, background: string]> = [
  ["primary-ink", "primary-soft"],
  ["success-ink", "success-soft"],
  ["warning-ink", "warning-soft"],
  ["danger-ink", "danger-soft"],
  ["on-primary", "primary"],
  ["on-success", "success"],
  ["on-warning", "warning"],
  ["on-danger", "danger"],
];

function tokensFor(theme: string): Record<string, string> {
  const block = new RegExp(`\\[data-theme="${theme}"\\]\\s*\\{([\\s\\S]*?)\\}`).exec(css);
  if (!block) throw new Error(`Missing CSS block for theme "${theme}"`);
  const tokens: Record<string, string> = {};
  for (const match of block[1]!.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6});/g)) {
    tokens[match[1]!] = match[2]!.toLowerCase();
  }
  return tokens;
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((offset) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function contrast(foreground: string, background: string): number {
  const a = luminance(foreground);
  const b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

function requireToken(tokens: Record<string, string>, name: string, theme: string): string {
  const value = tokens[name];
  if (!value) throw new Error(`Theme "${theme}" is missing a hex token for --${name}`);
  return value;
}

function expectContrast(
  tokens: Record<string, string>,
  theme: string,
  foreground: string,
  background: string,
) {
  const fg = requireToken(tokens, foreground, theme);
  const bg = requireToken(tokens, background, theme);
  const ratio = contrast(fg, bg);
  expect(
    Number(ratio.toFixed(2)),
    `${theme}: --${foreground} (${fg}) on --${background} (${bg}) is ${ratio.toFixed(2)}:1`,
  ).toBeGreaterThanOrEqual(MIN_RATIO);
}

describe("theme token contrast (WCAG AA)", () => {
  it("defines a CSS block for every selectable theme plus the hidden light fallback", () => {
    for (const option of THEME_OPTIONS) {
      if (option.value === "system") continue;
      expect(() => tokensFor(option.value)).not.toThrow();
    }
    expect(() => tokensFor("light")).not.toThrow();
    for (const theme of CSS_THEMES) {
      expect(() => tokensFor(theme)).not.toThrow();
    }
    // Retired palettes should not leave dead CSS behind.
    expect(() => tokensFor("teal")).toThrow();
  });

  for (const theme of CSS_THEMES) {
    describe(theme, () => {
      const tokens = tokensFor(theme);

      it("keeps body text readable on every surface", () => {
        for (const foreground of ["text", "text-soft", "text-muted"]) {
          for (const background of SURFACES) {
            expectContrast(tokens, theme, foreground, background);
          }
        }
      });

      it("keeps base semantic colors readable on every surface", () => {
        for (const foreground of ["primary", "success", "warning", "danger"]) {
          for (const background of SURFACES) {
            expectContrast(tokens, theme, foreground, background);
          }
        }
      });

      it("keeps ink and on-color pairs readable on their soft/filled backgrounds", () => {
        for (const [foreground, background] of INK_PAIRS) {
          expectContrast(tokens, theme, foreground, background);
        }
      });
    });
  }

  it("keeps inverse hero/share surfaces readable", () => {
    const rootBlock = /:root\s*\{\s*--inverse-bg:[\s\S]*?\}/.exec(css);
    expect(rootBlock, "inverse token block").not.toBeNull();
    const inverse: Record<string, string> = {};
    for (const match of rootBlock![0].matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6});/g)) {
      inverse[match[1]!] = match[2]!.toLowerCase();
    }
    for (const foreground of [
      "inverse-text",
      "inverse-text-soft",
      "inverse-muted",
      "inverse-brand",
      "inverse-brand-strong",
      "inverse-success",
    ]) {
      expectContrast(inverse, "inverse", foreground, "inverse-bg");
    }
  });
});
