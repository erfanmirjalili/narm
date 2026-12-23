import { APP_TIME_ZONE } from "@/domain/local-day";

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/**
 * Formats an integer with Persian digits and thousands separators.
 *
 * Used for UI counts (levels, streaks, totals) and XP amounts (inside the
 * LTR island rendered by `XpAmount`).
 */
export function formatFaNumber(value: number): string {
  const safe = Number.isFinite(value) ? Math.trunc(value) : 0;
  const grouped = String(Math.abs(safe)).replace(/\B(?=(\d{3})+(?!\d))/g, "٬");
  const localised = grouped.replace(
    /\d/g,
    (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit,
  );
  return safe < 0 ? `−${localised}` : localised;
}

/** Formats a finite number with Persian digits, up to `maximumFractionDigits`. */
export function formatFaDecimal(
  value: number,
  maximumFractionDigits: number = 1,
): string {
  if (!Number.isFinite(value)) return "۰";
  return new Intl.NumberFormat("fa-IR", {
    maximumFractionDigits,
  }).format(value);
}

/** Persian-date label (Solar Hijri via `fa-IR`) in the app timezone. */
export function formatFaDate(
  value: Date,
  options: Intl.DateTimeFormatOptions = { dateStyle: "medium" },
  timeZone: string = APP_TIME_ZONE,
): string {
  return new Intl.DateTimeFormat("fa-IR", { ...options, timeZone }).format(value);
}

/** Persian date + time label in the app timezone, with Persian digits. */
export function formatFaDateTime(
  value: Date,
  timeZone: string = APP_TIME_ZONE,
): string {
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone,
  }).format(value);
}

/**
 * Inclusive Persian date-range label for a half-open `[start, endExclusive)`
 * window (for example a Saturday→Friday week). Uses the caller's timezone so
 * real UTC instants and UTC-midnight day markers both label the right day.
 */
export function formatFaWeekRange(
  start: Date,
  endExclusive: Date,
  timeZone: string = APP_TIME_ZONE,
): string {
  const formatter = new Intl.DateTimeFormat("fa-IR", {
    day: "numeric",
    month: "long",
    timeZone,
  });
  const lastMoment = new Date(endExclusive.getTime() - 1);
  return `${formatter.format(start)} تا ${formatter.format(lastMoment)}`;
}
