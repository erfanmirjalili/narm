import { describe, expect, it } from "vitest";
import { buildCoursePath } from "./course-path";
import type { MasterySummary } from "./mastery";

function mastery(overrides: Partial<MasterySummary>): MasterySummary {
  return {
    status: "new",
    score: 0,
    evidenceCount: 0,
    delayedCorrect: 0,
    lastEvidenceAt: null,
    ...overrides,
  };
}

const lessons = [{ id: "l1" }, { id: "l2" }, { id: "l3" }];

describe("buildCoursePath", () => {
  it("orders stations and puts the first incomplete lesson as current", () => {
    const view = buildCoursePath({
      lessons,
      completedLessonIds: new Set(["l1"]),
      masteryByLessonId: new Map(),
    });
    expect(view.stations.map((station) => station.status)).toEqual([
      "completed",
      "current",
      "upcoming",
    ]);
    expect(view.currentLessonId).toBe("l2");
    expect(view.completedCount).toBe(1);
    expect(view.newCount).toBe(3);
    expect(view.secureCount).toBe(0);
    expect(view.practicingCount).toBe(0);
  });

  it("has no current station when every lesson is completed", () => {
    const view = buildCoursePath({
      lessons,
      completedLessonIds: new Set(["l1", "l2", "l3"]),
      masteryByLessonId: new Map(),
    });
    expect(view.currentLessonId).toBeNull();
    expect(view.completedCount).toBe(3);
    expect(view.stations.every((station) => station.status === "completed")).toBe(true);
  });

  it("recommends the weakest completed practicing lesson for review", () => {
    const masteryByLessonId = new Map<string, MasterySummary>([
      ["l1", mastery({ status: "secure", score: 90 })],
      ["l2", mastery({ status: "practicing", score: 55 })],
      ["l3", mastery({ status: "practicing", score: 30 })],
    ]);
    const view = buildCoursePath({
      lessons,
      completedLessonIds: new Set(["l1", "l2"]),
      masteryByLessonId,
    });
    // l3 is weakest but not completed yet, so it cannot be a review station.
    expect(view.suggestedReviewLessonId).toBe("l2");
    expect(view.stations.map((station) => station.recommendedReview)).toEqual([
      false,
      true,
      false,
    ]);
    expect(view.stations.map((station) => station.masteryStatus)).toEqual([
      "secure",
      "practicing",
      "practicing",
    ]);
    expect(view.secureCount).toBe(1);
    expect(view.practicingCount).toBe(2);
  });

  it("does not suggest a review when no completed lesson is practicing", () => {
    const masteryByLessonId = new Map<string, MasterySummary>([
      ["l1", mastery({ status: "secure", score: 100 })],
      ["l2", mastery({ status: "practicing", score: 40 })],
    ]);
    const view = buildCoursePath({
      lessons,
      completedLessonIds: new Set(["l1"]),
      masteryByLessonId,
    });
    expect(view.suggestedReviewLessonId).toBeNull();
    expect(view.stations.some((station) => station.recommendedReview)).toBe(false);
  });
});
