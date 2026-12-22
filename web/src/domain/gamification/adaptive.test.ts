import { describe, expect, it } from "vitest";
import { addDays, localDayStart } from "@/domain/local-day";
import {
  buildWeekActivity,
  buildWeekActivityRange,
  pickNextStep,
  type StreakDayRow,
  type WeakTopic,
} from "./adaptive";

// Midday UTC stays on the same Asia/Tehran calendar day (UTC+3:30), so the
// expected day boundaries below are plain UTC midnights.
const NOW = new Date("2026-12-10T12:00:00.000Z");
const TODAY = localDayStart(NOW);

function row(offsetDays: number, values: Partial<StreakDayRow>): StreakDayRow {
  return {
    day: addDays(TODAY, -offsetDays),
    lessons: 0,
    answers: 0,
    correct: 0,
    ...values,
  };
}

function weakTopic(overrides: Partial<WeakTopic> = {}): WeakTopic {
  return {
    lessonId: "lesson-a",
    title: "دیتابیس",
    courseSlug: "system-design-basics",
    lessonSlug: "databases-indexing",
    accuracy: 0.25,
    answers: 4,
    ...overrides,
  };
}

describe("buildWeekActivity", () => {
  it("returns seven days ending today, oldest first", () => {
    const week = buildWeekActivity([], NOW);

    expect(week.days).toHaveLength(7);
    expect(week.days[0].day).toEqual(addDays(TODAY, -6));
    expect(week.days[6].day).toEqual(TODAY);
    expect(week.days.every((day) => !day.active)).toBe(true);
    expect(week.totals).toEqual({
      lessons: 0,
      answers: 0,
      correct: 0,
      activeDays: 0,
    });
  });

  it("places stored counters on the right day and zero-fills the rest", () => {
    const week = buildWeekActivity(
      [row(0, { lessons: 1, answers: 5, correct: 4 }), row(3, { answers: 2, correct: 1 })],
      NOW,
    );

    expect(week.days[6]).toMatchObject({ lessons: 1, answers: 5, correct: 4, active: true });
    expect(week.days[3]).toMatchObject({ answers: 2, correct: 1, active: true });
    expect(week.days[5]).toMatchObject({ answers: 0, active: false });
    expect(week.days[0]).toMatchObject({ answers: 0, active: false });
    expect(week.totals).toEqual({
      lessons: 1,
      answers: 7,
      correct: 5,
      activeDays: 2,
    });
  });

  it("ignores rows from before the seven-day window", () => {
    const week = buildWeekActivity([row(9, { lessons: 2, answers: 10, correct: 9 })], NOW);

    expect(week.days).toHaveLength(7);
    expect(week.totals.answers).toBe(0);
  });

  it("treats a finished lesson without answers as an active day", () => {
    const week = buildWeekActivity([row(1, { lessons: 1 })], NOW);

    expect(week.days[5].active).toBe(true);
    expect(week.totals.activeDays).toBe(1);
    expect(week.totals.answers).toBe(0);
  });

  it("builds a fixed week range starting at the given marker", () => {
    const start = addDays(TODAY, -2);
    const week = buildWeekActivityRange(
      [
        {
          day: start,
          lessons: 1,
          answers: 3,
          correct: 2,
        },
      ],
      start,
    );

    expect(week.days).toHaveLength(7);
    expect(week.days[0].day).toEqual(start);
    expect(week.days[0]).toMatchObject({ active: true, answers: 3 });
    expect(week.days[1]).toMatchObject({ active: false, answers: 0 });
    expect(week.totals).toEqual({
      lessons: 1,
      answers: 3,
      correct: 2,
      activeDays: 1,
    });
  });
});

describe("pickNextStep", () => {
  const reviewInput = {
    weakTopics: [] as WeakTopic[],
    reviewReady: true,
    nextLesson: { title: "مقیاس‌پذیری", href: "/courses/basics/lessons/scalability" },
  };

  it("prefers the weakest topic over everything else", () => {
    const step = pickNextStep(reviewInput);

    // With no weak data the review session wins over the lesson link.
    expect(step.kind).toBe("review");
    expect(step.href).toBe("/review");

    const withWeak = pickNextStep({ ...reviewInput, weakTopics: [weakTopic()] });
    expect(withWeak.kind).toBe("weak-topic");
    expect(withWeak.href).toBe("/courses/system-design-basics/lessons/databases-indexing");
    expect(withWeak.title).toContain("دیتابیس");
    expect(withWeak.description).toContain("25٪");
  });

  it("falls back to the lesson the learner was working on", () => {
    const step = pickNextStep({ ...reviewInput, reviewReady: false });

    expect(step.kind).toBe("continue");
    expect(step.href).toBe("/courses/basics/lessons/scalability");
  });

  it("lands on the course list for a learner with no history at all", () => {
    const step = pickNextStep({
      weakTopics: [],
      reviewReady: false,
      nextLesson: null,
    });

    expect(step.kind).toBe("start");
    expect(step.href).toBe("/courses");
  });

  it("promotes today's unfinished quest once a course is under way", () => {
    const step = pickNextStep({
      ...reviewInput,
      weakTopics: [weakTopic()],
      activeQuest: {
        title: "تمرین هدفمند: دیتابیس",
        href: "/courses/system-design-basics/lessons/databases-indexing",
        progress: 2,
        target: 5,
      },
    });

    expect(step.kind).toBe("quest");
    expect(step.href).toBe("/courses/system-design-basics/lessons/databases-indexing");
    expect(step.title).toContain("تمرین هدفمند");
    expect(step.description).toContain("2 از 5");
  });

  it("does not promote a quest before the first course exists", () => {
    const step = pickNextStep({
      weakTopics: [],
      reviewReady: false,
      nextLesson: null,
      activeQuest: {
        title: "پنج پاسخ درست",
        href: "/courses",
        progress: 0,
        target: 5,
      },
    });

    expect(step.kind).toBe("start");
  });

  it("never suggests a lesson without a link to open", () => {
    const inputs = [
      reviewInput,
      { ...reviewInput, weakTopics: [weakTopic()] },
      { ...reviewInput, reviewReady: false },
      {
        ...reviewInput,
        activeQuest: {
          title: "کوئست",
          href: "/courses",
          progress: 1,
          target: 3,
        },
      },
      { weakTopics: [], reviewReady: false, nextLesson: null },
    ];

    for (const input of inputs) {
      const step = pickNextStep(input);
      expect(step.href.startsWith("/")).toBe(true);
      expect(step.title.length).toBeGreaterThan(0);
      expect(step.description.length).toBeGreaterThan(0);
    }
  });
});
