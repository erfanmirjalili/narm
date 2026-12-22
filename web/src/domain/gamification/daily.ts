/**
 * Daily habit rules: first activity of the day, streak milestones and the
 * daily goal. Pure and dependency-free (see docs/requirements.md §7.2).
 */

import { daysBetween } from "@/domain/local-day";
import { RULES } from "./rules";

export const DAILY_REWARDS = {
  /** XP for the first counted activity of a local day. */
  activityXp: 10,
  /** Extra XP every seventh consecutive day. */
  milestoneDays: 7,
  milestoneXp: 50,
  /** XP for finishing the daily goal (one lesson or five answers). */
  goalXp: 20,
  goalLessons: 1,
  goalAnswers: 5,
  /** Maximum streak-grace cards a learner can hold at once. */
  graceMax: 2,
} as const;

/**
 * Streak after counting activity on `today`.
 *
 * - same day (gap 0): unchanged, so retries never inflate it;
 * - next day (gap 1): +1;
 * - a gap of two or more days (or the very first day): restart at 1.
 */
export function nextStreak(input: {
  lastActiveDay: Date | null;
  today: Date;
  currentStreak: number;
}): number {
  return nextStreakWithGrace(input).streak;
}

/**
 * Streak after counting activity, optionally spending earned grace cards to
 * cover missed local days. One card covers exactly one missed day; if there
 * are not enough cards the streak restarts at 1. The caller persists the
 * returned `graceUsed` so consumption happens once per missed day.
 */
export function nextStreakWithGrace(input: {
  lastActiveDay: Date | null;
  today: Date;
  currentStreak: number;
  graceCards?: number;
}): { streak: number; graceUsed: number } {
  const current = Math.max(0, Math.trunc(input.currentStreak));
  const cards = Math.max(0, Math.trunc(input.graceCards ?? 0));
  if (!input.lastActiveDay) return { streak: 1, graceUsed: 0 };

  const gap = daysBetween(input.lastActiveDay, input.today);
  if (gap <= 0) return { streak: Math.max(1, current), graceUsed: 0 };
  if (gap === 1) return { streak: current + 1, graceUsed: 0 };

  const missedDays = gap - 1;
  if (cards >= missedDays) {
    return { streak: current + 1, graceUsed: missedDays };
  }
  return { streak: 1, graceUsed: 0 };
}

/** The daily goal is deliberately reachable even with wrong answers. */
export function isDailyGoalReached(input: {
  lessonsToday: number;
  answersToday: number;
}): boolean {
  return (
    input.lessonsToday >= DAILY_REWARDS.goalLessons ||
    input.answersToday >= DAILY_REWARDS.goalAnswers
  );
}

/**
 * Streak to show in the UI. A stored streak is still alive on the day after the
 * last activity, but a gap of two or more days displays as 0 before the learner
 * comes back and restarts it.
 */
export function displayStreak(input: {
  lastActiveDay: Date | null;
  today: Date;
  currentStreak: number;
  /** Available grace cards can keep a missed-day streak alive visually. */
  graceCards?: number;
}): number {
  if (!input.lastActiveDay) return 0;
  const gap = daysBetween(input.lastActiveDay, input.today);
  if (gap > 1) {
    const missedDays = gap - 1;
    const cards = Math.max(0, Math.trunc(input.graceCards ?? 0));
    if (missedDays > cards) return 0;
  }
  return Math.max(0, Math.trunc(input.currentStreak));
}

export type DailyRewardInput = {
  /** True when this is the first counted activity of the local day. */
  firstActivityToday: boolean;
  lastActiveDay: Date | null;
  today: Date;
  currentStreak: number;
  lessonsToday: number;
  answersToday: number;
  /** True when the goal bonus for this day was already paid. */
  goalAwarded: boolean;
  /** Everything already earned today, including this attempt's quiz XP. */
  dailyXpSoFar: number;
  /** Available earned streak-grace cards before this activity (default 0). */
  graceCards?: number;
};

export type DailyRewardResult = {
  /** XP actually paid after the shared daily cap. */
  awarded: number;
  /** XP the rewards would have paid without the cap. */
  raw: number;
  capped: boolean;
  /** Streak value after this activity. */
  streak: number;
  /** Grace cards spent by this activity to cover missed days. */
  graceUsed: number;
  /** New grace cards earned by reaching a 7-day milestone. */
  graceEarned: number;
  /** Grace cards available after this activity. */
  graceCards: number;
  activityXp: number;
  streakBonusXp: number;
  goalXp: number;
  goalReached: boolean;
  /** True when the goal bonus was paid by this call. */
  goalPaid: boolean;
  milestoneReached: boolean;
};

/**
 * Daily XP, allocated in a fixed order (activity → milestone → goal) against
 * the remaining daily cap so the sum always matches what is written to the
 * ledger.
 */
export function dailyRewardXp(input: DailyRewardInput): DailyRewardResult {
  const graceCardsBefore = Math.min(
    DAILY_REWARDS.graceMax,
    Math.max(0, Math.trunc(input.graceCards ?? 0)),
  );
  const { streak, graceUsed } = nextStreakWithGrace({
    lastActiveDay: input.lastActiveDay,
    today: input.today,
    currentStreak: input.currentStreak,
    graceCards: graceCardsBefore,
  });
  const graceAfterUse = graceCardsBefore - graceUsed;
  const graceEarned =
    input.firstActivityToday &&
    streak > 0 &&
    streak % DAILY_REWARDS.milestoneDays === 0 &&
    graceAfterUse < DAILY_REWARDS.graceMax
      ? 1
      : 0;
  const graceCards = graceAfterUse + graceEarned;

  const milestoneReached =
    input.firstActivityToday && streak > 0 && streak % DAILY_REWARDS.milestoneDays === 0;
  const goalReached = isDailyGoalReached(input);

  const rawActivity = input.firstActivityToday ? DAILY_REWARDS.activityXp : 0;
  const rawMilestone = milestoneReached ? DAILY_REWARDS.milestoneXp : 0;
  const rawGoal = !input.goalAwarded && goalReached ? DAILY_REWARDS.goalXp : 0;
  const raw = rawActivity + rawMilestone + rawGoal;

  const remaining = Math.max(
    0,
    RULES.dailyXpCap - Math.max(0, Math.trunc(input.dailyXpSoFar)),
  );
  const activityXp = Math.min(rawActivity, remaining);
  const streakBonusXp = Math.min(rawMilestone, remaining - activityXp);
  const goalXp = Math.min(rawGoal, remaining - activityXp - streakBonusXp);

  return {
    awarded: activityXp + streakBonusXp + goalXp,
    raw,
    capped: activityXp + streakBonusXp + goalXp < raw,
    streak,
    graceUsed,
    graceEarned,
    graceCards,
    activityXp,
    streakBonusXp,
    goalXp,
    goalReached,
    goalPaid: goalXp > 0,
    milestoneReached,
  };
}
