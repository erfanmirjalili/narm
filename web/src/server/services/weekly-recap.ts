import "server-only";
import { prisma } from "@/lib/prisma";
import { addDays, localDayStart } from "@/domain/local-day";
import {
  buildWeekActivityRange,
  type StreakDayRow,
  type WeekActivity,
} from "@/domain/gamification/adaptive";
import { displayStreak } from "@/domain/gamification/daily";
import { weekRangeFor } from "@/domain/social/week";
import { getWeakLessons } from "@/server/db/adaptive";
import { getPetBond, type PetBond } from "@/server/services/pet";

export type WeeklyRecapData = {
  name: string | null;
  weekStart: Date;
  weekEnd: Date;
  week: WeekActivity;
  accuracy: number;
  xpEarned: number;
  streak: number;
  graceCards: number;
  level: number;
  focusLesson: string | null;
  pet: PetBond | null;
};

/**
 * Read-only recap for the authenticated learner's current Saturday-to-Friday
 * week. Uses only persisted rows; it never writes XP, streaks or public links.
 */
export async function getWeeklyRecap(
  userId: string,
  now: Date = new Date(),
): Promise<WeeklyRecapData | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      level: true,
      currentStreak: true,
      lastActiveDay: true,
      streakGraceCards: true,
      timeZone: true,
    },
  });
  if (!user) return null;

  const today = localDayStart(now, user.timeZone);
  const range = weekRangeFor(now, user.timeZone);
  const weekStart = new Date(`${range.startDay}T00:00:00.000Z`);
  const weekEnd = addDays(weekStart, 7);

  const [streakRows, xp, weakTopics, pet] = await Promise.all([
    prisma.streakDay.findMany({
      where: { userId, day: { gte: weekStart, lt: weekEnd } },
      select: {
        day: true,
        lessonsCompleted: true,
        totalAnswers: true,
        correctAnswers: true,
      },
    }),
    prisma.xpEvent.aggregate({
      where: {
        userId,
        createdAt: { gte: range.start, lt: range.end },
      },
      _sum: { amount: true },
    }),
    getWeakLessons(userId, now),
    getPetBond(userId),
  ]);

  const rows: StreakDayRow[] = streakRows.map((row) => ({
    day: row.day,
    lessons: row.lessonsCompleted,
    answers: row.totalAnswers,
    correct: row.correctAnswers,
  }));
  const week = buildWeekActivityRange(rows, weekStart);
  const accuracy =
    week.totals.answers > 0
      ? Math.round((week.totals.correct / week.totals.answers) * 100)
      : 0;
  const streak = displayStreak({
    lastActiveDay: user.lastActiveDay,
    today,
    currentStreak: user.currentStreak,
    graceCards: user.streakGraceCards,
  });

  return {
    name: user.name,
    weekStart,
    weekEnd,
    week,
    accuracy,
    xpEarned: xp._sum.amount ?? 0,
    streak,
    graceCards: user.streakGraceCards,
    level: user.level,
    focusLesson: weakTopics[0]?.title ?? null,
    pet,
  };
}
