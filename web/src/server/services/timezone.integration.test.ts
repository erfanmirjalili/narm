import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { localDayStart, zonedDayStart } from "@/domain/local-day";
import { getDailyStatus } from "@/server/db/daily";
import { getQuestBoard } from "@/server/db/quests";
import { submitAttempt } from "./attempts";

/**
 * S4-C: the same instant can be a different calendar day for different users.
 * These fixtures pin an instant that is Thursday evening in Los Angeles while
 * it is already Friday morning in Tehran, and prove that daily state, the daily
 * XP window, quests and streaks all follow the learner's own IANA zone.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/** 2026-12-10 04:00 UTC = 2026-12-09 20:00 PST = 2026-12-10 07:30 Tehran. */
const NOW = new Date("2026-12-10T04:00:00.000Z");
const LA_DAY = "2026-12-09";
const TEHRAN_DAY = "2026-12-10";

const ids = {
  user: "",
  attemptUser: "",
  course: "",
  lesson: "",
  question: "",
  correctOption: "",
};

describe.skipIf(!hasDatabase)("per-user timezone day boundaries (integration)", () => {
  beforeAll(async () => {
    if (!hasDatabase) return;

    const [user, attemptUser] = await Promise.all([
      prisma.user.create({
        data: {
          email: `tz-daily-${suffix}@narm.test`,
          name: "LA Learner",
          timeZone: "America/Los_Angeles",
          currentStreak: 1,
          // Two days before the Tehran day, but the day before the LA day.
          lastActiveDay: new Date("2026-12-08T00:00:00.000Z"),
        },
        select: { id: true },
      }),
      prisma.user.create({
        data: {
          email: `tz-streak-${suffix}@narm.test`,
          name: "LA Streak",
          timeZone: "America/Los_Angeles",
        },
        select: { id: true },
      }),
    ]);
    ids.user = user.id;
    ids.attemptUser = attemptUser.id;

    const course = await prisma.course.create({
      data: {
        slug: `tz-course-${suffix}`,
        title: `دورهٔ منطقهٔ زمانی ${suffix}`,
        status: "PUBLISHED",
      },
      select: { id: true },
    });
    ids.course = course.id;

    const question = await prisma.question.create({
      data: {
        type: "SINGLE_CHOICE",
        prompt: `سؤال منطقهٔ زمانی ${suffix}`,
        order: 1,
        lesson: {
          create: {
            courseId: course.id,
            slug: `tz-lesson-${suffix}`,
            title: `درس منطقهٔ زمانی ${suffix}`,
            content: "محتوای تست منطقهٔ زمانی",
            order: 1,
          },
        },
        options: {
          create: [
            { text: "درست", isCorrect: true, order: 1 },
            { text: "غلط", isCorrect: false, order: 2 },
          ],
        },
      },
      select: {
        id: true,
        lessonId: true,
        options: { select: { id: true, isCorrect: true } },
      },
    });
    ids.lesson = question.lessonId;
    ids.question = question.id;
    ids.correctOption = question.options.find((option) => option.isCorrect)!.id;

    // Rows for both candidate calendar days, so a wrong zone cannot pass by
    // accident: only the Los Angeles day carries the expected numbers.
    await prisma.streakDay.createMany({
      data: [
        {
          userId: ids.user,
          day: localDayStart(NOW, "America/Los_Angeles"),
          lessonsCompleted: 2,
          correctAnswers: 4,
          totalAnswers: 5,
          goalAwarded: true,
        },
        {
          userId: ids.user,
          day: localDayStart(NOW, "Asia/Tehran"),
          lessonsCompleted: 9,
          correctAnswers: 18,
          totalAnswers: 20,
          goalAwarded: false,
        },
      ],
    });

    await prisma.xpEvent.createMany({
      data: [
        // 19:00 on Dec 9 in Los Angeles.
        {
          userId: ids.user,
          amount: 30,
          reason: "test_tz_inside",
          sourceId: `tz-inside-${suffix}`,
          createdAt: new Date("2026-12-10T03:00:00.000Z"),
        },
        // 01:00 on Dec 10 in Los Angeles, but still Dec 10 in Tehran.
        {
          userId: ids.user,
          amount: 70,
          reason: "test_tz_outside",
          sourceId: `tz-outside-${suffix}`,
          createdAt: new Date("2026-12-10T09:00:00.000Z"),
        },
      ],
    });
  });

  afterAll(async () => {
    if (!hasDatabase) return;

    await prisma.course.deleteMany({ where: { id: ids.course } });
    await prisma.user.deleteMany({ where: { email: { contains: suffix } } });
  });

  it("reads today's streak row and XP from the user's local day", async () => {
    const la = await getDailyStatus(ids.user, NOW, "America/Los_Angeles");

    expect(la).toMatchObject({
      activeToday: true,
      lessonsToday: 2,
      answersToday: 5,
      goalAwarded: true,
      xpToday: 30,
      streak: 1,
    });
  });

  it("keeps the Tehran default when no zone is supplied", async () => {
    const tehran = await getDailyStatus(ids.user, NOW);

    expect(tehran).toMatchObject({
      lessonsToday: 9,
      answersToday: 20,
      goalAwarded: false,
      // Both XP rows fall inside the Tehran calendar day.
      xpToday: 100,
      // The gap from Dec 8 to Dec 10 is two Tehran days, so it reads as broken.
      streak: 0,
    });
  });

  it("plans quests for the local day and expires them at local midnight", async () => {
    const board = await getQuestBoard(ids.user, NOW, "America/Los_Angeles");

    expect(board.day.toISOString()).toBe(`${LA_DAY}T00:00:00.000Z`);
    expect(board.quests).toHaveLength(3);

    const rows = await prisma.quest.findMany({
      where: { userId: ids.user },
      select: { day: true, expiresAt: true },
    });
    expect(rows).toHaveLength(3);
    for (const row of rows) {
      expect(row.day.toISOString()).toBe(`${LA_DAY}T00:00:00.000Z`);
      expect(row.expiresAt.toISOString()).toBe(
        zonedDayStart(
          new Date(`${TEHRAN_DAY}T00:00:00.000Z`),
          "America/Los_Angeles",
        ).toISOString(),
      );
    }
    expect(rows[0]!.expiresAt.toISOString()).toBe("2026-12-10T08:00:00.000Z");
  });

  it("counts streak days on the local midnight boundary", async () => {
    const first = await submitAttempt({
      userId: ids.attemptUser,
      lessonId: ids.lesson,
      payload: {
        idempotencyKey: `tz-first-${suffix}`,
        answers: [
          { questionId: ids.question, optionId: ids.correctOption, textAnswer: null },
        ],
      },
      now: new Date("2026-12-10T04:00:00.000Z"), // Dec 9, 20:00 PST
    });
    expect(first.xp.daily.streak).toBe(1);

    const second = await submitAttempt({
      userId: ids.attemptUser,
      lessonId: ids.lesson,
      payload: {
        idempotencyKey: `tz-second-${suffix}`,
        answers: [
          { questionId: ids.question, optionId: ids.correctOption, textAnswer: null },
        ],
      },
      now: new Date("2026-12-10T09:00:00.000Z"), // Dec 10, 01:00 PST
    });
    expect(second.xp.daily).toMatchObject({ streak: 2, streakBonus: 0 });

    const days = await prisma.streakDay.findMany({
      where: { userId: ids.attemptUser },
      orderBy: { day: "asc" },
      select: { day: true },
    });
    expect(days.map((row) => row.day.toISOString())).toEqual([
      "2026-12-09T00:00:00.000Z",
      "2026-12-10T00:00:00.000Z",
    ]);
  });
});
