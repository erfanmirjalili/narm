import { describe, expect, it } from "vitest";
import {
  RULES,
  levelFromXp,
  quizXp,
  xpForLevel,
  xpIntoLevel,
  xpToNextLevel,
} from "./rules";

describe("xpForLevel", () => {
  it("starts at zero for level 1", () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(0)).toBe(0);
    expect(xpForLevel(-5)).toBe(0);
  });

  it("follows the 50 * (L-1) * L curve", () => {
    expect(xpForLevel(2)).toBe(100);
    expect(xpForLevel(3)).toBe(300);
    expect(xpForLevel(4)).toBe(600);
    expect(xpForLevel(5)).toBe(1000);
  });
});

describe("levelFromXp", () => {
  it("treats non-positive XP as level 1", () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(-20)).toBe(1);
    expect(levelFromXp(Number.NaN)).toBe(1);
  });

  it("moves to the next level exactly at the threshold", () => {
    expect(levelFromXp(99)).toBe(1);
    expect(levelFromXp(100)).toBe(2);
    expect(levelFromXp(299)).toBe(2);
    expect(levelFromXp(300)).toBe(3);
    expect(levelFromXp(599)).toBe(3);
    expect(levelFromXp(600)).toBe(4);
  });
});

describe("level progress helpers", () => {
  it("reports XP inside the current level", () => {
    expect(xpIntoLevel(0)).toBe(0);
    expect(xpIntoLevel(150)).toBe(50);
    expect(xpIntoLevel(300)).toBe(0);
  });

  it("reports XP required for the next level", () => {
    expect(xpToNextLevel(0)).toBe(100);
    expect(xpToNextLevel(150)).toBe(200);
    expect(xpToNextLevel(300)).toBe(300);
  });
});

describe("quizXp", () => {
  const base = { total: 4, alreadyCompleted: false, dailyXpSoFar: 0 };

  it("pays lesson XP plus per-correct XP", () => {
    const result = quizXp({ ...base, correct: 2 });
    expect(result.awarded).toBe(RULES.lessonCompleteXp + 2 * RULES.correctAnswerXp);
    expect(result.breakdown).toEqual({
      lesson: 10,
      correctAnswers: 10,
      perfectBonus: 0,
    });
  });

  it("adds the perfect bonus on a first, flawless completion", () => {
    const result = quizXp({ ...base, correct: 4 });
    expect(result.breakdown.perfectBonus).toBe(RULES.perfectBonusXp);
    expect(result.awarded).toBe(10 + 20 + 10);
  });

  it("pays nothing for repeating a completed lesson", () => {
    const result = quizXp({ ...base, correct: 4, alreadyCompleted: true });
    expect(result.awarded).toBe(0);
    expect(result.capped).toBe(false);
  });

  it("applies the daily cap and reports it", () => {
    const result = quizXp({ ...base, correct: 4, dailyXpSoFar: 295 });
    expect(result.raw).toBe(40);
    expect(result.awarded).toBe(5);
    expect(result.capped).toBe(true);
  });

  it("never awards negative XP when the cap is already exceeded", () => {
    const result = quizXp({ ...base, correct: 4, dailyXpSoFar: 1000 });
    expect(result.awarded).toBe(0);
    expect(result.capped).toBe(true);
  });

  it("clamps impossible scores to the question count", () => {
    const result = quizXp({ ...base, correct: 99 });
    expect(result.breakdown.correctAnswers).toBe(4 * RULES.correctAnswerXp);
  });

  it("does not give the perfect bonus for an empty quiz", () => {
    const result = quizXp({ ...base, total: 0, correct: 0 });
    expect(result.breakdown.perfectBonus).toBe(0);
  });
});
