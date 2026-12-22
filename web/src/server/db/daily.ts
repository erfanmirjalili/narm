import "server-only";
import { prisma } from "@/lib/prisma";
import { DAILY_REWARDS, displayStreak, isDailyGoalReached } from "@/domain/gamification/daily";
import { RULES } from "@/domain/gamification/rules";
import {
  addDays,
  APP_TIME_ZONE,
  daysBetween,
  localDayStart,
  zonedDayStart,
} from "@/domain/local-day";

export type DailyStatus = {
  /** Streak that is still alive today (0 when it was broken). */
  streak: number;
  longestStreak: number;
  activeToday: boolean;
  lessonsToday: number;
  answersToday: number;
  goalReached: boolean;
  goalAwarded: boolean;
  xpToday: number;
  dailyCap: number;
  goalAnswers: number;
  graceCards: number;
  graceMax: number;
  /** True when the alive streak is currently covered by a grace card. */
  gracePending: boolean;
};

/**
 * Today's habit state for the dashboard. Everything is derived from persisted
 * rows (`StreakDay` + `XpEvent`), so a refresh can never show a different
 * streak than the one that was actually paid.
 */
export async function getDailyStatus(
  userId: string,
  now = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<DailyStatus> {
  const today = localDayStart(now, timeZone);
  // `today` is a `@db.Date` marker; XP rows carry real instants, so the range
  // must be the user's local midnight, not UTC midnight.
  const dayStart = zonedDayStart(today, timeZone);
  const dayEnd = zonedDayStart(addDays(today, 1), timeZone);

  const [user, day, xp] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        currentStreak: true,
        longestStreak: true,
        lastActiveDay: true,
        streakGraceCards: true,
      },
    }),
    prisma.streakDay.findUnique({
      where: { userId_day: { userId, day: today } },
      select: { lessonsCompleted: true, totalAnswers: true, goalAwarded: true },
    }),
    prisma.xpEvent.aggregate({
      where: { userId, createdAt: { gte: dayStart, lt: dayEnd } },
      _sum: { amount: true },
    }),
  ]);

  const currentStreak = user?.currentStreak ?? 0;
  const lessonsToday = day?.lessonsCompleted ?? 0;
  const answersToday = day?.totalAnswers ?? 0;
  const graceCards = user?.streakGraceCards ?? 0;
  const streak = displayStreak({
    lastActiveDay: user?.lastActiveDay ?? null,
    today,
    currentStreak,
    graceCards,
  });
  const gap = user?.lastActiveDay ? daysBetween(user.lastActiveDay, today) : 0;

  return {
    streak,
    longestStreak: Math.max(user?.longestStreak ?? 0, currentStreak),
    activeToday: day !== null,
    lessonsToday,
    answersToday,
    goalReached: isDailyGoalReached({ lessonsToday, answersToday }),
    goalAwarded: day?.goalAwarded ?? false,
    xpToday: xp._sum.amount ?? 0,
    dailyCap: RULES.dailyXpCap,
    goalAnswers: DAILY_REWARDS.goalAnswers,
    graceCards,
    graceMax: DAILY_REWARDS.graceMax,
    gracePending: streak > 0 && gap > 1,
  };
}
