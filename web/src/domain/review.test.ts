import { describe, expect, it } from "vitest";
import { RULES } from "./gamification/rules";
import {
  hasEnoughReviewQuestions,
  REVIEW_MAX_QUESTIONS,
  reviewWindowStart,
  reviewXp,
  selectReviewQuestionIds,
  selectSpacedReviewQuestionIds,
  spacedReviewDueAt,
} from "./review";

describe("selectReviewQuestionIds", () => {
  it("keeps newest-first order and removes duplicates", () => {
    expect(
      selectReviewQuestionIds(["q1", "q2", "q1", "q3", "q4", "q5", "q6"]),
    ).toEqual(["q1", "q2", "q3", "q4", "q5"]);
  });

  it("caps the selection at five questions", () => {
    const selected = selectReviewQuestionIds(
      Array.from({ length: 12 }, (_, index) => `q${index + 1}`),
    );
    expect(selected).toHaveLength(REVIEW_MAX_QUESTIONS);
    expect(selected).toEqual(["q1", "q2", "q3", "q4", "q5"]);
  });

  it("supports an explicit limit for the eligibility count", () => {
    expect(
      selectReviewQuestionIds(["q1", "q2", "q2", "q3"], 10),
    ).toEqual(["q1", "q2", "q3"]);
  });

  it("only offers a review when at least three questions remain", () => {
    expect(hasEnoughReviewQuestions(2)).toBe(false);
    expect(hasEnoughReviewQuestions(3)).toBe(true);
    expect(hasEnoughReviewQuestions(5)).toBe(true);
  });
});

describe("reviewWindowStart", () => {
  it("looks back exactly fourteen days", () => {
    const now = new Date("2026-12-09T12:00:00.000Z");
    expect(reviewWindowStart(now).toISOString()).toBe("2026-11-25T12:00:00.000Z");
  });
});

describe("spaced review", () => {
  const now = new Date("2026-12-21T12:00:00.000Z");
  const daysAgo = (days: number) =>
    new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  const daysAhead = (date: Date, days: number) =>
    new Date(date.getTime() + days * 24 * 60 * 60 * 1000);

  it("makes a fresh mistake due immediately", () => {
    const candidate = {
      questionId: "q1",
      lastWrongAt: daysAgo(0),
      reviewAnswers: [{ at: daysAgo(1), isCorrect: true }],
    };
    expect(spacedReviewDueAt(candidate)).toEqual(candidate.lastWrongAt);
  });

  it("grows the interval after consecutive correct reviews", () => {
    const lastWrongAt = daysAgo(20);
    const first = daysAgo(10);
    const second = daysAgo(8);
    const third = daysAgo(4);

    expect(
      spacedReviewDueAt({
        questionId: "q1",
        lastWrongAt,
        reviewAnswers: [{ at: first, isCorrect: true }],
      }),
    ).toEqual(daysAhead(first, 3));
    expect(
      spacedReviewDueAt({
        questionId: "q1",
        lastWrongAt,
        reviewAnswers: [
          { at: first, isCorrect: true },
          { at: second, isCorrect: true },
        ],
      }),
    ).toEqual(daysAhead(second, 7));
    expect(
      spacedReviewDueAt({
        questionId: "q1",
        lastWrongAt,
        reviewAnswers: [
          { at: first, isCorrect: true },
          { at: second, isCorrect: true },
          { at: third, isCorrect: true },
        ],
      }),
    ).toEqual(daysAhead(third, 14));
  });

  it("resets to due now when a later review is wrong", () => {
    const candidate = {
      questionId: "q1",
      lastWrongAt: daysAgo(10),
      reviewAnswers: [
        { at: daysAgo(7), isCorrect: true },
        { at: daysAgo(2), isCorrect: false },
      ],
    };
    expect(spacedReviewDueAt(candidate)).toEqual(daysAgo(2));
  });

  it("orders overdue questions first and counts due candidates", () => {
    const candidates = [
      // Reviewed correctly two days ago: due in one more day.
      {
        questionId: "upcoming",
        lastWrongAt: daysAgo(10),
        reviewAnswers: [{ at: daysAgo(2), isCorrect: true }],
      },
      // Never reviewed: due since its mistake three days ago.
      {
        questionId: "overdue",
        lastWrongAt: daysAgo(3),
        reviewAnswers: [],
      },
      // Fresh mistake: due immediately, original order wins the tie.
      {
        questionId: "fresh-a",
        lastWrongAt: daysAgo(0),
        reviewAnswers: [],
      },
      {
        questionId: "fresh-b",
        lastWrongAt: daysAgo(0),
        reviewAnswers: [],
      },
    ];

    const result = selectSpacedReviewQuestionIds(candidates, now, 3);
    expect(result.questionIds).toEqual(["overdue", "fresh-a", "fresh-b"]);
    expect(result.dueCount).toBe(3);
  });
});

describe("reviewXp", () => {
  it("pays the normal per-answer XP for newly correct questions", () => {
    const result = reviewXp({
      correctQuestionIds: ["q1", "q2"],
      alreadyRewardedQuestionIds: [],
      dailyXpSoFar: 0,
    });

    expect(result.awarded).toBe(2 * RULES.correctAnswerXp);
    expect(result.raw).toBe(2 * RULES.correctAnswerXp);
    expect(result.capped).toBe(false);
    expect(result.rewards).toEqual([
      { questionId: "q1", amount: RULES.correctAnswerXp },
      { questionId: "q2", amount: RULES.correctAnswerXp },
    ]);
  });

  it("does not pay twice for a question already rewarded", () => {
    const result = reviewXp({
      correctQuestionIds: ["q1", "q2"],
      alreadyRewardedQuestionIds: ["q1"],
      dailyXpSoFar: 0,
    });

    expect(result.awarded).toBe(RULES.correctAnswerXp);
    expect(result.rewards).toEqual([
      { questionId: "q2", amount: RULES.correctAnswerXp },
    ]);
  });

  it("deduplicates repeated question ids", () => {
    const result = reviewXp({
      correctQuestionIds: ["q1", "q1", "q1"],
      alreadyRewardedQuestionIds: [],
      dailyXpSoFar: 0,
    });

    expect(result.rewards).toHaveLength(1);
  });

  it("applies the shared daily cap last", () => {
    const result = reviewXp({
      correctQuestionIds: ["q1", "q2", "q3"],
      alreadyRewardedQuestionIds: [],
      dailyXpSoFar: RULES.dailyXpCap - 3,
    });

    expect(result.awarded).toBe(3);
    expect(result.raw).toBe(3 * RULES.correctAnswerXp);
    expect(result.capped).toBe(true);
    expect(result.rewards).toEqual([{ questionId: "q1", amount: 3 }]);
  });

  it("pays nothing when the daily cap is already reached", () => {
    const result = reviewXp({
      correctQuestionIds: ["q1"],
      alreadyRewardedQuestionIds: [],
      dailyXpSoFar: RULES.dailyXpCap,
    });

    expect(result.awarded).toBe(0);
    expect(result.rewards).toEqual([]);
    expect(result.capped).toBe(true);
  });
});
