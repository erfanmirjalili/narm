import "server-only";
import { prisma } from "@/lib/prisma";
import {
  companionDailyGrowth,
  recentCompanionMemories,
  type CompanionGrowthDayInput,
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

function dayKeyOfDateColumn(day: Date): string {
  const year = day.getUTCFullYear();
  const month = String(day.getUTCMonth() + 1).padStart(2, "0");
  const date = String(day.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${date}`;
}

type CompanionGrowthRows = {
  streakDays: readonly {
    day: Date;
    lessonsCompleted: number;
    totalAnswers: number;
  }[];
  completedQuests: readonly { day: Date }[];
  closedCases: readonly { closedAt: Date | null }[];
};

type CompanionGrowthSummary = {
  byDay: Map<string, CompanionGrowthDayInput>;
  growthScore: number;
  activeDays: number;
  todayKey: string;
};

/**
 * Shared pure aggregation for the full progress loader and the lightweight
 * sidebar growth-only loader, so stage changes always agree.
 */
function summarizeCompanionGrowth(
  rows: CompanionGrowthRows,
  zone: string,
  now: Date,
): CompanionGrowthSummary {
  const byDay = new Map<string, CompanionGrowthDayInput>();

  const ensureDay = (key: string): CompanionGrowthDayInput => {
    let entry = byDay.get(key);
    if (!entry) {
      entry = { lessons: 0, quests: 0, closedCases: 0, learningDay: false };
      byDay.set(key, entry);
    }
    return entry;
  };

  for (const row of rows.streakDays) {
    const entry = ensureDay(dayKeyOfDateColumn(row.day));
    entry.lessons += Math.max(0, row.lessonsCompleted);
    if (row.lessonsCompleted > 0 || row.totalAnswers > 0) {
      entry.learningDay = true;
    }
  }

  for (const quest of rows.completedQuests) {
    const entry = ensureDay(dayKeyOfDateColumn(quest.day));
    entry.quests += 1;
    entry.learningDay = true;
  }

  for (const closed of rows.closedCases) {
    if (!closed.closedAt) continue;
    const entry = ensureDay(localDayKey(closed.closedAt, zone));
    entry.closedCases += 1;
    entry.learningDay = true;
  }

  const todayKey = localDayKey(now, zone);
  let growthScore = 0;
  let activeDays = 0;
  for (const entry of byDay.values()) {
    growthScore += companionDailyGrowth(entry);
    if (entry.learningDay) activeDays += 1;
  }

  return { byDay, growthScore, activeDays, todayKey };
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
  const [
    streakDays,
    completedQuests,
    closedCases,
    reviewCount,
    completedLessonCount,
    distinctLessonGroups,
    user,
  ] = await Promise.all([
    prisma.streakDay.findMany({
      where: { userId },
      select: { day: true, lessonsCompleted: true, totalAnswers: true },
    }),
    prisma.quest.findMany({
      where: { userId, status: "COMPLETED" },
      select: { day: true },
    }),
    prisma.caseFile.findMany({
      where: { userId, status: "CLOSED", closedAt: { not: null } },
      select: { closedAt: true },
    }),
    prisma.reviewSession.count({ where: { userId } }),
    prisma.lessonAttempt.count({
      where: { userId, completedAt: { not: null } },
    }),
    prisma.lessonAttempt.groupBy({
      by: ["lessonId"],
      where: { userId, completedAt: { not: null } },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { currentStreak: true, timeZone: true, lastActiveDay: true },
    }),
  ]);

  const zone = timeZone ?? user?.timeZone ?? APP_TIME_ZONE;
  const { byDay, growthScore, activeDays, todayKey } =
    summarizeCompanionGrowth(
      { streakDays, completedQuests, closedCases },
      zone,
      now,
    );

  const today = byDay.get(todayKey);
  const todayGrowth = today ? companionDailyGrowth(today) : 0;
  const todayLessons = today?.lessons ?? 0;

  return {
    growthScore,
    todayGrowth,
    todayKey,
    todayLessons,
    stats: {
      activeDays,
      lessons: completedLessonCount,
      quests: completedQuests.length,
      closedCases: closedCases.length,
      reviews: reviewCount,
      distinctLessons: distinctLessonGroups.length,
    },
    streak: user?.currentStreak ?? 0,
    lastActiveDay: user?.lastActiveDay ?? null,
  };
}

/**
 * Growth-score-only lookup for compact chrome such as the sidebar. It reads
 * just the fact tables that affect growth (no review/lesson/personality
 * counts, no user re-read) and uses the timezone already loaded with the user.
 */
export async function loadCompanionGrowthScore(
  userId: string,
  timeZone: string,
  now: Date = new Date(),
): Promise<number> {
  const [streakDays, completedQuests, closedCases] = await Promise.all([
    prisma.streakDay.findMany({
      where: { userId },
      select: { day: true, lessonsCompleted: true, totalAnswers: true },
    }),
    prisma.quest.findMany({
      where: { userId, status: "COMPLETED" },
      select: { day: true },
    }),
    prisma.caseFile.findMany({
      where: { userId, status: "CLOSED", closedAt: { not: null } },
      select: { closedAt: true },
    }),
  ]);

  return summarizeCompanionGrowth(
    { streakDays, completedQuests, closedCases },
    timeZone,
    now,
  ).growthScore;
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
