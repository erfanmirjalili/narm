import { describe, expect, it } from "vitest";
import {
  BADGE_DEFINITIONS,
  badgeStatValue,
  evaluateBadgeCriteria,
  evaluateBadges,
  parseBadgeCriteria,
  type BadgeStats,
} from "./badges";

function stats(overrides: Partial<BadgeStats> = {}): BadgeStats {
  return {
    lessonsCompleted: 0,
    perfectQuizzes: 0,
    currentStreak: 0,
    level: 1,
    friends: 0,
    totalAnswers: 0,
    ...overrides,
  };
}

describe("parseBadgeCriteria", () => {
  it("accepts every documented criterion type", () => {
    expect(parseBadgeCriteria({ type: "lessons_completed" })).toEqual({
      type: "lessons_completed",
    });
    expect(parseBadgeCriteria({ type: "perfect_quizzes" })).toEqual({
      type: "perfect_quizzes",
    });
    expect(parseBadgeCriteria({ type: "current_streak" })).toEqual({
      type: "current_streak",
    });
    expect(parseBadgeCriteria({ type: "level" })).toEqual({ type: "level" });
    expect(parseBadgeCriteria({ type: "friends" })).toEqual({ type: "friends" });
    expect(parseBadgeCriteria({ type: "total_answers" })).toEqual({
      type: "total_answers",
    });
  });

  it("rejects malformed documents so a bad row can never award", () => {
    expect(parseBadgeCriteria(null)).toBeNull();
    expect(parseBadgeCriteria(undefined)).toBeNull();
    expect(parseBadgeCriteria("level")).toBeNull();
    expect(parseBadgeCriteria({})).toBeNull();
    expect(parseBadgeCriteria({ type: "teleport" })).toBeNull();
    expect(parseBadgeCriteria([{ type: "level" }])).toBeNull();
    expect(parseBadgeCriteria({ type: "level", extra: true })).not.toBeNull();
  });
});

describe("badgeStatValue", () => {
  it("reads the stat each criterion points at", () => {
    const snapshot = stats({
      lessonsCompleted: 3,
      perfectQuizzes: 4,
      currentStreak: 5,
      level: 6,
      friends: 7,
      totalAnswers: 8,
    });

    expect(badgeStatValue("lessons_completed", snapshot)).toBe(3);
    expect(badgeStatValue("perfect_quizzes", snapshot)).toBe(4);
    expect(badgeStatValue("current_streak", snapshot)).toBe(5);
    expect(badgeStatValue("level", snapshot)).toBe(6);
    expect(badgeStatValue("friends", snapshot)).toBe(7);
    expect(badgeStatValue("total_answers", snapshot)).toBe(8);
  });
});

describe("evaluateBadgeCriteria", () => {
  it("awards at the threshold, not before it", () => {
    const criteria = { type: "level" as const };

    expect(evaluateBadgeCriteria(criteria, 5, stats({ level: 4 }))).toBe(false);
    expect(evaluateBadgeCriteria(criteria, 5, stats({ level: 5 }))).toBe(true);
    expect(evaluateBadgeCriteria(criteria, 5, stats({ level: 9 }))).toBe(true);
  });

  it("never awards on a non-positive or non-finite threshold", () => {
    const criteria = { type: "level" as const };

    expect(evaluateBadgeCriteria(criteria, 0, stats({ level: 99 }))).toBe(false);
    expect(evaluateBadgeCriteria(criteria, -3, stats({ level: 99 }))).toBe(false);
    expect(evaluateBadgeCriteria(criteria, Number.NaN, stats({ level: 99 }))).toBe(false);
  });
});

describe("evaluateBadges", () => {
  it("starts with nothing earned and reaches the full set", () => {
    expect(evaluateBadges(BADGE_DEFINITIONS, stats())).toEqual([]);

    const fullyEarned = evaluateBadges(
      BADGE_DEFINITIONS,
      stats({
        lessonsCompleted: 10,
        perfectQuizzes: 3,
        currentStreak: 30,
        level: 5,
        friends: 2,
        totalAnswers: 150,
      }),
    );

    expect(fullyEarned).toEqual(BADGE_DEFINITIONS.map((badge) => badge.code));
  });

  it("keeps starter badge codes unique and thresholds positive", () => {
    const codes = BADGE_DEFINITIONS.map((badge) => badge.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const badge of BADGE_DEFINITIONS) {
      expect(badge.threshold).toBeGreaterThan(0);
      expect(parseBadgeCriteria(badge.criteria)).not.toBeNull();
    }
  });
});
