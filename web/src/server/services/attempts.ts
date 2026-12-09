import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { scoreAttempt, type ScoringQuestion } from "@/domain/scoring";
import {
  XP_REASONS,
  levelFromXp,
  quizXp,
} from "@/domain/gamification/rules";
import type { AttemptPayload } from "@/domain/validation/attempt";

export class AttemptError extends Error {
  constructor(
    readonly code: "not_found" | "invalid" | "forbidden",
    message: string,
  ) {
    super(message);
    this.name = "AttemptError";
  }
}

export type AttemptAnswerView = {
  questionId: string;
  isCorrect: boolean;
  correctOptionId: string | null;
  correctText: string | null;
  givenOptionId: string | null;
  givenText: string | null;
  explanation: string | null;
};

export type AttemptResponse = {
  score: number;
  maxScore: number;
  duplicate: boolean;
  /** Quiz variant that was served and scored. */
  variant: number;
  answers: AttemptAnswerView[];
  xp: {
    awarded: number;
    raw: number;
    capped: boolean;
    total: number;
    level: number;
    levelUp: boolean;
    /** Best score before this attempt (for explaining a repeat award). */
    previousBest: number;
    /** Best score after this attempt. */
    best: number;
    /** True when this attempt beat the previous best score. */
    improved: boolean;
  };
};

function startOfUtcDay(now: Date): Date {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
}

type LessonWithKey = {
  id: string;
  courseId: string;
  variant: number;
  variantCount: number;
  questions: (ScoringQuestion & { explanation: string | null })[];
};

async function loadLesson(
  lessonId: string,
  requestedVariant: number,
): Promise<LessonWithKey> {
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, course: { published: true } },
    select: {
      id: true,
      courseId: true,
      questions: {
        orderBy: [{ variant: "asc" }, { order: "asc" }],
        select: {
          id: true,
          type: true,
          explanation: true,
          acceptedAnswers: true,
          variant: true,
          options: { select: { id: true, isCorrect: true } },
        },
      },
    },
  });

  if (!lesson) {
    throw new AttemptError("not_found", "این درس پیدا نشد.");
  }

  const variants = [...new Set(lesson.questions.map((question) => question.variant))]
    .sort((a, b) => a - b);

  if (variants.length === 0) {
    throw new AttemptError("invalid", "این درس هنوز سؤالی ندارد.");
  }

  if (!variants.includes(requestedVariant)) {
    throw new AttemptError("invalid", "نسخهٔ کوییز نامعتبر است.");
  }

  return {
    id: lesson.id,
    courseId: lesson.courseId,
    variant: requestedVariant,
    variantCount: variants.length,
    questions: lesson.questions.filter(
      (question) => question.variant === requestedVariant,
    ),
  };
}

function buildAnswerViews(
  lesson: LessonWithKey,
  scored: ReturnType<typeof scoreAttempt>,
  stored: { questionId: string; givenOptionId: string | null; givenText: string | null; isCorrect: boolean }[],
): AttemptAnswerView[] {
  const scoredById = new Map(scored.perAnswer.map((answer) => [answer.questionId, answer]));
  const storedById = new Map(stored.map((answer) => [answer.questionId, answer]));
  const explanationById = new Map(
    lesson.questions.map((question) => [question.id, question.explanation]),
  );

  return lesson.questions.map((question) => {
    const scoredAnswer = scoredById.get(question.id);
    const storedAnswer = storedById.get(question.id);

    return {
      questionId: question.id,
      isCorrect: storedAnswer?.isCorrect ?? scoredAnswer?.isCorrect ?? false,
      correctOptionId: scoredAnswer?.correctOptionId ?? null,
      correctText: scoredAnswer?.correctText ?? null,
      givenOptionId: storedAnswer?.givenOptionId ?? null,
      givenText: storedAnswer?.givenText ?? null,
      explanation: explanationById.get(question.id) ?? null,
    };
  });
}

async function findExistingAttempt(
  userId: string,
  lessonId: string,
  idempotencyKey: string,
): Promise<AttemptResponse | null> {
  const attempt = await prisma.lessonAttempt.findUnique({
    where: { userId_idempotencyKey: { userId, idempotencyKey } },
    select: {
      id: true,
      lessonId: true,
      score: true,
      maxScore: true,
      variant: true,
      answers: {
        select: {
          questionId: true,
          optionId: true,
          textAnswer: true,
          isCorrect: true,
        },
      },
    },
  });

  if (!attempt) return null;
  if (attempt.lessonId !== lessonId) {
    throw new AttemptError("invalid", "این کلید درخواست برای درس دیگری استفاده شده است.");
  }

  const lesson = await loadLesson(lessonId, attempt.variant ?? 1);

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { xp: true, level: true },
  });

  const awarded = await prisma.xpEvent.aggregate({
    where: { userId, sourceId: attempt.id },
    _sum: { amount: true },
  });

  const best = await prisma.lessonAttempt.aggregate({
    where: { userId, lessonId, completedAt: { not: null } },
    _max: { score: true },
  });
  const bestScore = best._max.score ?? attempt.score;

  const scored = scoreAttempt(
    lesson.questions,
    attempt.answers.map((answer) => ({
      questionId: answer.questionId,
      optionId: answer.optionId,
      textAnswer: answer.textAnswer,
    })),
  );

  return {
    score: attempt.score,
    maxScore: attempt.maxScore,
    duplicate: true,
    variant: lesson.variant,
    answers: buildAnswerViews(
      lesson,
      scored,
      attempt.answers.map((answer) => ({
        questionId: answer.questionId,
        givenOptionId: answer.optionId,
        givenText: answer.textAnswer,
        isCorrect: answer.isCorrect,
      })),
    ),
    xp: {
      awarded: awarded._sum.amount ?? 0,
      raw: awarded._sum.amount ?? 0,
      capped: false,
      total: user.xp,
      level: user.level,
      levelUp: false,
      previousBest: bestScore,
      best: bestScore,
      improved: false,
    },
  };
}

