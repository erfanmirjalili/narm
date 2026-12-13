import { describe, expect, it } from "vitest";
import {
  completionPercent,
  courseHealth,
  inactiveDays,
  selectAtRiskStudents,
  sortLessonsByCompletion,
} from "./course-health";

const NOW = new Date("2026-12-11T12:00:00.000Z");

function daysAgo(days: number): Date {
  return new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);
}

describe("course health word", () => {
  it("calls an active course with good scores healthy", () => {
    const verdict = courseHealth({
      enrolled: 10,
      activeLast7Days: 6,
      averageScorePercent: 82,
    });

    expect(verdict.level).toBe("good");
    expect(verdict.label).toBe("خوب");
    expect(verdict.reason).toContain("۶ از ۱۰");
    expect(verdict.reason).toContain("۸۲");
    expect(verdict.advice.length).toBeGreaterThan(0);
  });

  it("asks for attention when few students are active", () => {
    const verdict = courseHealth({
      enrolled: 20,
      activeLast7Days: 2,
      averageScorePercent: 75,
    });

    expect(verdict.level).toBe("attention");
    expect(verdict.label).toBe("نیاز به توجه");
    expect(verdict.reason).toContain("۲ از ۲۰");
  });

  it("asks for attention when the average score is low", () => {
    const verdict = courseHealth({
      enrolled: 10,
      activeLast7Days: 8,
      averageScorePercent: 40,
    });

    expect(verdict.level).toBe("attention");
    expect(verdict.reason).toContain("۴۰");
  });

  it("stays medium when there is activity but no completed quiz", () => {
    const verdict = courseHealth({
      enrolled: 8,
      activeLast7Days: 5,
      averageScorePercent: null,
    });

    expect(verdict.level).toBe("medium");
    expect(verdict.label).toBe("متوسط");
  });

  it("is medium between the two thresholds", () => {
    const verdict = courseHealth({
      enrolled: 10,
      activeLast7Days: 4,
      averageScorePercent: 60,
    });

    expect(verdict.level).toBe("medium");
  });

  it("needs attention when nobody is enrolled", () => {
    const verdict = courseHealth({
      enrolled: 0,
      activeLast7Days: 0,
      averageScorePercent: null,
    });

    expect(verdict.level).toBe("attention");
    expect(verdict.reason).toContain("ثبت‌نام");
  });
});

describe("lesson completion sorting", () => {
  const lesson = (
    lessonId: string,
    order: number,
    opened: number,
    finished: number,
  ) => ({ lessonId, order, opened, finished });

  it("puts the worst finishing rate first", () => {
    const sorted = sortLessonsByCompletion([
      lesson("a", 1, 10, 10),
      lesson("b", 2, 10, 4),
      lesson("c", 3, 10, 7),
    ]);

    expect(sorted.map((row) => row.lessonId)).toEqual(["b", "c", "a"]);
  });

  it("puts lessons nobody opened after measured lessons", () => {
    const sorted = sortLessonsByCompletion([
      lesson("empty", 1, 0, 0),
      lesson("bad", 2, 5, 1),
      lesson("good", 3, 5, 5),
    ]);

    expect(sorted.map((row) => row.lessonId)).toEqual(["bad", "good", "empty"]);
  });

  it("rounds the completion percent and handles zero openers", () => {
    expect(completionPercent({ opened: 3, finished: 2 })).toBe(67);
    expect(completionPercent({ opened: 0, finished: 0 })).toBeNull();
  });
});

describe("at-risk students", () => {
  it("counts whole days since the last activity", () => {
    expect(inactiveDays(daysAgo(7), NOW)).toBe(7);
    expect(inactiveDays(new Date(NOW.getTime() - 60_000), NOW)).toBe(0);
  });

  it("returns only students inactive for 7 days or more, most inactive first", () => {
    const result = selectAtRiskStudents(
      [
        { userId: "recent", name: "تازه", lastActivityAt: daysAgo(2) },
        { userId: "week", name: "هفته", lastActivityAt: daysAgo(7) },
        { userId: "month", name: "ماه", lastActivityAt: daysAgo(30) },
      ],
      NOW,
    );

    expect(result.students.map((row) => row.userId)).toEqual(["month", "week"]);
    expect(result.students[0].daysInactive).toBe(30);
    expect(result.total).toBe(2);
    expect(result.remaining).toBe(0);
  });

  it("treats a never-started student by their enrollment date", () => {
    const result = selectAtRiskStudents(
      [
        { userId: "never-old", name: null, lastActivityAt: daysAgo(12) },
        { userId: "never-new", name: null, lastActivityAt: daysAgo(2) },
        { userId: "active", name: null, lastActivityAt: daysAgo(1) },
      ],
      NOW,
    );

    expect(result.students.map((row) => row.userId)).toEqual(["never-old"]);
  });

  it("shows at most ten and reports how many more there are", () => {
    const rows = Array.from({ length: 13 }, (_, index) => ({
      userId: `u-${index}`,
      name: null,
      lastActivityAt: daysAgo(8 + index),
    }));
    const result = selectAtRiskStudents(rows, NOW);

    expect(result.students).toHaveLength(10);
    expect(result.remaining).toBe(3);
    expect(result.total).toBe(13);
  });
});
