import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getLessonForLearner } from "@/server/db/courses";
import { AttemptError, submitAttempt } from "./attempts";

/**
 * Integration tests for the attempt + XP pipeline.
 *
 * They run against the real PostgreSQL database (local `narm`, or the CI
 * service) and create their own isolated course/user rows, so they never touch
 * the seeded demo data. Skipped when DATABASE_URL is absent.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const ids = {
  userId: "",
  cappedUserId: "",
  improvementUserId: "",
  variantUserId: "",
  courseId: "",
  lessonId: "",
  secondLessonId: "",
  firstQuestionId: "",
  firstCorrectOptionId: "",
  firstWrongOptionId: "",
  secondQuestionId: "",
  secondCorrectOptionId: "",
  secondWrongOptionId: "",
  variantQuestionId: "",
  variantCorrectOptionId: "",
  variantWrongOptionId: "",
  variantSecondQuestionId: "",
  variantSecondCorrectOptionId: "",
  variantSecondWrongOptionId: "",
};

function answersForBothQuestions() {
  return [
    { questionId: ids.firstQuestionId, optionId: ids.firstCorrectOptionId },
    { questionId: ids.secondQuestionId, optionId: ids.secondCorrectOptionId },
  ];
}

function wrongAnswersForBothQuestions() {
  return [
    { questionId: ids.firstQuestionId, optionId: ids.firstWrongOptionId },
    { questionId: ids.secondQuestionId, optionId: ids.secondWrongOptionId },
  ];
}

describe.skipIf(!hasDatabase)("submitAttempt (integration)", () => {
  beforeAll(async () => {
    const user = await prisma.user.create({
      data: { email: `attempt-test-${suffix}@narm.test`, name: "Test Learner" },
      select: { id: true },
    });
    const cappedUser = await prisma.user.create({
      data: { email: `attempt-cap-${suffix}@narm.test`, name: "Capped Learner" },
      select: { id: true },
    });
    const improvementUser = await prisma.user.create({
      data: {
        email: `attempt-improve-${suffix}@narm.test`,
        name: "Improving Learner",
      },
      select: { id: true },
    });
    const variantUser = await prisma.user.create({
      data: {
        email: `attempt-variant-${suffix}@narm.test`,
        name: "Variant Learner",
      },
      select: { id: true },
    });
    ids.userId = user.id;
    ids.cappedUserId = cappedUser.id;
    ids.improvementUserId = improvementUser.id;
    ids.variantUserId = variantUser.id;

    const course = await prisma.course.create({
      data: {
        slug: `attempt-test-${suffix}`,
        title: "Attempt test course",
        published: true,
      },
      select: { id: true },
    });
    ids.courseId = course.id;

    const first = await prisma.question.create({
      data: {
        lesson: {
          create: {
            courseId: course.id,
            slug: "lesson-one",
            title: "Lesson one",
            content: "# One",
            order: 1,
          },
        },
        type: "SINGLE_CHOICE",
        prompt: "First question?",
        explanation: "First explanation.",
        order: 1,
        options: {
          create: [
            { text: "Correct", isCorrect: true, order: 1 },
            { text: "Wrong", isCorrect: false, order: 2 },
          ],
        },
      },
      select: {
        id: true,
        lessonId: true,
        options: { select: { id: true, isCorrect: true } },
      },
    });

    ids.lessonId = first.lessonId;
    ids.firstQuestionId = first.id;
    ids.firstCorrectOptionId = first.options.find((option) => option.isCorrect)!.id;
    ids.firstWrongOptionId = first.options.find((option) => !option.isCorrect)!.id;

    const second = await prisma.question.create({
      data: {
        lessonId: first.lessonId,
        type: "SINGLE_CHOICE",
        prompt: "Second question?",
        explanation: "Second explanation.",
        order: 2,
        options: {
          create: [
            { text: "Wrong", isCorrect: false, order: 1 },
            { text: "Correct", isCorrect: true, order: 2 },
          ],
        },
      },
      select: {
        id: true,
        options: { select: { id: true, isCorrect: true } },
      },
    });

    ids.secondQuestionId = second.id;
    ids.secondCorrectOptionId = second.options.find((option) => option.isCorrect)!.id;
    ids.secondWrongOptionId = second.options.find((option) => !option.isCorrect)!.id;

    const variantFirst = await prisma.question.create({
      data: {
        lessonId: first.lessonId,
        variant: 2,
        type: "SINGLE_CHOICE",
        prompt: "First question, variant two?",
        explanation: "Variant two explanation.",
        order: 1,
        options: {
          create: [
            { text: "Correct v2", isCorrect: true, order: 1 },
            { text: "Wrong v2", isCorrect: false, order: 2 },
          ],
        },
      },
      select: {
        id: true,
        options: { select: { id: true, isCorrect: true } },
      },
    });
    ids.variantQuestionId = variantFirst.id;
    ids.variantCorrectOptionId = variantFirst.options.find((option) => option.isCorrect)!.id;
    ids.variantWrongOptionId = variantFirst.options.find((option) => !option.isCorrect)!.id;

    const variantSecond = await prisma.question.create({
      data: {
        lessonId: first.lessonId,
        variant: 2,
        type: "SINGLE_CHOICE",
        prompt: "Second question, variant two?",
        explanation: "Variant two explanation.",
        order: 2,
        options: {
          create: [
            { text: "Wrong v2", isCorrect: false, order: 1 },
            { text: "Correct v2", isCorrect: true, order: 2 },
          ],
        },
      },
      select: {
        id: true,
        options: { select: { id: true, isCorrect: true } },
      },
    });
    ids.variantSecondQuestionId = variantSecond.id;
    ids.variantSecondCorrectOptionId = variantSecond.options.find(
      (option) => option.isCorrect,
    )!.id;
    ids.variantSecondWrongOptionId = variantSecond.options.find(
      (option) => !option.isCorrect,
    )!.id;

    const secondLesson = await prisma.lesson.create({
      data: {
        courseId: course.id,
        slug: "lesson-two",
        title: "Lesson two",
        content: "# Two",
        order: 2,
        questions: {
          create: {
            type: "TRUE_FALSE",
            prompt: "True or false?",
            order: 1,
            options: {
              create: [
                { text: "True", isCorrect: true, order: 1 },
                { text: "False", isCorrect: false, order: 2 },
              ],
            },
          },
        },
      },
      select: { id: true },
    });
    ids.secondLessonId = secondLesson.id;
  });

  afterAll(async () => {
    if (!hasDatabase) return;

    // Deleting the users removes attempts and XP events; deleting the course
    // removes lessons, questions and answers.
    await prisma.user.deleteMany({
      where: {
        email: {
          in: [
            `attempt-test-${suffix}@narm.test`,
            `attempt-cap-${suffix}@narm.test`,
            `attempt-improve-${suffix}@narm.test`,
            `attempt-variant-${suffix}@narm.test`,
          ],
        },
      },
    });
    await prisma.course.deleteMany({ where: { id: ids.courseId } });
    await prisma.$disconnect();
  });

  it("awards lesson, per-answer and perfect XP on first completion", async () => {
    const result = await submitAttempt({
      userId: ids.userId,
      lessonId: ids.lessonId,
      payload: { idempotencyKey: `first-${suffix}`, answers: answersForBothQuestions() },
    });

    expect(result.score).toBe(2);
    expect(result.maxScore).toBe(2);
    expect(result.duplicate).toBe(false);
    expect(result.xp.awarded).toBe(30); // 10 lesson + 2*5 answers + 10 perfect
    expect(result.xp.level).toBe(1);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: ids.userId },
      select: { xp: true, level: true },
    });
    const sum = await prisma.xpEvent.aggregate({
      where: { userId: ids.userId },
      _sum: { amount: true },
    });

    expect(user.xp).toBe(30);
    expect(sum._sum.amount).toBe(user.xp);
  });

  it("returns the original result when the same key is retried", async () => {
    const replay = await submitAttempt({
      userId: ids.userId,
      lessonId: ids.lessonId,
      payload: { idempotencyKey: `first-${suffix}`, answers: answersForBothQuestions() },
    });

    expect(replay.duplicate).toBe(true);
    expect(replay.score).toBe(2);
    expect(replay.xp.awarded).toBe(30);

    const eventCount = await prisma.xpEvent.count({ where: { userId: ids.userId } });
    expect(eventCount).toBe(1);
  });

  it("never pays twice for repeating a completed lesson", async () => {
    const repeat = await submitAttempt({
      userId: ids.userId,
      lessonId: ids.lessonId,
      payload: { idempotencyKey: `second-${suffix}`, answers: answersForBothQuestions() },
    });

    expect(repeat.duplicate).toBe(false);
    expect(repeat.score).toBe(2);
    expect(repeat.xp.awarded).toBe(0);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: ids.userId },
      select: { xp: true },
    });
    expect(user.xp).toBe(30);
  });

  it("lets a learner recover XP by improving after a zero-score attempt", async () => {
    const first = await submitAttempt({
      userId: ids.improvementUserId,
      lessonId: ids.lessonId,
      payload: {
        idempotencyKey: `improve-1-${suffix}`,
        answers: wrongAnswersForBothQuestions(),
      },
    });
    expect(first.score).toBe(0);
    expect(first.xp.awarded).toBe(10); // first completion, no correct answers

    const second = await submitAttempt({
      userId: ids.improvementUserId,
      lessonId: ids.lessonId,
      payload: {
        idempotencyKey: `improve-2-${suffix}`,
        answers: [
          { questionId: ids.firstQuestionId, optionId: ids.firstCorrectOptionId },
          { questionId: ids.secondQuestionId, optionId: ids.secondWrongOptionId },
        ],
      },
    });
    expect(second.score).toBe(1);
    expect(second.xp.awarded).toBe(5); // only the newly-correct answer
    expect(second.xp.previousBest).toBe(0);
    expect(second.xp.best).toBe(1);
    expect(second.xp.improved).toBe(true);

    const third = await submitAttempt({
      userId: ids.improvementUserId,
      lessonId: ids.lessonId,
      payload: {
        idempotencyKey: `improve-3-${suffix}`,
        answers: answersForBothQuestions(),
      },
    });
    expect(third.score).toBe(2);
    expect(third.xp.awarded).toBe(15); // one new answer + first perfect bonus

    const fourth = await submitAttempt({
      userId: ids.improvementUserId,
      lessonId: ids.lessonId,
      payload: {
        idempotencyKey: `improve-4-${suffix}`,
        answers: answersForBothQuestions(),
      },
    });
    expect(fourth.xp.awarded).toBe(0); // no further improvement
    expect(fourth.xp.previousBest).toBe(2);
    expect(fourth.xp.best).toBe(2);
    expect(fourth.xp.improved).toBe(false);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: ids.improvementUserId },
      select: { xp: true },
    });
    const sum = await prisma.xpEvent.aggregate({
      where: { userId: ids.improvementUserId },
      _sum: { amount: true },
    });

    expect(user.xp).toBe(30);
    expect(sum._sum.amount).toBe(user.xp);
  });

  it("scores only the requested quiz variant", async () => {
    const result = await submitAttempt({
      userId: ids.variantUserId,
      lessonId: ids.lessonId,
      payload: {
        idempotencyKey: `variant-${suffix}`,
        variant: 2,
        answers: [
          { questionId: ids.variantQuestionId, optionId: ids.variantCorrectOptionId },
          {
            questionId: ids.variantSecondQuestionId,
            optionId: ids.variantSecondCorrectOptionId,
          },
        ],
      },
    });

    expect(result.variant).toBe(2);
    expect(result.score).toBe(2);
    expect(result.maxScore).toBe(2);
    expect(result.xp.awarded).toBe(30);

    const stored = await prisma.lessonAttempt.findFirstOrThrow({
      where: { userId: ids.variantUserId },
      select: { variant: true },
    });
    expect(stored.variant).toBe(2);
  });

  it("rotates the served variant with the attempt count", async () => {
    const lesson = await getLessonForLearner(
      `attempt-test-${suffix}`,
      "lesson-one",
      ids.variantUserId,
    );

    expect(lesson).not.toBeNull();
    expect(lesson!.variantCount).toBe(2);
    expect(lesson!.variant).toBe(2);
    expect(new Set(lesson!.questions.map((question) => question.id))).toEqual(
      new Set([ids.variantQuestionId, ids.variantSecondQuestionId]),
    );
  });

  it("rejects an unknown quiz variant", async () => {
    await expect(
      submitAttempt({
        userId: ids.variantUserId,
        lessonId: ids.lessonId,
        payload: {
          idempotencyKey: `variant-missing-${suffix}`,
          variant: 9,
          answers: [
            { questionId: ids.variantQuestionId, optionId: ids.variantCorrectOptionId },
            {
              questionId: ids.variantSecondQuestionId,
              optionId: ids.variantSecondCorrectOptionId,
            },
          ],
        },
      }),
    ).rejects.toMatchObject({ code: "invalid" });
  });

  it("clamps the award at the daily XP cap", async () => {
    await prisma.xpEvent.create({
      data: { userId: ids.cappedUserId, amount: 300, reason: "test_seed" },
    });

    const result = await submitAttempt({
      userId: ids.cappedUserId,
      lessonId: ids.lessonId,
      payload: { idempotencyKey: `cap-${suffix}`, answers: answersForBothQuestions() },
    });

    expect(result.xp.raw).toBe(30);
    expect(result.xp.awarded).toBe(0);
    expect(result.xp.capped).toBe(true);
  });

  it("rejects an answer for a question that is not in the lesson", async () => {
    await expect(
      submitAttempt({
        userId: ids.userId,
        lessonId: ids.secondLessonId,
        payload: {
          idempotencyKey: `wrong-question-${suffix}`,
          answers: [{ questionId: ids.firstQuestionId, optionId: ids.firstCorrectOptionId }],
        },
      }),
    ).rejects.toBeInstanceOf(AttemptError);
  });

  it("rejects an unknown lesson", async () => {
    await expect(
      submitAttempt({
        userId: ids.userId,
        lessonId: "does-not-exist",
        payload: { idempotencyKey: `missing-${suffix}`, answers: answersForBothQuestions() },
      }),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});
