/**
 * Lightweight review rules — pure and dependency-free.
 *
 * Review asks the learner to retry a few questions they missed recently. It
 * reuses the lesson scoring module and the normal XP economy, but only pays
 * once per question (enforced by `XpEvent`'s unique key) and never exceeds the
 * shared daily XP cap. A question can be reviewed again for practice, but it
 * never pays twice.
 */

import { RULES } from "@/domain/gamification/rules";

/** Only mistakes from this window are eligible. */
export const REVIEW_WINDOW_DAYS = 14;
export const REVIEW_MIN_QUESTIONS = 3;
export const REVIEW_MAX_QUESTIONS = 5;

export const REVIEW_WINDOW_MS = REVIEW_WINDOW_DAYS * 24 * 60 * 60 * 1000;

export function reviewWindowStart(now: Date): Date {
  return new Date(now.getTime() - REVIEW_WINDOW_MS);
}

/**
 * Picks up to `limit` distinct questions from candidates ordered newest-first.
 * Repeated wrong answers for the same question collapse into one entry.
 */
export function selectReviewQuestionIds(
  candidateIds: string[],
  limit = REVIEW_MAX_QUESTIONS,
): string[] {
  const seen = new Set<string>();
  const selected: string[] = [];

  for (const id of candidateIds) {
    if (selected.length >= limit) break;
    if (seen.has(id)) continue;
    seen.add(id);
    selected.push(id);
  }

  return selected;
}

export function hasEnoughReviewQuestions(count: number): boolean {
  return count >= REVIEW_MIN_QUESTIONS;
}

export type ReviewXpInput = {
  /** Questions answered correctly in this review round. */
  correctQuestionIds: string[];
  /** Questions that already earned review XP in a previous round. */
  alreadyRewardedQuestionIds: string[];
  /** XP already earned today, before this round. */
  dailyXpSoFar: number;
};

export type ReviewXpResult = {
  awarded: number;
  /** XP before the daily cap. */
  raw: number;
  capped: boolean;
  rewards: { questionId: string; amount: number }[];
};

/**
 * XP for one review round.
 *
 * Every newly recovered question is worth the normal per-answer XP. Questions
 * already rewarded are skipped (once ever), and the shared daily cap is applied
 * last so review cannot be farmed for unlimited XP.
 */
export function reviewXp(input: ReviewXpInput): ReviewXpResult {
  const rewarded = new Set(input.alreadyRewardedQuestionIds);
  const eligible = [...new Set(input.correctQuestionIds)].filter(
    (questionId) => !rewarded.has(questionId),
  );

  const raw = eligible.length * RULES.correctAnswerXp;
  let remaining = Math.max(
    0,
    RULES.dailyXpCap - Math.max(0, Math.trunc(input.dailyXpSoFar)),
  );

  const rewards: { questionId: string; amount: number }[] = [];
  for (const questionId of eligible) {
    if (remaining <= 0) break;
    const amount = Math.min(RULES.correctAnswerXp, remaining);
    rewards.push({ questionId, amount });
    remaining -= amount;
  }

  const awarded = rewards.reduce((sum, reward) => sum + reward.amount, 0);

  return {
    awarded,
    raw,
    capped: awarded < raw,
    rewards,
  };
}
