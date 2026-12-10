import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getAdaptiveSummary, getWeakLessons, getWeekActivity } from "./adaptive";
import { addDays, localDayStart } from "@/domain/local-day";

/**
 * Integration tests for the adaptive-path read models: weak topics computed
 * from real answer history and the seven-day activity window.
 *
 * They run against the real PostgreSQL database and create their own isolated
 * user/course rows (tagged with a unique suffix), so they never touch seeded
 * demo data. Skipped when DATABASE_URL is absent.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const NOW = new Date();
const TODAY = localDayStart(NOW);

const ids = {
  weakUserId: "",
  strongUserId: "",
  freshUserId: "",
  courseId: "",
  lessonId: "",
  questionId: "",
  secondQuestionId: "",
};

/** Two completed attempts, every answer wrong: four answers, 0% accuracy. */
async function seedWrongHistory(userId: string) {
  for (const attemptNumber of [1, 2]) {
    await prisma.lessonAttempt.create({
      data: {
        userId,
        lessonId: ids.lessonId,
        idempotencyKey: `adaptive-wrong-${attemptNumber}-${suffix}`,
        score: 0,
        maxScore: 2,
        variant: 1,
        completedAt: NOW,
        answers: {
          create: [
            { questionId: ids.questionId, isCorrect: false },
            { questionId: ids.secondQuestionId, isCorrect: false },
          ],
        },
      },
    });
  }
}

describe.skipIf(!hasDatabase)("adaptive path (integration)", () => {
  beforeAll(async () => {
    const [weak, strong, fresh] = await Promise.all([
      prisma.user.create({
        data: { email: `adaptive-weak-${suffix}@narm.test`, name: "Weak Learner" },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `adaptive-strong-${suffix}@narm.test`, name: "Strong Learner" },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `adaptive-fresh-${suffix}@narm.test`, name: "Fresh Learner" },
        select: { id: true },
      }),
    ]);
    ids.weakUserId = weak.id;
    ids.strongUserId = strong.id;
    ids.freshUserId = fresh.id;

    const course = await prisma.course.create({
      data: {
        slug: `adaptive-test-${suffix}`,
        title: "Adaptive test course",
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
    ids.questionId = first.id;
    ids.lessonId = first.lessonId;

    const second = await prisma.question.create({
      data: {
        lessonId: first.lessonId,
        type: "SINGLE_CHOICE",
        prompt: "Second question?",
        explanation: "Second explanation.",
        order: 2,
        options: {
          create: [
            { text: "Correct too", isCorrect: true, order: 1 },
            { text: "Wrong too", isCorrect: false, order: 2 },
          ],
        },
      },
      select: { id: true },
    });
    ids.secondQuestionId = second.id;
  });

  afterAll(async () => {
    if (!hasDatabase) return;

    await prisma.user.deleteMany({
      where: { email: { contains: `adaptive-${suffix}` } },
    });
    await prisma.course.deleteMany({ where: { id: ids.courseId } });
    await prisma.$disconnect();
  });

  it("reports no weak topic for a learner with no history", async () => {
    const weakTopics = await getWeakLessons(ids.freshUserId, NOW);

    expect(weakTopics).toEqual([]);
  });

  it("computes a weak topic from real wrong answers, with its link", async () => {
    await seedWrongHistory(ids.weakUserId);

    const weakTopics = await getWeakLessons(ids.weakUserId, NOW);

    expect(weakTopics).toHaveLength(1);
    expect(weakTopics[0]).toMatchObject({
      lessonId: ids.lessonId,
      title: "Lesson one",
      courseSlug: `adaptive-test-${suffix}`,
      lessonSlug: "lesson-one",
      answers: 4,
    });
    expect(weakTopics[0].accuracy).toBe(0);
    expect(weakTopics[0].accuracy).toBeLessThan(0.5);
  });

  it("does not flag a lesson whose recent accuracy is healthy", async () => {
    // Two attempts, one right and one wrong: 50% accuracy is not weak.
    for (const attemptNumber of [1, 2]) {
      const correct = attemptNumber === 1;
      await prisma.lessonAttempt.create({
        data: {
          userId: ids.strongUserId,
          lessonId: ids.lessonId,
          idempotencyKey: `adaptive-strong-${attemptNumber}-${suffix}`,
          score: correct ? 2 : 0,
          maxScore: 2,
          variant: 1,
          completedAt: NOW,
          answers: {
            create: [
              {
                questionId: ids.questionId,
                isCorrect: correct,
                optionId: correct
                  ? (
                      await prisma.option.findFirstOrThrow({
                        where: { questionId: ids.questionId, isCorrect: true },
                        select: { id: true },
                      })
                    ).id
                  : null,
              },
              { questionId: ids.secondQuestionId, isCorrect: correct },
            ],
          },
        },
      });
    }

    const weakTopics = await getWeakLessons(ids.strongUserId, NOW);
    expect(weakTopics).toEqual([]);
  });

  it("fills the seven-day activity window and ignores older rows", async () => {
    await prisma.streakDay.createMany({
      data: [
        {
          userId: ids.weakUserId,
          day: TODAY,
          lessonsCompleted: 1,
          totalAnswers: 4,
          correctAnswers: 1,
        },
        {
          userId: ids.weakUserId,
          day: addDays(TODAY, -2),
          lessonsCompleted: 2,
          totalAnswers: 6,
          correctAnswers: 5,
        },
        // Outside the window: must not leak into the chart.
        {
          userId: ids.weakUserId,
          day: addDays(TODAY, -9),
          lessonsCompleted: 3,
          totalAnswers: 30,
          correctAnswers: 30,
        },
      ],
    });

    const week = await getWeekActivity(ids.weakUserId, NOW);

    expect(week.days).toHaveLength(7);
    expect(week.days[6].day).toEqual(TODAY);
    expect(week.days[6]).toMatchObject({
      lessons: 1,
      answers: 4,
      correct: 1,
      active: true,
    });
    expect(week.days[4]).toMatchObject({ lessons: 2, answers: 6, correct: 5, active: true });
    expect(week.days[5].active).toBe(false);
    expect(week.totals).toEqual({
      lessons: 3,
      answers: 10,
      correct: 6,
      activeDays: 2,
    });
  });

  it("serves the combined summary the dashboard renders", async () => {
    const summary = await getAdaptiveSummary(ids.weakUserId, NOW);

    expect(summary.weakTopics).toHaveLength(1);
    expect(summary.weakTopics[0].lessonSlug).toBe("lesson-one");
    expect(summary.week.days).toHaveLength(7);
    expect(summary.week.totals.answers).toBeGreaterThan(0);

    const fresh = await getAdaptiveSummary(ids.freshUserId, NOW);
    expect(fresh.weakTopics).toEqual([]);
    expect(fresh.week.totals).toEqual({
      lessons: 0,
      answers: 0,
      correct: 0,
      activeDays: 0,
    });
  });
});
