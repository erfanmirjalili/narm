import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  REVIEW_MAX_QUESTIONS,
  REVIEW_MIN_QUESTIONS,
  REVIEW_WINDOW_DAYS,
  reviewWindowStart,
  selectSpacedReviewQuestionIds,
  type ReviewHistoryAnswer,
} from "@/domain/review";

export type ReviewQuestionView = {
  id: string;
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | "FILL_BLANK" | "SHORT_TEXT";
  prompt: string;
  options: { id: string; text: string }[];
};

export type ReviewSelection = {
  questions: ReviewQuestionView[];
  /** Distinct eligible questions in the window (before the 5-question cap). */
  eligibleCount: number;
  /** Eligible questions whose spaced-review due moment has arrived. */
  dueCount: number;
  windowDays: number;
  minQuestions: number;
  maxQuestions: number;
};

export type ReviewCandidateIds = {
  /** Up to five questions to serve, spaced-review priority first. */
  questionIds: string[];
  /** All distinct eligible questions in the window, newest first. */
  eligibleIds: string[];
  eligibleCount: number;
  /** Eligible questions whose spaced-review due moment has arrived. */
  dueCount: number;
};

/**
 * Distinct questions the learner got wrong in the last 14 days, newest first.
 * A question can appear again after being reviewed correctly: practice stays
 * available, while the XP economy pays at most once per question. The served
 * order follows the spaced-review schedule, but every eligible question stays
 * valid for practice.
 */
export async function getReviewCandidateIds(
  userId: string,
  now = new Date(),
  client: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<ReviewCandidateIds> {
  const wrongAnswers = await client.attemptAnswer.findMany({
    where: {
      isCorrect: false,
      attempt: {
        userId,
        completedAt: { not: null },
        createdAt: { gte: reviewWindowStart(now) },
        lesson: { course: { status: "PUBLISHED" } },
      },
    },
    orderBy: [{ attempt: { createdAt: "desc" } }, { question: { order: "asc" } }],
    take: 500,
    select: {
      questionId: true,
      attempt: { select: { createdAt: true } },
    },
  });

  const lastWrongAtByQuestion = new Map<string, Date>();
  for (const answer of wrongAnswers) {
    if (!lastWrongAtByQuestion.has(answer.questionId)) {
      lastWrongAtByQuestion.set(answer.questionId, answer.attempt.createdAt);
    }
  }
  const eligibleIds = [...lastWrongAtByQuestion.keys()];

  const historyByQuestion = new Map<string, ReviewHistoryAnswer[]>();
  if (eligibleIds.length > 0) {
    const reviewAnswers = await client.reviewAnswer.findMany({
      where: {
        questionId: { in: eligibleIds },
        session: { userId },
      },
      orderBy: { session: { createdAt: "asc" } },
      select: {
        questionId: true,
        isCorrect: true,
        session: { select: { createdAt: true } },
      },
    });
    for (const answer of reviewAnswers) {
      const history = historyByQuestion.get(answer.questionId) ?? [];
      history.push({ at: answer.session.createdAt, isCorrect: answer.isCorrect });
      historyByQuestion.set(answer.questionId, history);
    }
  }

  const prioritized = selectSpacedReviewQuestionIds(
    eligibleIds.map((questionId) => ({
      questionId,
      lastWrongAt: lastWrongAtByQuestion.get(questionId)!,
      reviewAnswers: historyByQuestion.get(questionId) ?? [],
    })),
    now,
    REVIEW_MAX_QUESTIONS,
  );

  return {
    questionIds: prioritized.questionIds,
    eligibleIds,
    eligibleCount: eligibleIds.length,
    dueCount: prioritized.dueCount,
  };
}

export async function getReviewSelection(
  userId: string,
  now = new Date(),
): Promise<ReviewSelection> {
  const candidates = await getReviewCandidateIds(userId, now);

  const questions =
    candidates.questionIds.length > 0
      ? await prisma.question.findMany({
          where: { id: { in: candidates.questionIds } },
          select: {
            id: true,
            type: true,
            prompt: true,
            options: {
              orderBy: { order: "asc" },
              select: { id: true, text: true },
            },
          },
        })
      : [];

  const byId = new Map(questions.map((question) => [question.id, question]));

  return {
    questions: candidates.questionIds
      .map((questionId) => byId.get(questionId))
      .filter((question): question is ReviewQuestionView => Boolean(question)),
    eligibleCount: candidates.eligibleCount,
    dueCount: candidates.dueCount,
    windowDays: REVIEW_WINDOW_DAYS,
    minQuestions: REVIEW_MIN_QUESTIONS,
    maxQuestions: REVIEW_MAX_QUESTIONS,
  };
}

export type ReviewSummary = {
  eligibleCount: number;
  dueCount: number;
  windowDays: number;
  minQuestions: number;
};

/** Lightweight dashboard summary (no question rows). */
export async function getReviewSummary(
  userId: string,
  now = new Date(),
): Promise<ReviewSummary> {
  const candidates = await getReviewCandidateIds(userId, now);
  return {
    eligibleCount: candidates.eligibleCount,
    dueCount: candidates.dueCount,
    windowDays: REVIEW_WINDOW_DAYS,
    minQuestions: REVIEW_MIN_QUESTIONS,
  };
}
