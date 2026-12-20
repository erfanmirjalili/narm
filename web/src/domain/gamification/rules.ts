/**
 * Gamification rules — the single source of truth for every number the
 * product shows. Keeping them here (pure, dependency-free) means changing
 * the economy is a one-file edit plus updated tests, not a schema migration.
 *
 * See docs/requirements.md §7 and docs/decisions.md ADR-001/ADR-009.
 */

export const RULES = {
  /** XP for completing a lesson quiz for the first time. */
  lessonCompleteXp: 10,
  /** XP for every correct answer. */
  correctAnswerXp: 5,
  /** Extra XP when every answer of the quiz is correct (first completion only). */
  perfectBonusXp: 10,
  /** Hard cap for XP earned in one local day. */
  dailyXpCap: 300,
  /** Level curve: total XP required to reach level L is 50 * (L - 1) * L. */
  levelCurveBase: 50,
} as const;

export const XP_REASONS = {
  lessonCompleted: "lesson_completed",
  dailyActivity: "daily_activity",
  streakMilestone: "streak_milestone",
  dailyGoal: "daily_goal",
  reviewCorrect: "review_correct",
  questComplete: "quest_complete",
  petBond: "pet_bond",
  caseClosed: "case_closed",
} as const;

/** Total XP required to reach the given level (level 1 = 0). */
export function xpForLevel(level: number): number {
  if (!Number.isFinite(level) || level <= 1) return 0;
  return RULES.levelCurveBase * (level - 1) * level;
}

/** Current level for a total XP amount. */
export function levelFromXp(xp: number): number {
  if (!Number.isFinite(xp) || xp <= 0) return 1;

  let level = 1;
  while (xp >= xpForLevel(level + 1)) {
    level += 1;
  }
  return level;
}

/** XP earned inside the current level (0-based). */
export function xpIntoLevel(xp: number): number {
  return xp - xpForLevel(levelFromXp(xp));
}

/** XP needed to go from the current level to the next one. */
export function xpToNextLevel(xp: number): number {
  const level = levelFromXp(xp);
  return xpForLevel(level + 1) - xpForLevel(level);
}

export type QuizXpInput = {
  /** Number of correct answers in this attempt. */
  correct: number;
  /** Total number of questions in the quiz. */
  total: number;
  /** True when the learner already completed this lesson before. */
  alreadyCompleted: boolean;
  /**
   * Best correct-answer count from previous attempts. 0 on the first attempt.
   * Repeats pay only for answers that beat this best score, so a learner who
   * starts with everything wrong can still recover all the XP by improving.
   */
  previousBestCorrect: number;
  /** XP already earned today, before this attempt. */
  dailyXpSoFar: number;
};

export type QuizXpResult = {
  /** XP actually awarded after the daily cap. */
  awarded: number;
  /** XP the learner would have earned without the cap. */
  raw: number;
  /** True when the daily cap reduced the award (may be 0). */
  capped: boolean;
  breakdown: {
    lesson: number;
    correctAnswers: number;
    perfectBonus: number;
  };
};

/**
 * XP for one quiz attempt.
 *
 * - Repeating a lesson pays only for newly-correct answers (best-score delta),
 *   plus the perfect bonus the first time the quiz is aced. Repeating the same
 *   score pays 0 (anti-farm), but improving always moves the learner forward.
 * - The daily cap is applied last and never negative.
 */
export function quizXp(input: QuizXpInput): QuizXpResult {
  const total = Math.max(0, Math.trunc(input.total));
  const correct = Math.min(Math.max(0, Math.trunc(input.correct)), total);
  const previousBest = Math.min(
    Math.max(0, Math.trunc(input.previousBestCorrect)),
    total,
  );

  const lesson = input.alreadyCompleted ? 0 : RULES.lessonCompleteXp;
  const newlyCorrect = Math.max(0, correct - previousBest);
  const correctAnswers = newlyCorrect * RULES.correctAnswerXp;
  const perfectBonus =
    total > 0 && correct === total && previousBest < total
      ? RULES.perfectBonusXp
      : 0;

  const raw = lesson + correctAnswers + perfectBonus;
  const remaining = Math.max(0, RULES.dailyXpCap - Math.max(0, input.dailyXpSoFar));
  const awarded = Math.min(raw, remaining);

  return {
    awarded,
    raw,
    capped: awarded < raw,
    breakdown: { lesson, correctAnswers, perfectBonus },
  };
}
