import { addDays, APP_TIME_ZONE, localDayStart } from "@/domain/local-day";
import { PUBLIC_ARENA_SCENARIOS } from "./catalog";
import type { ArenaScenario } from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

/** Minimum plays before an aggregate distribution is shown to learners. */
export const ARENA_AGGREGATE_MIN_SAMPLES = 5;

/**
 * Saturday 00:00 of the local week containing `now`, as a UTC-midnight date
 * marker (matching the project's `@db.Date` convention). The Persian week
 * starts on Saturday, and the Arena week uses the app timezone because Arena
 * has no per-user timezone.
 */
export function arenaWeekStart(
  now: Date,
  timeZone: string = APP_TIME_ZONE,
): Date {
  const day = localDayStart(now, timeZone);
  // getUTCDay: Sunday=0 … Saturday=6. Saturday should start the week.
  const offset = (day.getUTCDay() + 1) % 7;
  return addDays(day, -offset);
}

/** `YYYY-MM-DD` for the local Saturday that starts the Arena week. */
export function arenaWeekKey(
  now: Date,
  timeZone: string = APP_TIME_ZONE,
): string {
  return arenaWeekStart(now, timeZone).toISOString().slice(0, 10);
}

/**
 * Deterministic weekly challenge rotation over the public scenarios only, so
 * every visitor can take part without an account. Every local week maps to
 * exactly one scenario; all visitors in the same week see the same challenge,
 * and the catalog order is never changed (share codes depend on it).
 */
export function weeklyArenaScenario(
  now: Date,
  scenarios: readonly ArenaScenario[] = PUBLIC_ARENA_SCENARIOS,
  timeZone: string = APP_TIME_ZONE,
): {
  scenario: ArenaScenario;
  weekKey: string;
  weekStart: Date;
  weekEnd: Date;
} {
  if (scenarios.length === 0) {
    throw new Error("weeklyArenaScenario requires at least one scenario");
  }
  const weekStart = arenaWeekStart(now, timeZone);
  const weekIndex = Math.floor(weekStart.getTime() / WEEK_MS);
  const scenario = scenarios[weekIndex % scenarios.length]!;
  return {
    scenario,
    weekKey: weekStart.toISOString().slice(0, 10),
    weekStart,
    weekEnd: addDays(weekStart, 7),
  };
}

export type ArenaScoreBucket = {
  key: "low" | "mid" | "good" | "top";
  label: string;
  min: number;
  max: number;
  count: number;
  percent: number;
};

export type ArenaScoreDistribution = {
  total: number;
  average: number;
  buckets: ArenaScoreBucket[];
};

const BUCKET_DEFS: { key: ArenaScoreBucket["key"]; label: string; min: number; max: number }[] = [
  { key: "low", label: "زیر ۴۰", min: 0, max: 39 },
  { key: "mid", label: "۴۰ تا ۵۹", min: 40, max: 59 },
  { key: "good", label: "۶۰ تا ۷۹", min: 60, max: 79 },
  { key: "top", label: "۸۰ تا ۱۰۰", min: 80, max: 100 },
];

/**
 * Build a bucketed score distribution from anonymous scores. Returns null
 * while the sample is too small, so a single play can never be inferred.
 */
export function buildArenaDistribution(
  scores: readonly number[],
  minSamples: number = ARENA_AGGREGATE_MIN_SAMPLES,
): ArenaScoreDistribution | null {
  const valid = scores.filter(
    (score) => Number.isFinite(score) && score >= 0 && score <= 100,
  );
  if (valid.length < Math.max(1, minSamples)) return null;

  const total = valid.length;
  return {
    total,
    average: Math.round(valid.reduce((sum, score) => sum + score, 0) / total),
    buckets: BUCKET_DEFS.map((bucket) => {
      const count = valid.filter(
        (score) => score >= bucket.min && score <= bucket.max,
      ).length;
      return {
        ...bucket,
        count,
        percent: Math.round((count / total) * 100),
      };
    }),
  };
}

/** Which bucket a single score belongs to, used to highlight "your band". */
export function arenaBucketKeyFor(score: number): ArenaScoreBucket["key"] {
  const clamped = Math.min(100, Math.max(0, score));
  return BUCKET_DEFS.find((bucket) => clamped <= bucket.max)!.key;
}
