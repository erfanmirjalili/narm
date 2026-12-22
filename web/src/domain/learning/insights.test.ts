import { describe, expect, it } from "vitest";
import {
  buildLearningInsights,
  INSIGHTS_CAVEAT,
  type InsightAnswerRow,
  type InsightQuestionType,
} from "./insights";

const NOW = new Date("2026-12-22T12:00:00.000Z");

function row(
  day: number,
  hour: number,
  overrides: Partial<InsightAnswerRow> = {},
): InsightAnswerRow {
  const answeredAt = new Date(
    Date.UTC(2026, 11, day, hour, 0, 0, 0),
  );
  return {
    attemptId: `attempt-${day}`,
    lessonId: "lesson-a",
    lessonTitle: "درس الف",
    questionId: `q-${day}`,
    questionType: "SINGLE_CHOICE" as InsightQuestionType,
    isCorrect: true,
    confidence: null,
    answeredAt,
    ...overrides,
  };
}

describe("buildLearningInsights", () => {
  it("returns a caveat and no ready cards when there is no data", () => {
    const result = buildLearningInsights([], { now: NOW, timeZone: "UTC" });
    expect(result.overview).toEqual({
      answers: 0,
      accuracy: 0,
      activeDays: 0,
      windowDays: 30,
      minAnswers: 8,
    });
    expect(result.readyCount).toBe(0);
    expect(result.insights).toHaveLength(5);
    expect(result.insights.every((insight) => !insight.ready)).toBe(true);
    expect(result.caveat).toBe(INSIGHTS_CAVEAT);
  });

  it("filters answers outside the rolling window", () => {
    const rows = [
      row(1, 8, { answeredAt: new Date("2026-05-01T08:00:00.000Z") }),
      row(15, 8),
      row(16, 8),
      row(17, 8),
      row(18, 8),
      row(19, 8),
      row(20, 8),
      row(21, 8),
      row(22, 8),
    ];
    const result = buildLearningInsights(rows, {
      now: NOW,
      timeZone: "UTC",
    });
    expect(result.overview.answers).toBe(8);
    expect(result.overview.activeDays).toBe(8);
    expect(result.overview.accuracy).toBe(100);
  });

  it("derives rhythm, type, trend, focus and repeated-mistake cards", () => {
    const rows: InsightAnswerRow[] = [
      row(1, 7, { questionId: "q1" }),
      row(2, 7, { questionId: "q2" }),
      row(3, 7, { questionId: "q3", isCorrect: false }),
      row(4, 8, { questionId: "q4" }),
      row(5, 8, { questionId: "q5" }),
      row(6, 19, {
        lessonId: "lesson-a",
        questionId: "q6",
        questionType: "FILL_BLANK",
      }),
      row(7, 19, {
        lessonId: "lesson-a",
        questionId: "q7",
        questionType: "FILL_BLANK",
      }),
      row(8, 19, {
        lessonId: "lesson-b",
        lessonTitle: "درس ب",
        questionId: "q8",
        questionType: "FILL_BLANK",
      }),
      row(9, 20, { questionId: "q9" }),
      row(10, 20, {
        questionId: "q10",
        questionType: "FILL_BLANK",
      }),
    ];

    const result = buildLearningInsights(rows, { now: NOW, timeZone: "UTC" });
    const byKey = new Map(
      result.insights.map((insight) => [insight.key, insight]),
    );
    expect(result.overview).toMatchObject({
      answers: 10,
      accuracy: 90,
      activeDays: 10,
    });
    expect(result.readyCount).toBe(5);

    const rhythm = byKey.get("rhythm")!;
    expect(rhythm.ready).toBe(true);
    expect(rhythm.body).toContain("عصر (۱۷ تا ۲۱)");
    expect(rhythm.metric).toContain("۱۰۰٪");
    expect(rhythm.tone).toBe("positive");

    const types = byKey.get("question-types")!;
    expect(types.ready).toBe(true);
    expect(types.body).toContain("جای خالی");
    expect(types.body).toContain("چهارگزینه‌ای");
    expect(types.tone).toBe("positive");

    const trend = byKey.get("trend")!;
    expect(trend.ready).toBe(true);
    expect(trend.title).toBe("روند دقت");
    expect(trend.body).toContain("۸۰٪");
    expect(trend.body).toContain("۱۰۰٪");
    expect(trend.tone).toBe("positive");

    const focus = byKey.get("focus-lesson")!;
    expect(focus.ready).toBe(true);
    expect(focus.metric).toBe("پایدار");

    const repeated = byKey.get("repeated-mistakes")!;
    expect(repeated.ready).toBe(true);
    expect(repeated.metric).toBe("بدون تکرار");
    expect(repeated.tone).toBe("positive");
  });

  it("flags a declining trend, a low-accuracy lesson and repeated mistakes", () => {
    const rows: InsightAnswerRow[] = [
      row(11, 9, { questionId: "q1" }),
      row(12, 9, { questionId: "q2" }),
      row(13, 9, { questionId: "q3" }),
      row(14, 9, {
        lessonId: "lesson-b",
        lessonTitle: "درس ب",
        questionId: "q4",
        isCorrect: false,
      }),
      row(15, 9, {
        lessonId: "lesson-b",
        lessonTitle: "درس ب",
        questionId: "q5",
        isCorrect: false,
      }),
      row(16, 9, {
        lessonId: "lesson-b",
        lessonTitle: "درس ب",
        questionId: "q6",
        isCorrect: true,
      }),
      row(17, 9, { questionId: "q7", isCorrect: false }),
      row(18, 9, { questionId: "q8", isCorrect: false }),
      row(19, 9, { questionId: "q9", isCorrect: false }),
      row(20, 9, { questionId: "q10", isCorrect: false }),
    ];
    // Two repeated questions and lesson-b is below 60%.
    rows[5] = { ...rows[5]!, questionId: "q4", isCorrect: false };
    rows[6] = { ...rows[6]!, questionId: "q4", isCorrect: false };

    const result = buildLearningInsights(rows, { now: NOW, timeZone: "UTC" });
    const byKey = new Map(
      result.insights.map((insight) => [insight.key, insight]),
    );

    const trend = byKey.get("trend")!;
    expect(trend.tone).toBe("attention");
    expect(trend.body).toContain("کمتر");

    const focus = byKey.get("focus-lesson")!;
    expect(focus.tone).toBe("attention");
    expect(focus.metric).toContain("درس ب");
    expect(focus.body).toContain("قفل نمی‌شود");

    const repeated = byKey.get("repeated-mistakes")!;
    expect(repeated.tone).toBe("attention");
    expect(repeated.metric).not.toBe("بدون تکرار");
    expect(repeated.body).toContain("دفتر اشتباه‌ها");
  });

  it("uses the provided timezone for rhythm buckets", () => {
    const rows = [
      row(10, 4, { questionId: "q1" }),
      row(11, 4, { questionId: "q2" }),
      row(12, 4, { questionId: "q3" }),
    ];
    const utc = buildLearningInsights(rows, { now: NOW, timeZone: "UTC" });
    const tehran = buildLearningInsights(rows, {
      now: NOW,
      timeZone: "Asia/Tehran",
    });
    expect(
      utc.insights.find((insight) => insight.key === "rhythm")!.metric,
    ).toContain("شب (۲۱ تا ۵)");
    expect(
      tehran.insights.find((insight) => insight.key === "rhythm")!.metric,
    ).toContain("صبح (۵ تا ۱۲)");
  });
});
