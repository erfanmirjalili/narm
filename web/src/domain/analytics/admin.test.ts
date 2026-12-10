import { describe, expect, it } from "vitest";
import {
  ANALYTICS_RANGES,
  buildDailyActiveUsers,
  parseAnalyticsRange,
  rankHardQuestions,
  summarizeAttempts,
  summarizeLessons,
  type AttemptFact,
  type LessonMeta,
} from "./admin";

const NOW = new Date("2026-12-10T12:00:00.000Z");

function fact(partial: Partial<AttemptFact> = {}): AttemptFact {
  return {
    userId: "u1",
    lessonId: "l1",
    score: 3,
    maxScore: 4,
    completed: true,
    createdAt: new Date("2026-12-09T12:00:00.000Z"),
    ...partial,
  };
}

const META = new Map<string, LessonMeta>([
  ["l1", { title: "کش", courseSlug: "system", lessonSlug: "caching" }],
  ["l2", { title: "مقیاس‌پذیری", courseSlug: "system", lessonSlug: "scalability" }],
]);

describe("parseAnalyticsRange", () => {
  it("accepts only the supported ranges", () => {
    for (const value of ANALYTICS_RANGES) {
      expect(parseAnalyticsRange(String(value))).toBe(value);
    }
  });

  it("falls back to 30 days for missing or unsupported values", () => {
    expect(parseAnalyticsRange(undefined)).toBe(30);
    expect(parseAnalyticsRange("")).toBe(30);
    expect(parseAnalyticsRange("14")).toBe(30);
    expect(parseAnalyticsRange("abc")).toBe(30);
  });
});

describe("summarizeLessons", () => {
  it("counts each user once and divides unique completers by unique attempters", () => {
    const rows = summarizeLessons(
      [
        fact({ userId: "u1" }),
        fact({ userId: "u1", score: 4 }),
        fact({ userId: "u2", completed: false }),
        fact({ userId: "u3" }),
      ],
      META,
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      lessonId: "l1",
      title: "کش",
      courseSlug: "system",
      lessonSlug: "caching",
      attemptingUsers: 3,
      completingUsers: 2,
      ratePercent: 67,
    });
  });

  it("sorts lessons with the lowest completion rate first", () => {
    const rows = summarizeLessons(
      [
        fact({ userId: "u1", lessonId: "l1" }),
        fact({ userId: "u2", lessonId: "l1" }),
        fact({ userId: "u2", lessonId: "l2" }),
        fact({ userId: "u1", lessonId: "l2", completed: false }),
      ],
      META,
    );

    expect(rows.map((row) => row.lessonId)).toEqual(["l2", "l1"]);
    expect(rows.map((row) => row.ratePercent)).toEqual([50, 100]);
  });

  it("falls back to the lesson id when metadata is missing", () => {
    const rows = summarizeLessons([fact({ lessonId: "unknown" })], META);
    expect(rows[0]?.title).toBe("unknown");
    expect(rows[0]?.courseSlug).toBe("");
  });
});

describe("summarizeAttempts", () => {
  it("reports an empty summary without inventing an average", () => {
    expect(summarizeAttempts([])).toEqual({
      attempts: 0,
      completedAttempts: 0,
      averageScorePercent: null,
    });
  });

  it("averages completed attempts only, ignoring an empty max score", () => {
    const summary = summarizeAttempts([
      fact({ score: 3, maxScore: 4 }), // 75%
      fact({ score: 2, maxScore: 5, userId: "u2" }), // 40%
      fact({ score: 0, maxScore: 0, userId: "u3" }), // excluded
      fact({ score: 1, maxScore: 4, completed: false, userId: "u4" }), // excluded
    ]);

    expect(summary.attempts).toBe(4);
    expect(summary.completedAttempts).toBe(3);
    expect(summary.averageScorePercent).toBe(57.5);
  });

  it("keeps one decimal place", () => {
    const summary = summarizeAttempts([
      fact({ score: 1, maxScore: 3 }),
      fact({ score: 1, maxScore: 3, userId: "u2" }),
    ]);
    expect(summary.averageScorePercent).toBe(33.3);
  });
});

describe("rankHardQuestions", () => {
  it("needs at least five answers and a strictly higher than 50% error rate", () => {
    const ranked = rankHardQuestions([
      { questionId: "exact-half", correct: 2, incorrect: 2 }, // 50%, excluded
      { questionId: "low-data", correct: 0, incorrect: 4 }, // 100% but n=4
      { questionId: "hard", correct: 2, incorrect: 4 }, // 66.7%, n=6
    ]);

    expect(ranked.map((row) => row.questionId)).toEqual(["hard"]);
    expect(ranked[0]).toMatchObject({ total: 6, errorRate: 4 / 6 });
  });

  it("orders by error rate and then by evidence size", () => {
    const ranked = rankHardQuestions([
      { questionId: "a", correct: 3, incorrect: 2 }, // 40% -> excluded
      { questionId: "b", correct: 1, incorrect: 5 }, // 83%
      { questionId: "c", correct: 2, incorrect: 8 }, // 80%, more evidence
      { questionId: "d", correct: 0, incorrect: 5 }, // 100%
    ]);

    expect(ranked.map((row) => row.questionId)).toEqual(["d", "b", "c"]);
  });

  it("ignores questions with no answers", () => {
    expect(rankHardQuestions([{ questionId: "empty", correct: 0, incorrect: 0 }])).toEqual(
      [],
    );
  });
});

describe("buildDailyActiveUsers", () => {
  it("zero-fills every day of the range", () => {
    const summary = buildDailyActiveUsers([], 7, NOW);

    expect(summary.days).toHaveLength(7);
    expect(summary.days.map((day) => day.day)).toEqual([
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
    ]);
    expect(summary.days.every((day) => day.users === 0)).toBe(true);
    expect(summary.totalActiveUsers).toBe(0);
  });

  it("assigns attempts to the local day, not the UTC day", () => {
    const summary = buildDailyActiveUsers(
      [
        // 23:59 Tehran on the 9th.
        { userId: "u1", createdAt: new Date("2026-12-09T20:29:00.000Z") },
        // 00:00 Tehran on the 10th.
        { userId: "u2", createdAt: new Date("2026-12-09T20:30:00.000Z") },
      ],
      7,
      NOW,
    );

    const byDay = Object.fromEntries(summary.days.map((day) => [day.day, day.users]));
    expect(byDay["2026-12-09"]).toBe(1);
    expect(byDay["2026-12-10"]).toBe(1);
    expect(summary.totalActiveUsers).toBe(2);
  });

  it("counts a user once per day and once in the range total", () => {
    const summary = buildDailyActiveUsers(
      [
        { userId: "u1", createdAt: new Date("2026-12-10T08:00:00.000Z") },
        { userId: "u1", createdAt: new Date("2026-12-10T09:00:00.000Z") },
        { userId: "u2", createdAt: new Date("2026-12-09T07:00:00.000Z") },
      ],
      7,
      NOW,
    );

    const byDay = Object.fromEntries(summary.days.map((day) => [day.day, day.users]));
    expect(byDay["2026-12-10"]).toBe(1);
    expect(byDay["2026-12-09"]).toBe(1);
    expect(summary.totalActiveUsers).toBe(2);
  });

  it("ignores attempts outside the range", () => {
    const summary = buildDailyActiveUsers(
      [{ userId: "old", createdAt: new Date("2026-11-01T10:00:00.000Z") }],
      7,
      NOW,
    );

    expect(summary.days.every((day) => day.users === 0)).toBe(true);
    expect(summary.totalActiveUsers).toBe(0);
  });
});
