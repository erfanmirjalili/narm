import "server-only";
import { prisma } from "@/lib/prisma";
import { APP_TIME_ZONE } from "@/domain/local-day";
import {
  buildLearningInsights,
  INSIGHT_WINDOW_DAYS,
  type InsightAnswerRow,
  type InsightQuestionType,
  type LearningInsights,
} from "@/domain/learning/insights";

/**
 * Read-only learning insights service (Package C2). Only persisted, completed
 * quiz answers inside the rolling window are read; nothing is written.
 */
export async function getLearningInsights(
  userId: string,
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<LearningInsights> {
  const cutoff = new Date(
    now.getTime() - INSIGHT_WINDOW_DAYS * 24 * 60 * 60 * 1000,
  );
  const answers = await prisma.attemptAnswer.findMany({
    where: {
      attempt: {
        userId,
        completedAt: { not: null },
        createdAt: { gte: cutoff, lte: now },
      },
    },
    orderBy: [{ attempt: { createdAt: "asc" } }, { id: "asc" }],
    select: {
      questionId: true,
      isCorrect: true,
      confidence: true,
      question: { select: { type: true } },
      attempt: {
        select: {
          id: true,
          createdAt: true,
          lesson: { select: { id: true, title: true } },
        },
      },
    },
  });

  const rows: InsightAnswerRow[] = answers.map((answer) => ({
    attemptId: answer.attempt.id,
    lessonId: answer.attempt.lesson.id,
    lessonTitle: answer.attempt.lesson.title,
    questionId: answer.questionId,
    questionType: answer.question.type as InsightQuestionType,
    isCorrect: answer.isCorrect,
    confidence: answer.confidence,
    answeredAt: answer.attempt.createdAt,
  }));

  return buildLearningInsights(rows, {
    now,
    timeZone,
    windowDays: INSIGHT_WINDOW_DAYS,
  });
}
