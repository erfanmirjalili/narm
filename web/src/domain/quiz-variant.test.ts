import { describe, expect, it } from "vitest";
import { pickVariant } from "./quiz-variant";

describe("pickVariant", () => {
  it("starts at the first variant", () => {
    expect(pickVariant(0, 2)).toBe(1);
  });

  it("rotates deterministically through the variants", () => {
    expect(pickVariant(1, 2)).toBe(2);
    expect(pickVariant(2, 2)).toBe(1);
    expect(pickVariant(3, 2)).toBe(2);

    expect(pickVariant(0, 3)).toBe(1);
    expect(pickVariant(1, 3)).toBe(2);
    expect(pickVariant(2, 3)).toBe(3);
    expect(pickVariant(3, 3)).toBe(1);
  });

  it("falls back to the first variant when only one exists", () => {
    expect(pickVariant(0, 1)).toBe(1);
    expect(pickVariant(9, 1)).toBe(1);
  });

  it("handles invalid counters safely", () => {
    expect(pickVariant(-4, 2)).toBe(1);
    expect(pickVariant(Number.NaN, 2)).toBe(1);
    expect(pickVariant(1.9, 2)).toBe(2);
    expect(pickVariant(1, 0)).toBe(1);
    expect(pickVariant(1, Number.NaN)).toBe(1);
  });
});
