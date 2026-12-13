/**
 * Corner-pet scene rules — pure and read-only.
 *
 * The small pixel panel follows the learner's own time zone (the same zone that
 * defines streaks), shows one heart per streak day and lets the pet sleep after
 * three quiet days. Nothing here writes XP, streak, care or quest data.
 */

import { localDayKey, localHour } from "@/domain/local-day";

export const SCENE_BUCKETS = ["day", "evening", "night"] as const;
export type SceneBucket = (typeof SCENE_BUCKETS)[number];

/** 07–16 day · 17–21 evening · 22–06 night. */
export function sceneBucketForHour(hour: number): SceneBucket {
  const safe = Number.isFinite(hour) ? Math.trunc(hour) : 12;
  if (safe >= 7 && safe < 17) return "day";
  if (safe >= 17 && safe < 22) return "evening";
  return "night";
}

/** Uses the learner's time zone; an unknown zone falls back to the day scene. */
export function sceneBucketFor(timeZone: string, now: Date): SceneBucket {
  try {
    return sceneBucketForHour(localHour(now, timeZone));
  } catch {
    return "day";
  }
}

export const MAX_STREAK_HEARTS = 5;

export type StreakHearts = {
  /** Filled hearts, capped at the visible row. */
  filled: number;
  /** Hearts in the row; always five so the panel keeps its shape. */
  total: number;
};

/** One heart per current streak day, capped at five; a zero streak is empty. */
export function streakHearts(streak: number): StreakHearts {
  const safe = Number.isFinite(streak) ? Math.max(0, Math.trunc(streak)) : 0;
  return { filled: Math.min(safe, MAX_STREAK_HEARTS), total: MAX_STREAK_HEARTS };
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * True when the last counted activity was three or more local days ago.
 * A learner who never started is awake, not asleep.
 */
export function petAsleepFor(
  lastActiveDay: Date | string | null | undefined,
  now: Date,
  timeZone: string,
): boolean {
  if (!lastActiveDay) return false;

  const raw =
    typeof lastActiveDay === "string"
      ? lastActiveDay
      : lastActiveDay.toISOString();
  const lastKey = raw.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lastKey)) return false;

  let todayKey: string;
  try {
    todayKey = localDayKey(now, timeZone);
  } catch {
    todayKey = localDayKey(now);
  }

  const diff =
    (Date.parse(`${todayKey}T00:00:00Z`) -
      Date.parse(`${lastKey}T00:00:00Z`)) /
    MS_PER_DAY;

  return Number.isFinite(diff) && diff >= 3;
}
