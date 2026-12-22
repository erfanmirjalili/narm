import "server-only";
import type { Prisma, PrismaClient } from "@prisma/client";
import {
  evaluateBadgeCriteria,
  parseBadgeCriteria,
  type BadgeStats,
} from "@/domain/gamification/badges";

type Db = PrismaClient | Prisma.TransactionClient;

export type BadgeAward = {
  code: string;
  title: string;
  description: string;
};

export type BadgeAwardContext = {
  /** Streak after the activity that triggered the check. */
  currentStreak: number;
  /** Level after the XP update that triggered the check. */
  level: number;
  now?: Date;
};

/**
 * Reads the counters a badge can depend on directly from the database. This is
 * called inside the attempt transaction so the evaluation sees the attempt that
 * was just written, not a stale pre-submit snapshot.
 */
export async function collectBadgeStats(
  db: Db,
  userId: string,
  input: { currentStreak: number; level: number },
): Promise<BadgeStats> {
  const [completedLessons, attempts, totalAnswers, friends] = await Promise.all([
    db.lessonAttempt.findMany({
      where: { userId, completedAt: { not: null } },
      distinct: ["lessonId"],
      select: { lessonId: true },
    }),
    db.lessonAttempt.findMany({
      where: { userId, completedAt: { not: null } },
      select: { score: true, maxScore: true },
    }),
    db.attemptAnswer.count({ where: { attempt: { userId } } }),
    // Accepted friendships in either direction are read from the database so
    // every evaluation path (attempts and friendship acceptance) agrees.
    db.friendship.count({
      where: {
        status: "ACCEPTED",
        OR: [{ requesterId: userId }, { addresseeId: userId }],
      },
    }),
  ]);

  const perfectQuizzes = attempts.filter(
    (attempt) => attempt.maxScore > 0 && attempt.score === attempt.maxScore,
  ).length;

  return {
    lessonsCompleted: completedLessons.length,
    perfectQuizzes,
    currentStreak: Math.max(0, input.currentStreak),
    level: Math.max(1, input.level),
    friends: Math.max(0, friends),
    totalAnswers,
  };
}

/**
 * Awards every active badge the learner now qualifies for and has not earned
 * yet. `createMany({ skipDuplicates: true })` makes this safe under concurrent
 * attempts; only the first insert wins the unique `(userId, badgeId)` pair.
 * Badges never write an `XpEvent`, so `SUM(XpEvent)` stays equal to `User.xp`.
 */
export async function awardEligibleBadges(
  db: Db,
  userId: string,
  context: BadgeAwardContext,
): Promise<BadgeAward[]> {
  const definitions = await db.badge.findMany({
    where: { active: true },
    orderBy: { order: "asc" },
    select: {
      id: true,
      code: true,
      title: true,
      description: true,
      criteria: true,
      threshold: true,
    },
  });

  if (definitions.length === 0) return [];

  const stats = await collectBadgeStats(db, userId, context);

  const earned = await db.userBadge.findMany({
    where: { userId },
    select: { badge: { select: { code: true } } },
  });
  const earnedCodes = new Set(earned.map((row) => row.badge.code));

  const eligible = definitions.filter((definition) => {
    if (earnedCodes.has(definition.code)) return false;
    const criteria = parseBadgeCriteria(definition.criteria);
    if (!criteria) return false;
    return evaluateBadgeCriteria(criteria, definition.threshold, stats);
  });

  if (eligible.length === 0) return [];

  await db.userBadge.createMany({
    data: eligible.map((definition) => ({
      userId,
      badgeId: definition.id,
      ...(context.now ? { earnedAt: context.now } : {}),
    })),
    skipDuplicates: true,
  });

  return eligible.map((definition) => ({
    code: definition.code,
    title: definition.title,
    description: definition.description,
  }));
}
