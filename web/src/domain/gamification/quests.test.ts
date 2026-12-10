import { describe, expect, it } from "vitest";
import {
  QUEST_REWARDS,
  QUEST_SLOTS,
  WEAK_TOPIC_RULE,
  planDailyQuests,
  questProgressGain,
  selectWeakLessons,
  type AnswerHistoryRow,
  type WeakLesson,
} from "./quests";

const NOW = new Date("2026-12-10T12:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;

function row(
  lessonId: string,
  isCorrect: boolean,
  daysAgo: number,
  title = `Lesson ${lessonId}`,
): AnswerHistoryRow {
  return {
    lessonId,
    lessonTitle: title,
    isCorrect,
    answeredAt: new Date(NOW.getTime() - daysAgo * DAY_MS),
  };
}

describe("selectWeakLessons", () => {
  it("flags a lesson whose recent accuracy is below 50% with enough answers", () => {
    const rows = [
      row("a", false, 0),
      row("a", false, 1),
      row("a", true, 2),
      row("b", true, 0),
      row("b", true, 1),
      row("b", false, 2),
    ];

    const weak = selectWeakLessons(rows, NOW);

    expect(weak.map((lesson) => lesson.lessonId)).toEqual(["a"]);
    expect(weak[0]).toMatchObject({ lessonId: "a", answers: 3 });
    expect(weak[0].accuracy).toBeCloseTo(1 / 3);
  });

  it("never flags a lesson with fewer than the minimum answers", () => {
    const rows = [row("a", false, 0), row("a", false, 1)];

    expect(selectWeakLessons(rows, NOW)).toEqual([]);
  });

  it("ignores answers outside the 14-day window", () => {
    const rows = [
      row("a", false, 0),
      row("a", false, 1),
      // Older than the window: these must not count as evidence.
      row("a", false, WEAK_TOPIC_RULE.windowDays + 1),
      row("a", false, WEAK_TOPIC_RULE.windowDays + 2),
      row("a", false, WEAK_TOPIC_RULE.windowDays + 3),
    ];

    // Only two answers remain inside the window, so nothing qualifies.
    expect(selectWeakLessons(rows, NOW)).toEqual([]);
  });

  it("uses only the five most recent answers for accuracy", () => {
    const rows = [
      // Five recent wrong answers plus older correct ones: still weak.
      ...[0, 1, 2, 3, 4].map((daysAgo) => row("a", false, daysAgo)),
      row("a", true, 6),
      row("a", true, 7),
      row("a", true, 8),
    ];

    const weak = selectWeakLessons(rows, NOW);

    expect(weak).toHaveLength(1);
    expect(weak[0].answers).toBe(WEAK_TOPIC_RULE.recentWindow);
    expect(weak[0].accuracy).toBe(0);
  });

  it("does not flag a lesson that is at or above the accuracy threshold", () => {
    const rows = [
      row("a", true, 0),
      row("a", true, 1),
      row("a", false, 2),
      row("a", true, 3),
      row("a", true, 4),
    ];

    expect(selectWeakLessons(rows, NOW)).toEqual([]);
  });

  it("sorts weakest first, then by evidence, then by id for determinism", () => {
    const rows = [
      row("b", true, 0),
      row("b", false, 1),
      row("b", false, 2), // 1/3
      row("a", false, 0),
      row("a", false, 1),
      row("a", false, 2), // 0/3
      row("c", false, 0),
      row("c", false, 1),
      row("c", false, 2),
      row("c", false, 3), // 0/4 — same accuracy as "a", more evidence
    ];

    const weak = selectWeakLessons(rows, NOW);

    expect(weak.map((lesson) => lesson.lessonId)).toEqual(["c", "a", "b"]);
  });

  it("is deterministic for identical input", () => {
    const rows = [row("a", false, 0), row("a", false, 1), row("a", false, 2)];

    expect(selectWeakLessons(rows, NOW)).toEqual(selectWeakLessons(rows, NOW));
  });
});

describe("planDailyQuests", () => {
  it("uses both weak lessons for focus and practice and varies the third slot", () => {
    const weak: WeakLesson[] = [
      { lessonId: "a", title: "دیتابیس", accuracy: 0, answers: 3 },
      { lessonId: "b", title: "شبکه", accuracy: 0.25, answers: 4 },
    ];

    const [focus, practice, variety] = planDailyQuests({ weakLessons: weak });

    expect(focus).toMatchObject({
      code: "focus",
      kind: "LESSON_CORRECT",
      lessonId: "a",
      target: 5,
      rewardXp: QUEST_REWARDS.focus,
    });
    expect(practice).toMatchObject({
      code: "practice",
      kind: "LESSON_CORRECT",
      lessonId: "b",
      target: 3,
      rewardXp: QUEST_REWARDS.practice,
    });
    expect(variety).toMatchObject({
      code: "variety",
      kind: "COMPLETE_LESSON",
      lessonId: null,
      target: 1,
      rewardXp: QUEST_REWARDS.variety,
    });
    expect(focus.title).toContain("دیتابیس");
    expect(practice.description).toContain("شبکه");
  });

  it("falls back to general templates when the learner has no weak data", () => {
    const [focus, practice, variety] = planDailyQuests({ weakLessons: [] });

    expect(focus).toMatchObject({
      code: "focus",
      kind: "ANY_CORRECT",
      lessonId: null,
      target: 5,
      rewardXp: 50,
    });
    expect(practice).toMatchObject({
      code: "practice",
      kind: "COMPLETE_LESSON",
      target: 1,
      rewardXp: 30,
    });
    expect(variety).toMatchObject({
      code: "variety",
      kind: "ANY_CORRECT",
      target: 3,
      rewardXp: 20,
    });
  });

  it("keeps the variety slot different from practice with a single weak lesson", () => {
    const weak: WeakLesson[] = [
      { lessonId: "a", title: "دیتابیس", accuracy: 0, answers: 3 },
    ];

    const [focus, practice, variety] = planDailyQuests({ weakLessons: weak });

    expect(focus.kind).toBe("LESSON_CORRECT");
    expect(practice.kind).toBe("COMPLETE_LESSON");
    expect(variety.kind).toBe("ANY_CORRECT");
    // Three different task kinds never repeat in one day.
    expect(new Set([focus.kind, practice.kind, variety.kind]).size).toBe(3);
  });

  it("always returns the three slots with descending rewards", () => {
    const plans = [
      planDailyQuests({ weakLessons: [] }),
      planDailyQuests({
        weakLessons: [
          { lessonId: "a", title: "A", accuracy: 0, answers: 3 },
          { lessonId: "b", title: "B", accuracy: 0.2, answers: 5 },
        ],
      }),
    ];

    for (const plan of plans) {
      expect(plan.map((quest) => quest.code)).toEqual([...QUEST_SLOTS]);
      expect(plan.map((quest) => quest.rewardXp)).toEqual([50, 30, 20]);
      expect(new Set(plan.map((quest) => quest.kind)).size).toBeGreaterThanOrEqual(
        2,
      );
    }
  });

  it("plans the same set for the same weak lessons (idempotent planning)", () => {
    const weak: WeakLesson[] = [
      { lessonId: "a", title: "دیتابیس", accuracy: 0, answers: 3 },
      { lessonId: "b", title: "شبکه", accuracy: 0.25, answers: 4 },
    ];

    expect(planDailyQuests({ weakLessons: weak })).toEqual(
      planDailyQuests({ weakLessons: weak }),
    );
  });
});

describe("questProgressGain", () => {
  const attempt = { lessonId: "a", correctAnswers: 3, finished: true };

  it("counts only the matching lesson for LESSON_CORRECT", () => {
    expect(questProgressGain({ kind: "LESSON_CORRECT", lessonId: "a" }, attempt)).toBe(3);
    expect(questProgressGain({ kind: "LESSON_CORRECT", lessonId: "b" }, attempt)).toBe(0);
    // A lesson-less quest can never match a lesson attempt.
    expect(
      questProgressGain({ kind: "LESSON_CORRECT", lessonId: null }, attempt),
    ).toBe(0);
  });

  it("counts every correct answer for ANY_CORRECT regardless of lesson", () => {
    expect(questProgressGain({ kind: "ANY_CORRECT", lessonId: null }, attempt)).toBe(3);
    expect(
      questProgressGain({ kind: "ANY_CORRECT", lessonId: "z" }, { ...attempt, lessonId: "other" }),
    ).toBe(3);
  });

  it("counts one finished quiz for COMPLETE_LESSON", () => {
    expect(questProgressGain({ kind: "COMPLETE_LESSON", lessonId: null }, attempt)).toBe(1);
    expect(
      questProgressGain({ kind: "COMPLETE_LESSON", lessonId: null }, { ...attempt, finished: false }),
    ).toBe(0);
  });

  it("never returns a negative gain", () => {
    expect(
      questProgressGain(
        { kind: "ANY_CORRECT", lessonId: null },
        { lessonId: "a", correctAnswers: -5, finished: true },
      ),
    ).toBe(0);
  });
});
