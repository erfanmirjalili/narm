/**
 * Local calendar days for streak, quest and daily-reward accounting.
 *
 * Every helper takes an IANA timezone and falls back to the app default
 * (`Asia/Tehran`). Since S4-C the active zone is the learner's `User.timeZone`,
 * so the same instant can belong to different days for different users. Days
 * are represented as UTC midnight so they map cleanly to Prisma's `@db.Date`
 * columns.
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

/** Wall-clock hour (0–23) in the target timezone. */
export function localHour(date: Date, timeZone: string = APP_TIME_ZONE): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    hour: "2-digit",
  }).formatToParts(date);
  const hour = parts.find((part) => part.type === "hour")?.value ?? "0";
  return Number(hour);
}

/** Adds whole days to a UTC-midnight day. */
export function addDays(day: Date, days: number): Date {
  return new Date(day.getTime() + days * MS_PER_DAY);
}

/**
 * Wall-clock offset of `timeZone` at `instant`, in milliseconds. Tehran has no
 * DST today, but computing the offset keeps the helper correct if that changes.
 */
function zoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);

  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((item) => item.type === type)?.value ?? "0");

  const wallClockAsUtc = Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
    part("second"),
  );
  const truncatedInstant = Math.floor(instant.getTime() / 1000) * 1000;
  return wallClockAsUtc - truncatedInstant;
}

/**
 * UTC instant of local 00:00 for a UTC-midnight day marker. Use this when a
 * query needs a real instant (e.g. `createdAt >= ...`), because
 * `localDayStart` deliberately returns a `@db.Date` marker rather than a
 * wall-clock instant.
 */
export function zonedDayStart(
  marker: Date,
  timeZone: string = APP_TIME_ZONE,
): Date {
  let instant = marker.getTime();
  // Two passes are enough for any fixed or DST offset; the second pass only
  // moves when the first guess landed on the other side of a transition.
  for (let pass = 0; pass < 2; pass += 1) {
    instant = marker.getTime() - zoneOffsetMs(new Date(instant), timeZone);
  }
  return new Date(instant);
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