export async function submitAttempt(input: {
  userId: string;
  lessonId: string;
  payload: AttemptPayload;
  now?: Date;
}): Promise<AttemptResponse> {
  const { userId, lessonId, payload } = input;
  const now = input.now ?? new Date();

  const lesson = await loadLesson(lessonId, payload.variant ?? 1);

  const questionIds = new Set(lesson.questions.map((question) => question.id));
  if (payload.answers.some((answer) => !questionIds.has(answer.questionId))) {
    throw new AttemptError("invalid", "پاسخ برای سؤالی ارسال شده که در این درس نیست.");
  }

  const existing = await findExistingAttempt(
    userId,
    lessonId,
    payload.idempotencyKey,
  );
  if (existing) return existing;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { xp: true, level: true },
  });
  if (!user) throw new AttemptError("forbidden", "حساب کاربری پیدا نشد.");

  const scored = scoreAttempt(
    lesson.questions,
    payload.answers.map((answer) => ({
      questionId: answer.questionId,
      optionId: answer.optionId ?? null,
      textAnswer: answer.textAnswer ?? null,
    })),
  );

  const previousBest = await prisma.lessonAttempt.aggregate({
    where: { userId, lessonId, completedAt: { not: null } },
    _max: { score: true },
  });
  const previousBestCorrect = previousBest._max.score ?? 0;

  const dailyXp = await prisma.xpEvent.aggregate({
    where: { userId, createdAt: { gte: startOfUtcDay(now) } },
    _sum: { amount: true },
  });

  const xpResult = quizXp({
    correct: scored.score,
    total: scored.maxScore,
    alreadyCompleted: previousBest._max.score !== null,
    previousBestCorrect,
    dailyXpSoFar: dailyXp._sum.amount ?? 0,
  });

  const perAnswerById = new Map(scored.perAnswer.map((answer) => [answer.questionId, answer]));

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      const attempt = await tx.lessonAttempt.create({
        data: {
          userId,
          lessonId,
          idempotencyKey: payload.idempotencyKey,
          score: scored.score,
          maxScore: scored.maxScore,
          variant: lesson.variant,
          completedAt: now,
          answers: {
            create: payload.answers.map((answer) => ({
              questionId: answer.questionId,
              optionId: answer.optionId ?? null,
              textAnswer: answer.textAnswer ?? null,
              isCorrect: perAnswerById.get(answer.questionId)?.isCorrect ?? false,
            })),
          },
        },
        select: { id: true },
      });

      let totalXp = user.xp;
      let level = user.level;

      if (xpResult.awarded > 0) {
        await tx.xpEvent.create({
          data: {
            userId,
            amount: xpResult.awarded,
            reason: XP_REASONS.lessonCompleted,
            sourceId: attempt.id,
          },
        });

        totalXp = user.xp + xpResult.awarded;
        level = levelFromXp(totalXp);
        await tx.user.update({
          where: { id: userId },
          data: { xp: totalXp, level },
        });
      }

      await tx.enrollment.upsert({
        where: { userId_courseId: { userId, courseId: lesson.courseId } },
        create: { userId, courseId: lesson.courseId },
        update: {},
      });

      return { totalXp, level, attemptId: attempt.id };
    });

    return {
      score: scored.score,
      maxScore: scored.maxScore,
      duplicate: false,
      variant: lesson.variant,
      answers: buildAnswerViews(
        lesson,
        scored,
        payload.answers.map((answer) => ({
          questionId: answer.questionId,
          givenOptionId: answer.optionId ?? null,
          givenText: answer.textAnswer ?? null,
          isCorrect: perAnswerById.get(answer.questionId)?.isCorrect ?? false,
        })),
      ),
      xp: {
        awarded: xpResult.awarded,
        raw: xpResult.raw,
        capped: xpResult.capped,
        total: outcome.totalXp,
        level: outcome.level,
        levelUp: outcome.level > user.level,
        previousBest: previousBestCorrect,
        best: Math.max(previousBestCorrect, scored.score),
        improved: scored.score > previousBestCorrect,
      },
    };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const raced = await findExistingAttempt(
        userId,
        lessonId,
        payload.idempotencyKey,
      );
      if (raced) return raced;
    }
    throw error;
  }
}
