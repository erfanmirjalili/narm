import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getBadgeLibrary, getBadgeSummary } from "@/server/db/badges";
import { awardEligibleBadges, collectBadgeStats } from "./badges";
import { submitAttempt } from "./attempts";

/**
 * Integration tests for the badge pipeline: evaluation, awarding inside the
 * attempt transaction, read models and the XP-ledger invariant.
 *
 * They run against the real PostgreSQL database and create their own isolated
 * user, course and badge rows (all tagged with a unique suffix), so they never
 * touch seeded demo data. Skipped when DATABASE_URL is absent.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function badgeCode(name: string): string {
  return `bt_${name}_${suffix}`;
}

const ids = {
  userId: "",
  courseId: "",
  lessonId: "",
  questionId: "",
  correctOptionId: "",
};

const codes = {
  firstLesson: "",
  streak: "",
  answers: "",
  level: "",
  broken: "",
};

describe.skipIf(!hasDatabase)("badges (integration)", () => {
  beforeAll(async () => {
    const user = await prisma.user.create({
      data: { email: `badge-test-${suffix}@narm.test`, name: "Badge Learner" },
      select: { id: true },
    });
    ids.userId = user.id;

    codes.firstLesson = badgeCode("first_lesson");
    codes.streak = badgeCode("streak");
    codes.answers = badgeCode("answers");
    codes.level = badgeCode("level");
    codes.broken = badgeCode("broken");

    // Thresholds are chosen so one submit awards exactly the first badge:
    // streak 2 > 1 (first day), answers 2 > 1 (one answer), level 5 > 1.
    // `broken` carries an unknown criterion type and must never be awarded.
    await prisma.badge.createMany({
      data: [
        {
          code: codes.firstLesson,
          title: "BT first lesson",
          description: "Completed one lesson.",
          criteria: { type: "lessons_completed" },
          threshold: 1,
          order: 1,
        },
        {
          code: codes.streak,
          title: "BT streak",
          description: "Two day streak.",
          criteria: { type: "current_streak" },
          threshold: 2,
          order: 2,
        },
        {
          code: codes.answers,
          title: "BT answers",
          description: "Two answers.",
          criteria: { type: "total_answers" },
          threshold: 2,
          order: 3,
        },
        {
          code: codes.level,
          title: "BT level",
          description: "Reach level five.",
          criteria: { type: "level" },
          threshold: 5,
          order: 4,
        },
        {
          code: codes.broken,
          title: "BT broken",
          description: "Malformed criterion.",
          criteria: { type: "teleport" },
          threshold: 1,
          order: 5,
        },
      ],
    });

    const course = await prisma.course.create({
      data: {
        slug: `badge-test-${suffix}`,
        title: "Badge test course",
        status: "PUBLISHED",
      },
      select: { id: true },
    });
    ids.courseId = course.id;

    const question = await prisma.question.create({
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

    ids.lessonId = question.lessonId;
    ids.questionId = question.id;
    ids.correctOptionId = question.options.find((option) => option.isCorrect)!.id;
  });

  afterAll(async () => {
    if (!hasDatabase) return;

    // Deleting the user cascades attempts, answers, XP and earned badges;
    // deleting the badges and course removes the rest of the fixture.
    await prisma.user.deleteMany({
      where: { email: `badge-test-${suffix}@narm.test` },
    });
    await prisma.badge.deleteMany({ where: { code: { contains: suffix } } });
    await prisma.course.deleteMany({ where: { id: ids.courseId } });
    await prisma.$disconnect();
  });

  it("awards exactly the badges the completed attempt qualifies for", async () => {
    const result = await submitAttempt({
      userId: ids.userId,
      lessonId: ids.lessonId,
      payload: {
        idempotencyKey: `badge-first-${suffix}`,
        answers: [{ questionId: ids.questionId, optionId: ids.correctOptionId }],
      },
    });

    expect(result.duplicate).toBe(false);

    const awarded = result.badges.map((badge) => badge.code);
    expect(awarded).toContain(codes.firstLesson);
    expect(awarded).not.toContain(codes.streak);
    expect(awarded).not.toContain(codes.answers);
    expect(awarded).not.toContain(codes.level);
    expect(awarded).not.toContain(codes.broken);

    const earnedCodes = await prisma.userBadge.findMany({
      where: { userId: ids.userId, badge: { code: { startsWith: "bt_" } } },
      select: { badge: { select: { code: true } } },
    });
    expect(earnedCodes.map((row) => row.badge.code)).toEqual([codes.firstLesson]);
  });

  it("never awards a badge twice when the submit is replayed", async () => {
    const replay = await submitAttempt({
      userId: ids.userId,
      lessonId: ids.lessonId,
      payload: {
        idempotencyKey: `badge-first-${suffix}`,
        answers: [{ questionId: ids.questionId, optionId: ids.correctOptionId }],
      },
    });

    expect(replay.duplicate).toBe(true);
    expect(replay.badges).toEqual([]);

    const count = await prisma.userBadge.count({
      where: { userId: ids.userId, badge: { code: { startsWith: "bt_" } } },
    });
    expect(count).toBe(1);
  });

  it("keeps the XP ledger equal to User.xp while badges are active", async () => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: ids.userId },
      select: { xp: true },
    });
    const sum = await prisma.xpEvent.aggregate({
      where: { userId: ids.userId },
      _sum: { amount: true },
    });

    // Badges are a record, not a reward: awarding one must not create XP.
    expect(sum._sum.amount).toBe(user.xp);
    expect(user.xp).toBeGreaterThan(0);
  });

  it("awards eligible badges idempotently from a direct call", async () => {
    const context = { currentStreak: 2, level: 1 };

    const first = await awardEligibleBadges(prisma, ids.userId, context);
    const firstCodes = first.map((badge) => badge.code);
    expect(firstCodes).toContain(codes.streak);
    expect(firstCodes).not.toContain(codes.level);
    expect(firstCodes).not.toContain(codes.broken);

    const second = await awardEligibleBadges(prisma, ids.userId, context);
    expect(second.filter((badge) => badge.code.startsWith("bt_"))).toEqual([]);

    const count = await prisma.userBadge.count({
      where: { userId: ids.userId, badge: { code: { startsWith: "bt_" } } },
    });
    expect(count).toBe(2);
  });

  it("collects badge stats that reflect the submitted attempt", async () => {
    const snapshot = await collectBadgeStats(prisma, ids.userId, {
      currentStreak: 2,
      level: 1,
    });

    expect(snapshot).toMatchObject({
      lessonsCompleted: 1,
      perfectQuizzes: 1,
      totalAnswers: 1,
    });
  });

  it("serves the library and summary read models", async () => {
    const library = await getBadgeLibrary(ids.userId);

    const earned = library.find((badge) => badge.code === codes.firstLesson);
    expect(earned?.earnedAt).toBeInstanceOf(Date);

    const locked = library.find((badge) => badge.code === codes.level);
    expect(locked?.earnedAt).toBeNull();

    const summary = await getBadgeSummary(ids.userId);
    const earnedCount = await prisma.userBadge.count({
      where: { userId: ids.userId },
    });
    const totalCount = await prisma.badge.count({ where: { active: true } });

    expect(summary.earnedCount).toBe(earnedCount);
    expect(summary.totalCount).toBe(totalCount);
    expect(summary.lockedCount).toBe(totalCount - earnedCount);
  });
});
