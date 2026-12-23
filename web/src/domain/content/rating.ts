/**
 * Pure course-rating rules. One rating per learner per course; the score is an
 * integer from 1 to 5 and the displayed average is rounded to one decimal.
 */
export const RATING_MIN = 1;
export const RATING_MAX = 5;
export const RATING_VALUES = [1, 2, 3, 4, 5] as const;
export type RatingValue = (typeof RATING_VALUES)[number];

export const RATING_LABELS: Record<RatingValue, string> = {
  1: "ضعیف",
  2: "قابل قبول",
  3: "خوب",
  4: "خیلی خوب",
  5: "عالی",
};

export type RatingSummary = {
  average: number | null;
  count: number;
};

export function isValidRatingValue(value: number): value is RatingValue {
  return Number.isInteger(value) && value >= RATING_MIN && value <= RATING_MAX;
}

/** Builds a summary from aggregate totals; invalid/empty totals yield null. */
export function summariseRatingTotals(total: number, count: number): RatingSummary {
  if (!Number.isFinite(total) || !Number.isFinite(count)) {
    return { average: null, count: 0 };
  }
  const safeCount = Math.trunc(count);
  if (safeCount <= 0) return { average: null, count: 0 };

  return {
    average: Math.round((total / safeCount) * 10) / 10,
    count: safeCount,
  };
}

/** Summarizes raw ratings, ignoring any out-of-range values. */
export function summariseRatings(values: number[]): RatingSummary {
  const valid = values.filter((value) => isValidRatingValue(value));
  return summariseRatingTotals(
    valid.reduce((sum, value) => sum + value, 0),
    valid.length,
  );
}

/** Rounds to the nearest whole star for compact visual star rows. */
export function filledStarCount(average: number | null): number {
  if (average === null || !Number.isFinite(average)) return 0;
  return Math.min(RATING_MAX, Math.max(0, Math.round(average)));
}
