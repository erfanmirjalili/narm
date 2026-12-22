import { describe, expect, it } from "vitest";
import {
  PORTFOLIO_CAVEAT,
  PORTFOLIO_MAX_POINTS,
  describePortfolioRubric,
  evaluateLessonRubric,
  evaluatePortfolio,
  summarizePortfolio,
  type PortfolioEvidenceRow,
} from "./portfolio";

const DAY1 = new Date("2026-12-10T09:00:00.000Z");
const DAY2 = new Date("2026-12-11T09:00:00.000Z");
const DAY3 = new Date("2026-12-12T09:00:00.000Z");

function evidence(
  overrides: Partial<PortfolioEvidenceRow> = {},
): PortfolioEvidenceRow {
  return {
    lessonId: "lesson-a",
    questionId: "q1",
    kind: "APPLY",
    isCorrect: true,
    helpLevel: "NONE",
    occurredAt: DAY1,
    ...overrides,
  };
}

describe("portfolio evidence rubric", () => {
  it("starts empty with zero points and explicit criterion labels", () => {
    const rubric = evaluateLessonRubric("lesson-a", [], { timeZone: "UTC" });
    expect(rubric.points).toBe(0);
    expect(rubric.maxPoints).toBe(PORTFOLIO_MAX_POINTS);
    expect(rubric.band).toBe("empty");
    expect(rubric.bandLabel).toBe("بدون شاهد");
    expect(rubric.evidenceCount).toBe(0);
    expect(rubric.lastEvidenceAt).toBeNull();
    expect(rubric.criteria.map((item) => item.key)).toEqual([
      "diagnose",
      "apply",
      "delayed",
      "spacing",
    ]);
    expect(rubric.criteria.every((item) => item.level === 0)).toBe(true);
    expect(describePortfolioRubric(rubric)).toContain("۰ از ۸");
  });

  it("scores each criterion from persisted evidence facts", () => {
    const rows = [
      evidence({
        kind: "DIAGNOSE",
        isCorrect: true,
        occurredAt: DAY1,
      }),
      evidence({
        kind: "APPLY",
        isCorrect: true,
        helpLevel: "NONE",
        occurredAt: DAY1,
      }),
      evidence({
        kind: "DELAYED",
        isCorrect: true,
        helpLevel: "NONE",
        occurredAt: DAY2,
      }),
      evidence({
        kind: "APPLY",
        isCorrect: false,
        helpLevel: "HINT",
        occurredAt: DAY3,
      }),
    ];
    const rubric = evaluateLessonRubric("lesson-a", rows, {
      timeZone: "UTC",
    });
    const byKey = new Map(rubric.criteria.map((item) => [item.key, item]));

    expect(byKey.get("diagnose")).toMatchObject({
      level: 2,
      points: 2,
      evidenceCount: 1,
      correctCount: 1,
      levelLabel: "تشخیص درست",
    });
    expect(byKey.get("apply")).toMatchObject({
      level: 2,
      evidenceCount: 2,
      correctCount: 1,
    });
    expect(byKey.get("delayed")?.level).toBe(2);
    expect(byKey.get("spacing")?.level).toBe(2);
    expect(rubric.points).toBe(8);
    expect(rubric.band).toBe("complete");
    expect(rubric.lastEvidenceAt?.toISOString()).toBe(DAY3.toISOString());
    expect(rubric.evidenceCount).toBe(4);
  });

  it("awards partial credit for recorded but not yet independent evidence", () => {
    const rows = [
      evidence({ kind: "DIAGNOSE", isCorrect: false, occurredAt: DAY1 }),
      evidence({
        kind: "APPLY",
        isCorrect: true,
        helpLevel: "HINT",
        occurredAt: DAY1,
      }),
      evidence({
        kind: "DELAYED",
        isCorrect: false,
        helpLevel: "NONE",
        occurredAt: DAY2,
      }),
      evidence({
        kind: "CONFIDENCE",
        isCorrect: true,
        occurredAt: DAY2,
      }),
    ];
    const rubric = evaluateLessonRubric("lesson-a", rows, {
      timeZone: "UTC",
    });
    const byKey = new Map(rubric.criteria.map((item) => [item.key, item]));
    expect(byKey.get("diagnose")?.level).toBe(1);
    expect(byKey.get("apply")?.level).toBe(1);
    expect(byKey.get("delayed")?.level).toBe(1);
    expect(byKey.get("spacing")?.level).toBe(1);
    expect(rubric.points).toBe(4);
    expect(rubric.band).toBe("developing");
  });

  it("does not count a single-day cluster as spacing", () => {
    const rows = [
      evidence({ kind: "DIAGNOSE", isCorrect: true, occurredAt: DAY1 }),
      evidence({ kind: "APPLY", isCorrect: true, occurredAt: DAY1 }),
      evidence({ kind: "DELAYED", isCorrect: true, occurredAt: DAY1 }),
    ];
    const rubric = evaluateLessonRubric("lesson-a", rows, {
      timeZone: "UTC",
    });
    expect(
      rubric.criteria.find((item) => item.key === "spacing")?.level,
    ).toBe(0);
    expect(rubric.points).toBe(6);
    expect(rubric.band).toBe("developing");
  });

  it("groups evidence by lesson and summarizes all rubric bands", () => {
    const rows = [
      evidence({ lessonId: "lesson-a", kind: "APPLY", occurredAt: DAY1 }),
      evidence({ lessonId: "lesson-b", kind: "DIAGNOSE", isCorrect: false }),
      evidence({
        lessonId: "lesson-c",
        kind: "DIAGNOSE",
        isCorrect: true,
        occurredAt: DAY1,
      }),
      evidence({
        lessonId: "lesson-c",
        kind: "APPLY",
        isCorrect: true,
        occurredAt: DAY2,
      }),
      evidence({
        lessonId: "lesson-c",
        kind: "DELAYED",
        isCorrect: true,
        occurredAt: DAY3,
      }),
    ];
    const { rubrics, summary } = evaluatePortfolio(
      [{ lessonId: "lesson-a" }, { lessonId: "lesson-b" }, { lessonId: "lesson-c" }, { lessonId: "lesson-d" }],
      rows,
      { timeZone: "UTC" },
    );
    expect(rubrics.map((rubric) => rubric.lessonId)).toEqual([
      "lesson-a",
      "lesson-b",
      "lesson-c",
      "lesson-d",
    ]);
    expect(rubrics.map((rubric) => rubric.band)).toEqual([
      "emerging",
      "emerging",
      "complete",
      "empty",
    ]);
    expect(summary).toMatchObject({
      totalLessons: 4,
      withEvidence: 3,
      complete: 1,
      developing: 0,
      emerging: 2,
      empty: 1,
      evidenceCount: 5,
      delayedReady: 1,
    });
    expect(summary.averagePercent).toBe(34);
    expect(PORTFOLIO_CAVEAT).toContain("قفل نمی‌کند");
    expect(summarizePortfolio([])).toMatchObject({
      totalLessons: 0,
      averagePercent: 0,
    });
  });
});
