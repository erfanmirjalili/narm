import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  recommendLessonIndex,
  normalizePlacementAnswers,
  type PlacementAnswerRecord,
} from "@/domain/placement";
import { scoreAttempt, type ScoringQuestion } from "@/domain/scoring";
import { getPlacementView, type PlacementView } from "@/server/db/placement";

export class PlacementError extends Error {
  constructor(
    readonly code: "not_found" | "invalid" | "forbidden",
    message: string,
  ) {
    super(message);
    this.name = "PlacementError";
  }
}

function upsertAnswer(
  answers: PlacementAnswerRecord[],
  next: PlacementAnswerRecord,
): PlacementAnswerRecord[] {
  const exists = answers.some((answer) => answer.questionId === next.questionId);
  if (!exists) return [...answers, next];
  return answers.map((answer) =>
    answer.questionId === next.questionId ? next : answer,
  );
}

async function requireEditableResult(userId: string) {
  const result = await prisma.placementResult.findUnique({
    where: { userId },
    select: { status: true, answers: true },
  });

  if (!result) {
    throw new PlacementError("invalid", "ابتدا آزمون تعیین سطح را شروع کن.");
  }
  if (result.status === "COMPLETED") {
    throw new PlacementError("invalid", "این آزمون قبلاً تکمیل شده است.");
  }

  return result;
}

async function saveAnswers(userId: string, answers: PlacementAnswerRecord[]) {
  await prisma.placementResult.update({
    where: { userId },
    data: { answers: answers as unknown as Prisma.InputJsonValue },
  });

  return getPlacementView(userId);
}

/** Starts the test, or returns the existing one. Safe to call repeatedly. */
export async function startPlacement(userId: string): Promise<PlacementView> {
  await prisma.placementResult.upsert({
    where: { userId },
    update: {},
    create: { userId },
  });

  return getPlacementView(userId);
}

export async function answerPlacementQuestion(input: {
  userId: string;
  questionId: string;
  optionId: string;
}): Promise<PlacementView> {
  const result = await requireEditableResult(input.userId);

  const [question, option] = await Promise.all([
    prisma.placementQuestion.findUnique({
      where: { id: input.questionId },
      select: { id: true },
    }),
    prisma.placementOption.findUnique({
      where: { id: input.optionId },
      select: { questionId: true },
    }),
  ]);

  if (!question) {
    throw new PlacementError("not_found", "سؤال تعیین سطح پیدا نشد.");
  }
  if (!option || option.questionId !== input.questionId) {
    throw new PlacementError("invalid", "گزینهٔ انتخابی برای این سؤال معتبر نیست.");
  }

  const answers = upsertAnswer(normalizePlacementAnswers(result.answers), {
    questionId: input.questionId,
    optionId: input.optionId,
  });

  return saveAnswers(input.userId, answers);
}

/** Skips a question; it is stored as unanswered and the test moves on. */
export async function skipPlacementQuestion(input: {
  userId: string;
  questionId: string;
}): Promise<PlacementView> {
  const result = await requireEditableResult(input.userId);

  const question = await prisma.placementQuestion.findUnique({
    where: { id: input.questionId },
    select: { id: true },
  });
  if (!question) {
    throw new PlacementError("not_found", "سؤال تعیین سطح پیدا نشد.");
  }

  const answers = upsertAnswer(normalizePlacementAnswers(result.answers), {
    questionId: input.questionId,
    optionId: null,
  });

  return saveAnswers(input.userId, answers);
}

/**
 * Scores the stored answers and stores the recommended lesson. Idempotent:
 * a completed result is returned unchanged on repeat calls.
 */
export async function completePlacement(userId: string): Promise<PlacementView> {
  const result = await prisma.placementResult.findUnique({
    where: { userId },
    select: { status: true, answers: true },
  });

  if (!result) {
    throw new PlacementError("invalid", "ابتدا آزمون تعیین سطح را شروع کن.");
  }
  if (result.status === "COMPLETED") {
    return getPlacementView(userId);
  }

  const [questions, course] = await Promise.all([
    prisma.placementQuestion.findMany({
      orderBy: { order: "asc" },
      select: {
        id: true,
        type: true,
        options: { select: { id: true, isCorrect: true } },
      },
    }),
    prisma.course.findFirst({
      where: { status: "PUBLISHED" },
      orderBy: { createdAt: "asc" },
      select: {
        lessons: { orderBy: { order: "asc" }, select: { id: true } },
      },
    }),
  ]);

  if (questions.length === 0) {
    throw new PlacementError("not_found", "سؤال تعیین سطح موجود نیست.");
  }

  const answers = normalizePlacementAnswers(result.answers);
  const scoringQuestions: ScoringQuestion[] = questions.map((question) => ({
    id: question.id,
    type: question.type,
    options: question.options,
    acceptedAnswers: [],
  }));

  const scored = scoreAttempt(
    scoringQuestions,
    answers.map((answer) => ({
      questionId: answer.questionId,
      optionId: answer.optionId,
    })),
  );

  const lessons = course?.lessons ?? [];
  const lessonIndex = recommendLessonIndex(scored.score, scored.maxScore, lessons.length);
  const recommendedLessonId = lessons[lessonIndex]?.id ?? null;

  await prisma.placementResult.update({
    where: { userId },
    data: {
      status: "COMPLETED",
      score: scored.score,
      maxScore: scored.maxScore,
      recommendedLessonId,
      completedAt: new Date(),
    },
  });

  return getPlacementView(userId);
}

/** Resets the test so the learner can take it again. */
export async function restartPlacement(userId: string): Promise<PlacementView> {
  await prisma.placementResult.upsert({
    where: { userId },
    update: {
      status: "IN_PROGRESS",
      score: 0,
      maxScore: 0,
      recommendedLessonId: null,
      answers: [] as unknown as Prisma.InputJsonValue,
      startedAt: new Date(),
      completedAt: null,
    },
    create: { userId },
  });

  return getPlacementView(userId);
}
