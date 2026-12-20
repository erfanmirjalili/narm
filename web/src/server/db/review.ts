import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  REVIEW_MAX_QUESTIONS,
  REVIEW_MIN_QUESTIONS,
  REVIEW_WINDOW_DAYS,
  reviewWindowStart,
  selectReviewQuestionIds,
} from "@/domain/review";

export type ReviewQuestionView = {
  id: string;
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_TEXT";
  prompt: string;
  options: { id: string; text: string }[];
};

export type ReviewSelection = {
  questions: ReviewQuestionView[];
  /** Distinct eligible questions in the window (before the 5-question cap). */
  eligibleCount: number;
  windowDays: number;
  minQuestions: number;
  maxQuestions: number;
};

export type ReviewCandidateIds = {
  /** Up to five questions to serve, newest first. */
  questionIds: string[];
  /** All distinct eligible questions in the window. */
  eligibleIds: string[];
  eligibleCount: number;
};

/**
 * Distinct questions the learner got wrong in the last 14 days, newest first.
 * A question can appear again after being reviewed correctly: practice stays
 * available, while the XP economy pays at most once per question.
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
    select: { questionId: true },
  });

  const eligibleIds = selectReviewQuestionIds(
    wrongAnswers.map((answer) => answer.questionId),
    Number.MAX_SAFE_INTEGER,
  );

  return {
    questionIds: eligibleIds.slice(0, REVIEW_MAX_QUESTIONS),
    eligibleIds,
    eligibleCount: eligibleIds.length,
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
    windowDays: REVIEW_WINDOW_DAYS,
    minQuestions: REVIEW_MIN_QUESTIONS,
    maxQuestions: REVIEW_MAX_QUESTIONS,
  };
}

export type ReviewSummary = {
  eligibleCount: number;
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
    windowDays: REVIEW_WINDOW_DAYS,
    minQuestions: REVIEW_MIN_QUESTIONS,
  };
}
