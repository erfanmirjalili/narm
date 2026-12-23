import { describe, expect, it } from "vitest";
import {
  filledStarCount,
  isValidRatingValue,
  summariseRatingTotals,
  summariseRatings,
} from "./rating";

describe("rating rules", () => {
  it("accepts only integer values from 1 to 5", () => {
    expect([1, 2, 3, 4, 5].every(isValidRatingValue)).toBe(true);
    expect(isValidRatingValue(0)).toBe(false);
    expect(isValidRatingValue(6)).toBe(false);
    expect(isValidRatingValue(4.5)).toBe(false);
    expect(isValidRatingValue(Number.NaN)).toBe(false);
  });

  it("summarizes raw ratings and ignores invalid values", () => {
    expect(summariseRatings([5, 4, 4, 0, 9, 3.5])).toEqual({
      average: 4.3,
      count: 3,
    });
    expect(summariseRatings([])).toEqual({ average: null, count: 0 });
  });

  it("computes rounded averages from aggregate totals", () => {
    expect(summariseRatingTotals(9, 2)).toEqual({ average: 4.5, count: 2 });
    expect(summariseRatingTotals(10, 3)).toEqual({ average: 3.3, count: 3 });
    expect(summariseRatingTotals(0, 0)).toEqual({ average: null, count: 0 });
    expect(summariseRatingTotals(Number.NaN, 2)).toEqual({
      average: null,
      count: 0,
    });
  });

  it("rounds to a whole star for display", () => {
    expect(filledStarCount(4.5)).toBe(5);
    expect(filledStarCount(4.4)).toBe(4);
    expect(filledStarCount(0)).toBe(0);
    expect(filledStarCount(null)).toBe(0);
  });
});
