/**
 * Local calendar days for streak and daily-reward accounting.
 *
 * The app is single-timezone for now (Asia/Tehran), but the helpers take the
 * timezone as a parameter so tests are explicit and a future per-user timezone
 * only changes the call site. Days are represented as UTC midnight so they map
 * cleanly to Prisma's `@db.Date` columns.
 */

export const APP_TIME_ZONE = "Asia/Tehran";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** `YYYY-MM-DD` of the given instant in the target timezone. */
export function localDayKey(date: Date, timeZone: string = APP_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";

  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** UTC midnight of the local calendar day, safe for a `@db.Date` column. */
export function localDayStart(date: Date, timeZone: string = APP_TIME_ZONE): Date {
  const [year, month, day] = localDayKey(date, timeZone).split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/** Adds whole days to a UTC-midnight day. */
export function addDays(day: Date, days: number): Date {
  return new Date(day.getTime() + days * MS_PER_DAY);
}

/**
 * Whole-day difference `to - from`. Both inputs are truncated to UTC midnight,
 * which is exactly how `@db.Date` values come back from PostgreSQL.
 */
export function daysBetween(from: Date, to: Date): number {
  const start = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  const end = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate());
  return Math.round((end - start) / MS_PER_DAY);
}
