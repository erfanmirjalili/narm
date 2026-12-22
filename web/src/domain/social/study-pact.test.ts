import { describe, expect, it } from "vitest";
import {
  STUDY_PACT_TARGET,
  isValidPactTarget,
  pactProgress,
  pactProgressLabel,
  studyPactPair,
  studyPactWeek,
} from "./study-pact";

describe("studyPactPair", () => {
  it("normalizes the pair by sorted id", () => {
    expect(studyPactPair("b", "a")).toEqual({
      pairKey: "a:b",
      requesterId: "a",
      responderId: "b",
    });
    expect(studyPactPair("a", "b")).toEqual({
      pairKey: "a:b",
      requesterId: "a",
      responderId: "b",
    });
  });

  it("rejects missing or identical ids", () => {
    expect(studyPactPair("a", "a")).toBeNull();
    expect(studyPactPair("", "b")).toBeNull();
    expect(studyPactPair("a", "")).toBeNull();
  });
});

describe("studyPactWeek", () => {
  it("uses the Saturday-based social week", () => {
    // 2026-12-22 is Tuesday; Saturday is 2026-12-19.
    const week = studyPactWeek(new Date("2026-12-22T10:00:00.000Z"));
    expect(week.startDay).toBe("2026-12-19");
    expect(week.start.toISOString()).toBe("2026-12-18T20:30:00.000Z");
    expect(week.end.toISOString()).toBe("2026-12-25T20:30:00.000Z");
  });
});

describe("isValidPactTarget", () => {
  it("accepts integers inside 1..7 only", () => {
    expect(isValidPactTarget(STUDY_PACT_TARGET.min)).toBe(true);
    expect(isValidPactTarget(STUDY_PACT_TARGET.max)).toBe(true);
    expect(isValidPactTarget(0)).toBe(false);
    expect(isValidPactTarget(8)).toBe(false);
    expect(isValidPactTarget(2.5)).toBe(false);
    expect(isValidPactTarget(Number.NaN)).toBe(false);
  });
});

describe("pactProgress", () => {
  it("clamps completed below zero and target below one", () => {
    const progress = pactProgress(-3, 0);
    expect(progress.completed).toBe(0);
    expect(progress.target).toBe(1);
    expect(progress.reached).toBe(false);
    expect(progress.percent).toBe(0);
  });

  it("computes percent and remaining below target", () => {
    expect(pactProgress(2, 5)).toEqual({
      completed: 2,
      target: 5,
      remaining: 3,
      percent: 40,
      reached: false,
    });
  });

  it("marks reached at or above target with 100 percent", () => {
    for (const completed of [4, 9]) {
      expect(pactProgress(completed, 4)).toEqual({
        completed,
        target: 4,
        remaining: 0,
        percent: 100,
        reached: true,
      });
    }
  });

  it("has a reached and an in-progress label", () => {
    expect(pactProgressLabel(pactProgress(2, 5))).toContain("از");
    expect(pactProgressLabel(pactProgress(5, 5))).toContain("عهد");
  });
});
