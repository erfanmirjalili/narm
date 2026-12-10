import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { RULES } from "@/domain/gamification/rules";
import { getReviewSelection } from "@/server/db/review";
import { reviewPayloadSchema } from "@/domain/validation/review";
import { ReviewError, submitReview } from "./review";

/**
 * Review integration tests use an isolated course with their own questions and
 * attempts, so they never touch seeded learner data.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const now = new Date("2026-12-09T12:00:00.000Z");
const fifteenDaysAgo = new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000);

type TestQuestion = {
  id: string;
  options: { id: string; isCorrect: boolean }[];
};

const emails = {
  main: `review-main-${suffix}@narm.test`,
  capped: `review-capped-${suffix}@narm.test`,
};

describe.skipIf(!hasDatabase)("review (integration)", () => {
  let courseId = "";
  let lessonId = "";
  const questions: TestQuestion[] = [];
  let userMain = "";
  let userCapped = "";

  function correctOption(question: TestQuestion): string {
    return question.options.find((option) => option.isCorrect)!.id;
  }

  function wrongOption(question: TestQuestion): string {
    return question.options.find((option) => !option.isCorrect)!.id;
  }

  async function createWrongAttempt(
    userId: string,
    questionIds: string[],
    createdAt: Date,
  ) {
    await prisma.lessonAttempt.create({
      data: {
        userId,
        lessonId,
        score: 0,
        maxScore: questionIds.length,
        completedAt: createdAt,
        createdAt,
        answers: {
          create: questionIds.map((questionId) => {
            const question = questions.find((item) => item.id === questionId)!;
            return {
              questionId,
              optionId: wrongOption(question),
              isCorrect: false,
            };
          }),
        },
      },
    });
  }

  function payload(questionIds: string[], optionFor: (q: TestQuestion) => string) {
    return reviewPayloadSchema.parse({
      idempotencyKey: `review-${suffix}-${Math.random().toString(36).slice(2, 10)}`,
      questionIds,
      answers: questionIds.map((questionId) => ({
        questionId,
        optionId: optionFor(questions.find((item) => item.id === questionId)!),
      })),
    });
  }

  beforeAll(async () => {
    const [main, capped] = await Promise.all(
      Object.values(emails).map((email) =>
        prisma.user.create({
          data: { email, name: "Review Learner" },
          select: { id: true },
        }),
      ),
    );
    userMain = main.id;
    userCapped = capped.id;

    const course = await prisma.course.create({
      data: {
        slug: `review-test-${suffix}`,
        title: "Review test course",
        status: "PUBLISHED",
      },
      select: { id: true },
    });
    courseId = course.id;

    const lesson = await prisma.lesson.create({
      data: {
        courseId: course.id,
        slug: "review-lesson",
        title: "Review lesson",
        content: "# Review",
        order: 1,
      },
      select: { id: true },
    });
    lessonId = lesson.id;

    for (let index = 1; index <= 6; index += 1) {
      const question = await prisma.question.create({
        data: {
          lessonId: lesson.id,
          variant: 1,
          type: "SINGLE_CHOICE",
          prompt: `Review question ${index}?`,
          explanation: `Review explanation ${index}.`,
          order: index,
          options: {
            create: [
              { text: "Correct", isCorrect: true, order: 1 },
              { text: "Wrong A", isCorrect: false, order: 2 },
              { text: "Wrong B", isCorrect: false, order: 3 },
            ],
          },
        },
        select: {
          id: true,
          options: { select: { id: true, isCorrect: true } },
        },
      });
      questions.push(question);
    }

    // Five recent mistakes are reviewable; the 15-day-old one is outside the
    // 14-day window and must never be served.
    await createWrongAttempt(
      userMain,
      questions.slice(0, 5).map((question) => question.id),
      now,
    );
    await createWrongAttempt(userMain, [questions[5].id], fifteenDaysAgo);
    await createWrongAttempt(
      userCapped,
      questions.slice(0, 3).map((question) => question.id),
      now,
    );
  });

  afterAll(async () => {
    if (!hasDatabase) return;

    // Users cascade their attempts, reviews and XP events.
    await prisma.user.deleteMany({
      where: { email: { in: Object.values(emails) } },
    });
    await prisma.course.deleteMany({ where: { id: courseId } });
    await prisma.$disconnect();
  });

  it("serves at most five distinct mistakes from the last 14 days", async () => {
    const selection = await getReviewSelection(userMain, now);

    expect(selection.eligibleCount).toBe(5);
    expect(selection.questions).toHaveLength(5);
    expect(selection.windowDays).toBe(14);
    expect(selection.minQuestions).toBe(3);
    expect(selection.maxQuestions).toBe(5);

    const served = new Set(selection.questions.map((question) => question.id));
    expect(served.size).toBe(5);
    expect(served.has(questions[5].id)).toBe(false);
  });

  it("scores a review, pays XP once and replays the same key safely", async () => {
    const ids = questions.slice(0, 3).map((question) => question.id);
    const reviewPayload = payload(ids, correctOption);
    const result = await submitReview({
      userId: userMain,
      payload: reviewPayload,
      now,
    });

    expect(result.duplicate).toBe(false);
    expect(result.score).toBe(3);
    expect(result.maxScore).toBe(3);
    expect(result.xpAwarded).toBe(3 * RULES.correctAnswerXp);
    expect(result.xp.total).toBe(3 * RULES.correctAnswerXp);
    expect(result.xp.level).toBe(1);
    expect(result.answers.every((answer) => answer.isCorrect)).toBe(true);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userMain },
      select: {
        xp: true,
        level: true,
        currentStreak: true,
        longestStreak: true,
        lastActiveDay: true,
      },
    });
    expect(user.xp).toBe(3 * RULES.correctAnswerXp);
    expect(user.level).toBe(1);

    // Review is a practice loop: no streak and no daily-goal row.
    const streakDays = await prisma.streakDay.count({ where: { userId: userMain } });
    expect(streakDays).toBe(0);
    expect(user.currentStreak).toBe(0);
    expect(user.longestStreak).toBe(0);
    expect(user.lastActiveDay).toBeNull();

    // Replaying the exact request returns the stored result and never pays again.
    const duplicate = await submitReview({
      userId: userMain,
      payload: reviewPayload,
      now,
    });
    expect(duplicate.duplicate).toBe(true);
    expect(duplicate.xpAwarded).toBe(result.xpAwarded);
    expect(duplicate.xp.total).toBe(result.xp.total);
    expect(
      await prisma.reviewSession.count({
        where: {
          userId: userMain,
          idempotencyKey: reviewPayload.idempotencyKey,
        },
      }),
    ).toBe(1);

    const afterReplay = await prisma.user.findUniqueOrThrow({
      where: { id: userMain },
      select: { xp: true },
    });
    expect(afterReplay.xp).toBe(result.xp.total);
  });

  it("does not pay again for the same questions in a new review", async () => {
    const ids = questions.slice(0, 3).map((question) => question.id);
    const result = await submitReview({
      userId: userMain,
      payload: payload(ids, correctOption),
      now,
    });

    expect(result.score).toBe(3);
    expect(result.xpAwarded).toBe(0);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userMain },
      select: { xp: true },
    });
    expect(user.xp).toBe(3 * RULES.correctAnswerXp);
  });

  it("pays only for questions that have never been recovered", async () => {
    const ids = [questions[3].id, questions[4].id, questions[0].id];
    const result = await submitReview({
      userId: userMain,
      payload: payload(ids, correctOption),
      now,
    });

    expect(result.score).toBe(3);
    expect(result.xpAwarded).toBe(2 * RULES.correctAnswerXp);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userMain },
      select: { xp: true },
    });
    expect(user.xp).toBe(5 * RULES.correctAnswerXp);
  });

  it("rejects questions outside the 14-day mistake window", async () => {
    const ids = [questions[5].id, questions[0].id, questions[1].id];

    await expect(
      submitReview({
        userId: userMain,
        payload: payload(ids, correctOption),
        now,
      }),
    ).rejects.toBeInstanceOf(ReviewError);
  });

  it("applies the shared daily XP cap last", async () => {
    await prisma.xpEvent.create({
      data: {
        userId: userCapped,
        amount: RULES.dailyXpCap - 3,
        reason: "test_cap",
        sourceId: `cap-${suffix}`,
        createdAt: now,
      },
    });

    const ids = questions.slice(0, 3).map((question) => question.id);
    const result = await submitReview({
      userId: userCapped,
      payload: payload(ids, correctOption),
      now,
    });

    expect(result.xpAwarded).toBe(3);
    expect(result.xp.capped).toBe(true);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: userCapped },
      select: { xp: true },
    });
    expect(user.xp).toBe(3);
  });
});
