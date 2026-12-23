import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getLessonForLearner } from "@/server/db/courses";
import { addDays, localDayStart } from "@/domain/local-day";
import { AttemptError, checkQuestionAnswer, submitAttempt } from "./attempts";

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
  streakUserId: "",
  milestoneUserId: "",
  graceUserId: "",
  petUserId: "",
  concurrentUserId: "",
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
    const streakUser = await prisma.user.create({
      data: {
        email: `attempt-streak-${suffix}@narm.test`,
        name: "Streak Learner",
      },
      select: { id: true },
    });
    const milestoneUser = await prisma.user.create({
      data: {
        email: `attempt-milestone-${suffix}@narm.test`,
        name: "Milestone Learner",
      },
      select: { id: true },
    });
    const graceUser = await prisma.user.create({
      data: {
        email: `attempt-grace-${suffix}@narm.test`,
        name: "Grace Learner",
      },
      select: { id: true },
    });
    const petUser = await prisma.user.create({
      data: {
        email: `attempt-pet-${suffix}@narm.test`,
        name: "Pet Learner",
      },
      select: { id: true },
    });
    const concurrentUser = await prisma.user.create({
      data: {
        email: `attempt-concurrent-${suffix}@narm.test`,
        name: "Concurrent Learner",
      },
      select: { id: true },
    });
    ids.userId = user.id;
    ids.cappedUserId = cappedUser.id;
    ids.improvementUserId = improvementUser.id;
    ids.variantUserId = variantUser.id;
    ids.streakUserId = streakUser.id;
    ids.milestoneUserId = milestoneUser.id;
    ids.graceUserId = graceUser.id;
    ids.petUserId = petUser.id;
    ids.concurrentUserId = concurrentUser.id;

    // An adopted companion with three past learning days: 3 × (10 + 4) = 42
    // growth points, enough for SMALL. Legacy `careBonus` is intentionally
    // ignored. Only the first completed lesson of the day may add its +1 XP.
    await prisma.pet.create({
      data: { userId: petUser.id, species: "CAT", careBonus: 40 },
    });
    const today = localDayStart(new Date());
    await prisma.streakDay.createMany({
      data: [1, 2, 3].map((offset) => ({
        userId: petUser.id,
        day: addDays(today, -offset),
        lessonsCompleted: 1,
        totalAnswers: 2,
        correctAnswers: 2,
      })),
    });

    const course = await prisma.course.create({
      data: {
        slug: `attempt-test-${suffix}`,
        title: "Attempt test course",
        status: "PUBLISHED",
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
            `attempt-streak-${suffix}@narm.test`,
            `attempt-milestone-${suffix}@narm.test`,
            `attempt-grace-${suffix}@narm.test`,
            `attempt-pet-${suffix}@narm.test`,
            `attempt-concurrent-${suffix}@narm.test`,
          ],
        },
      },
    });
    await prisma.course.deleteMany({ where: { id: ids.courseId } });
    await prisma.$disconnect();
  });

  it("checks one answer for immediate feedback without writing attempts or XP", async () => {
    const before = await prisma.user.findUniqueOrThrow({
      where: { id: ids.concurrentUserId },
      select: { xp: true },
    });
    const wrong = await checkQuestionAnswer({
      lessonId: ids.lessonId,
      payload: {
        questionId: ids.firstQuestionId,
        optionId: ids.firstWrongOptionId,
        variant: 1,
      },
    });
    expect(wrong.isCorrect).toBe(false);
    expect(wrong.correctOptionId).toBe(ids.firstCorrectOptionId);
    expect(wrong.explanation).toBeTruthy();

    const correct = await checkQuestionAnswer({
      lessonId: ids.lessonId,
      payload: {
        questionId: ids.firstQuestionId,
        optionId: ids.firstCorrectOptionId,
        variant: 1,
      },
    });
    expect(correct.isCorrect).toBe(true);

    await expect(
      checkQuestionAnswer({
        lessonId: ids.lessonId,
        payload: {
          questionId: ids.firstQuestionId,
          optionId: "not-an-option",
          variant: 1,
        },
      }),
    ).rejects.toMatchObject({ code: "invalid" });

    const after = await prisma.user.findUniqueOrThrow({
      where: { id: ids.concurrentUserId },
      select: { xp: true },
    });
    expect(after.xp).toBe(before.xp);
    expect(
      await prisma.lessonAttempt.count({ where: { userId: ids.concurrentUserId } }),
    ).toBe(0);
  });

  it("awards lesson, per-answer, perfect and daily XP on first completion", async () => {
    const result = await submitAttempt({
      userId: ids.userId,
      lessonId: ids.lessonId,
      payload: { idempotencyKey: `first-${suffix}`, answers: answersForBothQuestions() },
    });

    expect(result.score).toBe(2);
    expect(result.maxScore).toBe(2);
    expect(result.duplicate).toBe(false);
    // 10 lesson + 2*5 answers + 10 perfect + 10 first activity + 20 daily goal
    expect(result.xp.awarded).toBe(60);
    expect(result.xp.raw).toBe(60);
    expect(result.xp.level).toBe(1);
    expect(result.xp.daily).toMatchObject({
      awarded: 30,
      activity: 10,
      streakBonus: 0,
      goal: 20,
      streak: 1,
      goalCompleted: true,
    });
    // A1: advisory mastery feedback accompanies every quiz result.
    expect(result.mastery.after.evidenceCount).toBeGreaterThanOrEqual(2);
    expect(result.mastery.title).toBeTruthy();
    expect(result.mastery.body).toContain("مشورتی");

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: ids.userId },
      select: { xp: true, level: true, currentStreak: true, longestStreak: true },
    });
    const sum = await prisma.xpEvent.aggregate({
      where: { userId: ids.userId },
      _sum: { amount: true },
    });

    expect(user.xp).toBe(60);
    expect(user.currentStreak).toBe(1);
    expect(user.longestStreak).toBe(1);
    expect(sum._sum.amount).toBe(user.xp);
  });

  it("adds an active pet's bond XP only on the first lesson of the day", async () => {
    const first = await submitAttempt({
      userId: ids.petUserId,
      lessonId: ids.lessonId,
      payload: {
        idempotencyKey: `pet-1-${suffix}`,
        answers: answersForBothQuestions(),
      },
    });

    expect(first.pet).toMatchObject({
      name: "همراه",
      species: "CAT",
      stage: "SMALL",
      bonus: 1,
      paid: 1,
    });
    expect(first.xp.awarded).toBe(61); // 60 normal first-lesson XP + 1 bond

    const second = await submitAttempt({
      userId: ids.petUserId,
      lessonId: ids.lessonId,
      payload: {
        idempotencyKey: `pet-2-${suffix}`,
        answers: answersForBothQuestions(),
      },
    });
    expect(second.pet?.paid).toBe(0);
    expect(second.xp.awarded).toBe(0);

    const events = await prisma.xpEvent.findMany({
      where: { userId: ids.petUserId, reason: "pet_bond" },
    });
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ amount: 1 });

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: ids.petUserId },
      select: { xp: true },
    });
    const sum = await prisma.xpEvent.aggregate({
      where: { userId: ids.petUserId },
      _sum: { amount: true },
    });
    expect(user.xp).toBe(61);
    expect(sum._sum.amount).toBe(user.xp);

    // Both completed attempts left one shared lesson memory each; replay
    // protection and memory uniqueness keep the timeline accurate.
    const memories = await prisma.petMemory.findMany({
      where: { userId: ids.petUserId },
      orderBy: { occurredAt: "asc" },
    });
    expect(memories).toHaveLength(2);
    expect(memories.every((memory) => memory.kind === "LESSON")).toBe(true);
  });

  it("returns the original quiz result when the same key is retried", async () => {    const replay = await submitAttempt({
      userId: ids.userId,
      lessonId: ids.lessonId,
      payload: { idempotencyKey: `first-${suffix}`, answers: answersForBothQuestions() },
    });

    expect(replay.duplicate).toBe(true);
    expect(replay.score).toBe(2);
    // Retries never pay daily bonuses again; this is the original quiz award.
    expect(replay.xp.awarded).toBe(30);
    expect(replay.xp.daily.awarded).toBe(0);

    const eventCount = await prisma.xpEvent.count({ where: { userId: ids.userId } });
    expect(eventCount).toBe(3); // lesson + daily activity + daily goal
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
    expect(repeat.xp.daily.awarded).toBe(0);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: ids.userId },
      select: { xp: true, currentStreak: true },
    });
    expect(user.xp).toBe(60);
    expect(user.currentStreak).toBe(1);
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
    expect(first.xp.awarded).toBe(40); // 10 first completion + 10 activity + 20 goal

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

    expect(user.xp).toBe(60);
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
    expect(result.xp.awarded).toBe(60);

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

    expect(result.xp.raw).toBe(60); // 30 quiz + 10 activity + 20 goal
    expect(result.xp.awarded).toBe(0);
    expect(result.xp.capped).toBe(true);
  });

  it("counts one streak day per local day and pays the daily bonus once", async () => {
    const dayOne = new Date("2026-01-05T08:30:00.000Z"); // 12:00 in Tehran
    const first = await submitAttempt({
      userId: ids.streakUserId,
      lessonId: ids.lessonId,
      payload: { idempotencyKey: `streak-1-${suffix}`, answers: answersForBothQuestions() },
      now: dayOne,
    });
    expect(first.xp.awarded).toBe(60);
    expect(first.xp.daily).toMatchObject({ activity: 10, goal: 20, streak: 1 });

    const sameDay = await submitAttempt({
      userId: ids.streakUserId,
      lessonId: ids.lessonId,
      payload: {
        idempotencyKey: `streak-1b-${suffix}`,
        answers: answersForBothQuestions(),
      },
      // 23:00 in Tehran, still the same local day.
      now: new Date("2026-01-05T19:30:00.000Z"),
    });
    expect(sameDay.xp.awarded).toBe(0);
    expect(sameDay.xp.daily.streak).toBe(1);

    const dayTwo = await submitAttempt({
      userId: ids.streakUserId,
      lessonId: ids.lessonId,
      payload: { idempotencyKey: `streak-2-${suffix}`, answers: answersForBothQuestions() },
      now: new Date("2026-01-06T08:30:00.000Z"),
    });
    // The quiz is already perfected, so only the daily habit rewards remain.
    expect(dayTwo.xp.awarded).toBe(30);
    expect(dayTwo.xp.daily).toMatchObject({
      activity: 10,
      streakBonus: 0,
      goal: 20,
      streak: 2,
    });

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: ids.streakUserId },
      select: { xp: true, currentStreak: true, longestStreak: true },
    });
    expect(user.xp).toBe(90);
    expect(user.currentStreak).toBe(2);
    expect(user.longestStreak).toBe(2);
  });

  it("pays the seven-day milestone once and restarts after a gap", async () => {
    const start = new Date("2026-02-01T08:30:00.000Z");
    const dayMs = 24 * 60 * 60 * 1000;

    let last = null;
    for (let index = 0; index < 7; index += 1) {
      last = await submitAttempt({
        userId: ids.milestoneUserId,
        lessonId: ids.lessonId,
        payload: {
          idempotencyKey: `milestone-${index}-${suffix}`,
          answers: answersForBothQuestions(),
        },
        now: new Date(start.getTime() + index * dayMs),
      });
    }

    expect(last!.xp.daily.streak).toBe(7);
    expect(last!.xp.daily.streakBonus).toBe(50);
    expect(last!.xp.awarded).toBe(80); // 10 activity + 50 milestone + 20 goal
    expect(last!.xp.total).toBe(290);

    const milestones = await prisma.xpEvent.count({
      where: { userId: ids.milestoneUserId, reason: "streak_milestone" },
    });
    expect(milestones).toBe(1);

    const afterGap = await submitAttempt({
      userId: ids.milestoneUserId,
      lessonId: ids.lessonId,
      payload: { idempotencyKey: `gap-${suffix}`, answers: answersForBothQuestions() },
      now: new Date(start.getTime() + 10 * dayMs),
    });

    expect(afterGap.xp.daily.streak).toBe(1);
    expect(afterGap.xp.daily.streakBonus).toBe(0);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: ids.milestoneUserId },
      select: { currentStreak: true, longestStreak: true },
    });
    expect(user.currentStreak).toBe(1);
    expect(user.longestStreak).toBe(7);
  });

  it("uses an earned grace card to bridge one missed day and can earn another at the milestone", async () => {
    await prisma.user.update({
      where: { id: ids.graceUserId },
      data: {
        currentStreak: 6,
        longestStreak: 6,
        lastActiveDay: new Date("2026-03-08T00:00:00.000Z"),
        streakGraceCards: 1,
      },
    });

    const result = await submitAttempt({
      userId: ids.graceUserId,
      lessonId: ids.lessonId,
      payload: {
        idempotencyKey: `grace-${suffix}`,
        answers: answersForBothQuestions(),
      },
      now: new Date("2026-03-10T08:30:00.000Z"),
    });

    expect(result.xp.daily).toMatchObject({
      streak: 7,
      graceUsed: 1,
      graceEarned: 1,
      graceCards: 1,
      streakBonus: 50,
    });
    const stored = await prisma.user.findUniqueOrThrow({
      where: { id: ids.graceUserId },
      select: {
        currentStreak: true,
        streakGraceCards: true,
        lastActiveDay: true,
      },
    });
    expect(stored.currentStreak).toBe(7);
    expect(stored.streakGraceCards).toBe(1);
    expect(stored.lastActiveDay?.toISOString().slice(0, 10)).toBe("2026-03-10");
  });

  it("rejects a partial answer set so one answer cannot complete a lesson", async () => {
    await expect(
      submitAttempt({
        userId: ids.concurrentUserId,
        lessonId: ids.lessonId,
        payload: {
          idempotencyKey: `partial-${suffix}`,
          answers: [
            { questionId: ids.firstQuestionId, optionId: ids.firstCorrectOptionId },
          ],
        },
      }),
    ).rejects.toMatchObject({ code: "invalid" });
  });

  it("rejects an option that belongs to another question", async () => {
    await expect(
      submitAttempt({
        userId: ids.concurrentUserId,
        lessonId: ids.lessonId,
        payload: {
          idempotencyKey: `foreign-option-${suffix}`,
          answers: [
            { questionId: ids.firstQuestionId, optionId: ids.secondCorrectOptionId },
            { questionId: ids.secondQuestionId, optionId: ids.secondCorrectOptionId },
          ],
        },
      }),
    ).rejects.toMatchObject({ code: "invalid" });
  });

  it("keeps User.xp equal to the ledger under concurrent submissions", async () => {
    await Promise.all([
      submitAttempt({
        userId: ids.concurrentUserId,
        lessonId: ids.lessonId,
        payload: {
          idempotencyKey: `concurrent-a-${suffix}`,
          answers: answersForBothQuestions(),
        },
      }),
      submitAttempt({
        userId: ids.concurrentUserId,
        lessonId: ids.lessonId,
        payload: {
          idempotencyKey: `concurrent-b-${suffix}`,
          answers: answersForBothQuestions(),
        },
      }),
    ]);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: ids.concurrentUserId },
      select: { xp: true },
    });
    const sum = await prisma.xpEvent.aggregate({
      where: { userId: ids.concurrentUserId },
      _sum: { amount: true },
    });
    const lessonEvents = await prisma.xpEvent.findMany({
      where: { userId: ids.concurrentUserId, reason: "lesson_completed" },
    });

    expect(sum._sum.amount).toBe(60);
    expect(user.xp).toBe(sum._sum.amount);
    expect(lessonEvents).toHaveLength(1);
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
