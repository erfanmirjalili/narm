/**
 * Badge definitions and pure evaluation.
 *
 * A badge is data, not code: the database stores a `criteria` JSON document
 * (validated here with Zod) plus a numeric `threshold`. Adding a badge is a
 * seed/migration change, never a new branch in the attempt transaction.
 *
 * See docs/sprint-3.md §3.1 and ADR-019.
 */

import { z } from "zod";

export const BADGE_CRITERIA_TYPES = [
  "lessons_completed",
  "perfect_quizzes",
  "current_streak",
  "level",
  "friends",
  "total_answers",
] as const;

export type BadgeCriteriaType = (typeof BADGE_CRITERIA_TYPES)[number];

export const badgeCriteriaSchema = z.object({
  type: z.enum(BADGE_CRITERIA_TYPES),
});

export type BadgeCriteria = z.infer<typeof badgeCriteriaSchema>;

export type BadgeStats = {
  /** Distinct lessons with at least one completed attempt. */
  lessonsCompleted: number;
  /** Completed attempts where every answer was correct. */
  perfectQuizzes: number;
  /** Streak value currently displayed to the learner. */
  currentStreak: number;
  /** Current level from total XP. */
  level: number;
  /** Accepted friendships (both directions). */
  friends: number;
  /** Total answers ever submitted. */
  totalAnswers: number;
};

export type BadgeDefinition = {
  code: string;
  title: string;
  description: string;
  criteria: BadgeCriteria;
  threshold: number;
  order: number;
};

/**
 * The eight starter badges. Order controls the library layout; thresholds are
 * intentionally reachable without real-money or AI calls.
 */
export const BADGE_DEFINITIONS: readonly BadgeDefinition[] = [
  {
    code: "first_lesson",
    title: "اولین قدم",
    description: "اولین درس را کامل کردی.",
    criteria: { type: "lessons_completed" },
    threshold: 1,
    order: 10,
  },
  {
    code: "perfect_quiz",
    title: "کوییز بی‌خطا",
    description: "یک کوییز را بدون هیچ پاسخ غلط تمام کردی.",
    criteria: { type: "perfect_quizzes" },
    threshold: 1,
    order: 20,
  },
  {
    code: "streak_7",
    title: "هفت روز پیوسته",
    description: "هفت روز پیاپی فعالیت داشتی.",
    criteria: { type: "current_streak" },
    threshold: 7,
    order: 30,
  },
  {
    code: "streak_30",
    title: "سی روز پیوسته",
    description: "سی روز پیاپی فعالیت داشتی.",
    criteria: { type: "current_streak" },
    threshold: 30,
    order: 40,
  },
  {
    code: "lessons_10",
    title: "ده درس",
    description: "ده درس یکتا را کامل کردی.",
    criteria: { type: "lessons_completed" },
    threshold: 10,
    order: 50,
  },
  {
    code: "level_5",
    title: "سطح پنج",
    description: "به سطح ۵ رسیدی.",
    criteria: { type: "level" },
    threshold: 5,
    order: 60,
  },
  {
    code: "first_friend",
    title: "اولین دوست",
    description: "اولین دوستی‌ات را پذیرفتی.",
    criteria: { type: "friends" },
    threshold: 1,
    order: 70,
  },
  {
    code: "answers_100",
    title: "صد پاسخ",
    description: "در مجموع ۱۰۰ پاسخ ثبت کردی.",
    criteria: { type: "total_answers" },
    threshold: 100,
    order: 80,
  },
];

/** Typed access to the stat a criterion reads. */
export function badgeStatValue(type: BadgeCriteriaType, stats: BadgeStats): number {
  switch (type) {
    case "lessons_completed":
      return stats.lessonsCompleted;
    case "perfect_quizzes":
      return stats.perfectQuizzes;
    case "current_streak":
      return stats.currentStreak;
    case "level":
      return stats.level;
    case "friends":
      return stats.friends;
    case "total_answers":
      return stats.totalAnswers;
  }
}

/** True when the stored threshold has been reached. Invalid data never awards. */
export function evaluateBadgeCriteria(
  criteria: BadgeCriteria,
  threshold: number,
  stats: BadgeStats,
): boolean {
  if (!Number.isFinite(threshold) || threshold <= 0) return false;
  return badgeStatValue(criteria.type, stats) >= threshold;
}

/**
 * Codes of every definition the learner now qualifies for. Duplicate codes are
 * impossible because `BADGE_DEFINITIONS` is authored, but the caller still uses
 * a database unique constraint as the final guard.
 */
export function evaluateBadges(
  definitions: readonly BadgeDefinition[],
  stats: BadgeStats,
): string[] {
  return definitions
    .filter((definition) =>
      evaluateBadgeCriteria(definition.criteria, definition.threshold, stats),
    )
    .map((definition) => definition.code);
}

/** Parses a database `criteria` value; returns null for malformed documents. */
export function parseBadgeCriteria(value: unknown): BadgeCriteria | null {
  const parsed = badgeCriteriaSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}
