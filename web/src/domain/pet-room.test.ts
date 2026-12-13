import { describe, expect, it } from "vitest";
import {
  MAX_STREAK_HEARTS,
  petAsleepFor,
  sceneBucketFor,
  sceneBucketForHour,
  streakHearts,
} from "./pet-room";

describe("sceneBucketForHour", () => {
  it("maps the local hour to day, evening and night", () => {
    expect(sceneBucketForHour(7)).toBe("day");
    expect(sceneBucketForHour(16)).toBe("day");
    expect(sceneBucketForHour(17)).toBe("evening");
    expect(sceneBucketForHour(21)).toBe("evening");
    expect(sceneBucketForHour(22)).toBe("night");
    expect(sceneBucketForHour(0)).toBe("night");
    expect(sceneBucketForHour(6)).toBe("night");
  });

  it("falls back to the day scene for junk input", () => {
    expect(sceneBucketForHour(Number.NaN)).toBe("day");
  });
});

describe("sceneBucketFor", () => {
  it("reads the hour in the learner's own zone", () => {
    // 2026-12-10 20:00 UTC is 23:30 in Tehran (night).
    const instant = new Date("2026-12-10T20:00:00.000Z");
    expect(sceneBucketFor("Asia/Tehran", instant)).toBe("night");
    expect(sceneBucketFor("UTC", instant)).toBe("evening");
  });

  it("does not throw on an unknown zone", () => {
    expect(sceneBucketFor("Mars/Olympus", new Date())).toBe("day");
  });
});

describe("streakHearts", () => {
  it("keeps five taps and fills none at zero", () => {
    expect(streakHearts(0)).toEqual({ filled: 0, total: 5 });
    expect(streakHearts(-4)).toEqual({ filled: 0, total: 5 });
  });

  it("fills one heart per day up to the cap", () => {
    expect(streakHearts(1)).toEqual({ filled: 1, total: 5 });
    expect(streakHearts(3)).toEqual({ filled: 3, total: 5 });
    expect(streakHearts(MAX_STREAK_HEARTS)).toEqual({
      filled: MAX_STREAK_HEARTS,
      total: MAX_STREAK_HEARTS,
    });
    expect(streakHearts(12)).toEqual({
      filled: MAX_STREAK_HEARTS,
      total: MAX_STREAK_HEARTS,
    });
  });
});

describe("petAsleepFor", () => {
  const now = new Date("2026-12-10T12:00:00.000Z");

  it("wakes a learner who never started", () => {
    expect(petAsleepFor(null, now, "UTC")).toBe(false);
    expect(petAsleepFor(undefined, now, "UTC")).toBe(false);
  });

  it("sleeps after three or more quiet local days", () => {
    expect(petAsleepFor("2026-12-07", now, "UTC")).toBe(true);
    expect(petAsleepFor("2026-12-01", now, "UTC")).toBe(true);
  });

  it("stays awake within two days and works with Date input", () => {
    expect(petAsleepFor("2026-12-08", now, "UTC")).toBe(false);
    expect(petAsleepFor(new Date("2026-12-10T00:00:00.000Z"), now, "Tehran/Nowhere")).toBe(
      false,
    );
  });
});
