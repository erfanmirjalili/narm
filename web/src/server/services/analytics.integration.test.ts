import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getAdminAnalytics } from "./analytics";

/**
 * Integration tests for S4-B: the admin analytics aggregation against real
 * PostgreSQL. A throwaway published course isolates the lesson-level numbers
 * from the seeded demo data and from other test files.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const ids = {
  course: "",
  lesson: "",
  hardQuestion: "",
  easyQuestion: "",
  users: [] as string[],
  oldUser: "",
};

describe.skipIf(!hasDatabase)("admin analytics (integration)", () => {
  beforeAll(async () => {
    if (!hasDatabase) return;

    const users = await Promise.all(
      Array.from({ length: 5 }, (_, index) =>
        prisma.user.create({
          data: {
            email: `analytics-user-${index}-${suffix}@narm.test`,
            name: `Analytics User ${index}`,
          },
          select: { id: true },
        }),
      ),
    );
    const oldUser = await prisma.user.create({
      data: { email: `analytics-old-${suffix}@narm.test`, name: "Analytics Old" },
      select: { id: true },
    });
    ids.users = users.map((user) => user.id);
    ids.oldUser = oldUser.id;

    const course = await prisma.course.create({
      data: {
        slug: `analytics-course-${suffix}`,
        title: `دورهٔ تحلیل ${suffix}`,
        status: "PUBLISHED",
      },
      select: { id: true },
    });
    ids.course = course.id;

    const lesson = await prisma.lesson.create({
      data: {
        courseId: course.id,
        slug: `analytics-lesson-${suffix}`,
        title: `درس تحلیل ${suffix}`,
        content: "محتوای تست تحلیل",
        order: 0,
      },
      select: { id: true },
    });
    ids.lesson = lesson.id;

    const [hardQuestion, easyQuestion] = await Promise.all([
      prisma.question.create({
        data: {
          lessonId: lesson.id,
          prompt: `سؤال سخت ${suffix}`,
          type: "SHORT_TEXT",
          acceptedAnswers: ["پاسخ"],
          order: 0,
        },
        select: { id: true },
      }),
      prisma.question.create({
        data: {
          lessonId: lesson.id,
          prompt: `سؤال آسان ${suffix}`,
          type: "SHORT_TEXT",
          acceptedAnswers: ["پاسخ"],
          order: 1,
        },
        select: { id: true },
      }),
    ]);
    ids.hardQuestion = hardQuestion.id;
    ids.easyQuestion = easyQuestion.id;

    // Three completed attempts (3/6, 6/6, 0/6) and two unfinished ones, so the
    // lesson has five unique attempters and three unique completers (60%).
    const attemptSpecs = [
      { userId: ids.users[0]!, score: 3, completed: true },
      { userId: ids.users[1]!, score: 6, completed: true },
      { userId: ids.users[2]!, score: 0, completed: true },
      { userId: ids.users[3]!, score: 4, completed: false },
      { userId: ids.users[4]!, score: 5, completed: false },
    ];

    for (const spec of attemptSpecs) {
      const attempt = await prisma.lessonAttempt.create({
        data: {
          userId: spec.userId,
          lessonId: lesson.id,
          score: spec.score,
          maxScore: 6,
          completedAt: spec.completed ? new Date() : null,
        },
        select: { id: true },
      });

      // The hard question is always wrong (5 answers, 100% error) and the easy
      // one is wrong only once (5 answers, 20% error, so it must be excluded).
      await prisma.attemptAnswer.createMany({
        data: [
          {
            attemptId: attempt.id,
            questionId: ids.hardQuestion,
            textAnswer: "غلط",
            isCorrect: false,
          },
          {
            attemptId: attempt.id,
            questionId: ids.easyQuestion,
            textAnswer: spec.userId === ids.users[0] ? "غلط" : "درست",
            isCorrect: spec.userId !== ids.users[0],
          },
        ],
      });
    }

    // An unfinished attempt older than the 7-day window, on the same lesson,
    // so range scoping can be checked without changing the completion count.
    await prisma.lessonAttempt.create({
      data: {
        userId: ids.oldUser,
        lessonId: lesson.id,
        score: 6,
        maxScore: 6,
        completedAt: null,
        createdAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000),
      },
    });
  });

  afterAll(async () => {
    if (!hasDatabase) return;

    if (ids.course) {
      await prisma.course.deleteMany({ where: { id: ids.course } });
    }
    const emails = [
      ...ids.users.map((_, index) => `analytics-user-${index}-${suffix}@narm.test`),
      `analytics-old-${suffix}@narm.test`,
    ];
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await prisma.$disconnect();
  });

  it("computes per-lesson completion from unique users", async () => {
    const analytics = await getAdminAnalytics(7);
    const row = analytics.lessons.find((lesson) => lesson.lessonId === ids.lesson);

    expect(row).toBeDefined();
    expect(row).toMatchObject({
      title: `درس تحلیل ${suffix}`,
      courseSlug: `analytics-course-${suffix}`,
      lessonSlug: `analytics-lesson-${suffix}`,
      attemptingUsers: 5,
      completingUsers: 3,
      ratePercent: 60,
    });
  });

  it("flags only questions with enough evidence and a >50% error rate", async () => {
    const analytics = await getAdminAnalytics(7);
    const hard = analytics.hardQuestions.find(
      (question) => question.questionId === ids.hardQuestion,
    );
    const easy = analytics.hardQuestions.find(
      (question) => question.questionId === ids.easyQuestion,
    );

    expect(hard).toBeDefined();
    expect(hard).toMatchObject({
      prompt: `سؤال سخت ${suffix}`,
      total: 5,
      correct: 0,
      incorrect: 5,
      errorRate: 1,
      title: `درس تحلیل ${suffix}`,
      lessonId: ids.lesson,
    });
    expect(easy).toBeUndefined();
  });

  it("aggregates totals and daily active learners over the range", async () => {
    const analytics = await getAdminAnalytics(7);

    expect(analytics.totals.attempts).toBeGreaterThanOrEqual(5);
    expect(analytics.totals.completedAttempts).toBeGreaterThanOrEqual(3);
    expect(analytics.totals.averageScorePercent).not.toBeNull();
    expect(analytics.lowData).toBe(false);

    const today = analytics.activity.days.at(-1);
    expect(analytics.activity.days).toHaveLength(7);
    expect(today?.users).toBeGreaterThanOrEqual(5);
    expect(analytics.activity.totalActiveUsers).toBeGreaterThanOrEqual(5);
  });

  it("scopes attempts to the selected range", async () => {
    const week = await getAdminAnalytics(7);
    const quarter = await getAdminAnalytics(90);

    const weekRow = week.lessons.find((lesson) => lesson.lessonId === ids.lesson);
    const quarterRow = quarter.lessons.find((lesson) => lesson.lessonId === ids.lesson);

    expect(weekRow?.attemptingUsers).toBe(5);
    // The 40-day-old attempt becomes visible only in the 90-day range.
    expect(quarterRow?.attemptingUsers).toBe(6);
    // Completion rate stays 3/6 because that old attempt never completed.
    expect(quarterRow?.completingUsers).toBe(3);
    expect(quarterRow?.ratePercent).toBe(50);
  });

  it("never writes while reading analytics", async () => {
    const before = await prisma.lessonAttempt.count({
      where: { lessonId: ids.lesson },
    });
    const xpBefore = await prisma.user.findUniqueOrThrow({
      where: { id: ids.users[0]! },
      select: { xp: true },
    });

    await getAdminAnalytics(30);

    const after = await prisma.lessonAttempt.count({
      where: { lessonId: ids.lesson },
    });
    const xpAfter = await prisma.user.findUniqueOrThrow({
      where: { id: ids.users[0]! },
      select: { xp: true },
    });

    expect(after).toBe(before);
    expect(xpAfter.xp).toBe(xpBefore.xp);
  });
});
