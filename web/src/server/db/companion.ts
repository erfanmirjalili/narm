import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  COMPANION_GROWTH,
  recentCompanionMemories,
  type CompanionMemory,
  type CompanionMemoryKind,
  type CompanionStats,
} from "@/domain/companion";
import { APP_TIME_ZONE, localDayKey } from "@/domain/local-day";
import { formatFaDate } from "@/domain/format";

export type CompanionProgress = {
  growthScore: number;
  todayGrowth: number;
  todayKey: string;
  /** Completed lessons recorded in today's `StreakDay` row. */
  todayLessons: number;
  stats: CompanionStats;
  streak: number;
  lastActiveDay: Date | null;
};

type CompanionGrowthSummary = {
  growthScore: number;
  activeDays: number;
  todayLessons: number;
  todayGrowth: number;
  quests: number;
  closedCases: number;
};

/**
 * Aggregates the companion's persisted learning facts per local day inside
 * PostgreSQL and returns only the capped totals. This avoids loading every
 * historical `StreakDay`, `Quest` and `CaseFile` row into Node on each render
 * while keeping the daily caps and the learner-timezone case-day bucketing
 * identical to the pure domain rules.
 */
async function loadCompanionGrowthSummary(
  userId: string,
  timeZone: string,
  now: Date,
): Promise<CompanionGrowthSummary> {
  const todayKey = localDayKey(now, timeZone);
  const G = COMPANION_GROWTH;
  const rows = await prisma.$queryRaw<CompanionGrowthSummary[]>(Prisma.sql`
    WITH activity_days AS (
      SELECT
        "day"::date AS day,
        GREATEST(0, "lessonsCompleted")::int AS lessons,
        0::int AS quests,
        0::int AS closed_cases
      FROM "StreakDay"
      WHERE "userId" = ${userId}
        AND ("lessonsCompleted" > 0 OR "totalAnswers" > 0)

      UNION ALL

      SELECT
        "day"::date AS day,
        0::int AS lessons,
        1::int AS quests,
        0::int AS closed_cases
      FROM "Quest"
      WHERE "userId" = ${userId}
        AND "status" = 'COMPLETED'

      UNION ALL

      SELECT
        (("closedAt" AT TIME ZONE 'UTC') AT TIME ZONE ${timeZone})::date AS day,
        0::int AS lessons,
        0::int AS quests,
        1::int AS closed_cases
      FROM "CaseFile"
      WHERE "userId" = ${userId}
        AND "status" = 'CLOSED'
        AND "closedAt" IS NOT NULL
    ),
    per_day AS (
      SELECT
        day,
        COALESCE(SUM(lessons), 0)::int AS lessons,
        COALESCE(SUM(quests), 0)::int AS quests,
        COALESCE(SUM(closed_cases), 0)::int AS closed_cases
      FROM activity_days
      GROUP BY day
    ),
    scored AS (
      SELECT
        day,
        lessons,
        quests,
        closed_cases,
        LEAST(
          ${G.dailyCap}::int,
          LEAST(${G.lessonDailyCap}::int, lessons) * ${G.lesson}::int
            + LEAST(${G.questDailyCap}::int, quests) * ${G.quest}::int
            + LEAST(${G.closedCaseDailyCap}::int, closed_cases) * ${G.closedCase}::int
            + ${G.learningDay}::int
        )::int AS growth
      FROM per_day
    )
    SELECT
      COALESCE(SUM(growth), 0)::int AS "growthScore",
      COUNT(*)::int AS "activeDays",
      COALESCE(MAX(lessons) FILTER (WHERE day = ${todayKey}::date), 0)::int AS "todayLessons",
      COALESCE(MAX(growth) FILTER (WHERE day = ${todayKey}::date), 0)::int AS "todayGrowth",
      COALESCE(SUM(quests), 0)::int AS quests,
      COALESCE(SUM(closed_cases), 0)::int AS "closedCases"
    FROM scored
  `);

  return (
    rows[0] ?? {
      growthScore: 0,
      activeDays: 0,
      todayLessons: 0,
      todayGrowth: 0,
      quests: 0,
      closedCases: 0,
    }
  );
}

/**
 * Loads the persisted learning facts that drive companion growth, personality
 * and the scrapbook stats. Everything is derived read-only; `Pet.careBonus`
 * and interaction timestamps are intentionally ignored.
 *
 * Each local day's events are clamped in the domain layer and the whole day is
 * capped, so replayed attempts or clicking can never farm growth.
 */
export async function loadCompanionProgress(
  userId: string,
  now: Date,
  timeZone?: string,
): Promise<CompanionProgress> {
  const userPromise = prisma.user.findUnique({
    where: { id: userId },
    select: { currentStreak: true, timeZone: true, lastActiveDay: true },
  });

  let zone = timeZone;
  if (!zone) {
    const user = await userPromise;
    zone = user?.timeZone ?? APP_TIME_ZONE;
  }

  const [
    growth,
    reviewCount,
    completedLessonCount,
    distinctLessonGroups,
    user,
  ] = await Promise.all([
    loadCompanionGrowthSummary(userId, zone, now),
    prisma.reviewSession.count({ where: { userId } }),
    prisma.lessonAttempt.count({
      where: { userId, completedAt: { not: null } },
    }),
    prisma.lessonAttempt.groupBy({
      by: ["lessonId"],
      where: { userId, completedAt: { not: null } },
    }),
    userPromise,
  ]);

  return {
    growthScore: growth.growthScore,
    todayGrowth: growth.todayGrowth,
    todayKey: localDayKey(now, zone),
    todayLessons: growth.todayLessons,
    stats: {
      activeDays: growth.activeDays,
      lessons: completedLessonCount,
      quests: growth.quests,
      closedCases: growth.closedCases,
      reviews: reviewCount,
      distinctLessons: distinctLessonGroups.length,
    },
    streak: user?.currentStreak ?? 0,
    lastActiveDay: user?.lastActiveDay ?? null,
  };
}

/**
 * Growth-score-only lookup for compact chrome such as the sidebar. It runs the
 * same single aggregate query as the full loader but skips the extra stats and
 * user re-read, and uses the timezone already loaded with the user.
 */
export async function loadCompanionGrowthScore(
  userId: string,
  timeZone: string,
  now: Date = new Date(),
): Promise<number> {
  const growth = await loadCompanionGrowthSummary(userId, timeZone, now);
  return growth.growthScore;
}

/** Reads the newest shared memories in the learner's own timezone. */
export async function loadCompanionMemories(
  userId: string,
  timeZone: string,
): Promise<CompanionMemory[]> {
  const rows = await prisma.petMemory.findMany({
    where: { userId },
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    take: 40,
    select: {
      id: true,
      kind: true,
      title: true,
      detail: true,
      occurredAt: true,
    },
  });

  const mapped: CompanionMemory[] = rows.map((row) => ({
    id: row.id,
    kind: row.kind as CompanionMemoryKind,
    title: row.title,
    detail: row.detail,
    occurredAt: row.occurredAt.toISOString(),
    dateLabel: formatFaDate(row.occurredAt, { dateStyle: "medium" }, timeZone),
  }));

  return recentCompanionMemories(mapped);
}
