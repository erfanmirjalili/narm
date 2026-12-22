import { formatFaNumber } from "@/domain/format";
import {
  addDays,
  APP_TIME_ZONE,
  localDayStart,
  zonedDayStart,
} from "@/domain/local-day";

/**
 * Self-set weekly plan (Package B5).
 *
 * A learner picks how many lessons they want to finish in the current Persian
 * week (Saturday to Friday). Progress is derived from completed attempts. The
 * target never locks content, never pays XP and can be changed any time.
 */

export const WEEKLY_PLAN = {
  min: 1,
  max: 14,
  defaultTarget: 3,
  weekDays: 7,
} as const;

export type WeeklyPlanStatus = "none" | "active" | "reached";

export type WeeklyPlanBounds = {
  weekKey: string;
  /** UTC-midnight markers, matching the `@db.Date` convention. */
  weekStart: Date;
  weekEnd: Date;
  /** Real UTC instants for `createdAt`/`completedAt` range filters. */
  startInstant: Date;
  endInstant: Date;
};

function dayKey(day: Date): string {
  return day.toISOString().slice(0, 10);
}

/** Saturday 00:00 of the local week containing `now`, as a UTC marker. */
export function planWeekStart(
  now: Date,
  timeZone: string = APP_TIME_ZONE,
): Date {
  const day = localDayStart(now, timeZone);
  // getUTCDay: Sunday=0 … Saturday=6. Saturday starts the Persian week.
  const offset = (day.getUTCDay() + 1) % 7;
  return addDays(day, -offset);
}

export function planWeekKey(
  now: Date,
  timeZone: string = APP_TIME_ZONE,
): string {
  return dayKey(planWeekStart(now, timeZone));
}

export function planWeekBounds(
  now: Date,
  timeZone: string = APP_TIME_ZONE,
): WeeklyPlanBounds {
  const weekStart = planWeekStart(now, timeZone);
  const weekEnd = addDays(weekStart, WEEKLY_PLAN.weekDays);
  return {
    weekKey: dayKey(weekStart),
    weekStart,
    weekEnd,
    startInstant: zonedDayStart(weekStart, timeZone),
    endInstant: zonedDayStart(weekEnd, timeZone),
  };
}

export function isValidPlanTarget(value: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= WEEKLY_PLAN.min &&
    value <= WEEKLY_PLAN.max
  );
}

export type WeeklyPlanView = {
  weekKey: string;
  targetLessons: number | null;
  completedLessons: number;
  remaining: number;
  /** 0–100 progress toward the target (0 when no target is set). */
  percent: number;
  status: WeeklyPlanStatus;
  title: string;
  body: string;
};

export function buildWeeklyPlanView(input: {
  weekKey: string;
  targetLessons: number | null;
  completedLessons: number;
}): WeeklyPlanView {
  const completed = Math.max(0, Math.trunc(input.completedLessons));
  const target =
    input.targetLessons !== null && isValidPlanTarget(input.targetLessons)
      ? input.targetLessons
      : null;

  if (target === null) {
    return {
      weekKey: input.weekKey,
      targetLessons: null,
      completedLessons: completed,
      remaining: 0,
      percent: 0,
      status: "none",
      title: "برای این هفته هدفی نگذاشته‌ای",
      body: `یک عدد کوچک انتخاب کن؛ مثلاً ${formatFaNumber(WEEKLY_PLAN.defaultTarget)} درس. هدف فقط برای انگیزه است و اگر نرسیدی هیچ چیزی قفل یا کم نمی‌شود.`,
    };
  }

  const reached = completed >= target;
  const remaining = Math.max(0, target - completed);
  const percent = reached
    ? 100
    : Math.min(100, Math.round((completed / target) * 100));

  return {
    weekKey: input.weekKey,
    targetLessons: target,
    completedLessons: completed,
    remaining,
    percent,
    status: reached ? "reached" : "active",
    title: reached
      ? `هدف این هفته را رساندی: ${formatFaNumber(target)} درس`
      : `${formatFaNumber(completed)} از ${formatFaNumber(target)} درس این هفته`,
    body: reached
      ? "اگر خواستی هدف بالاتری بگذار؛ XP فقط از خود کوییزها و تمرین‌ها می‌آید و این هدف پاداش جداگانه ندارد."
      : `${formatFaNumber(remaining)} درس تا هدف هفته مانده؛ هدف را خودت انتخاب کرده‌ای و می‌توانی هر وقت خواستی عوضش کنی.`,
  };
}
