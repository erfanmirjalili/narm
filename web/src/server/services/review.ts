import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { addDays, localDayStart, zonedDayStart } from "@/domain/local-day";
import { levelFromXp, XP_REASONS } from "@/domain/gamification/rules";
import { reviewXp } from "@/domain/review";
import { scoreAttempt, type ScoringQuestion } from "@/domain/scoring";
import type { ReviewPayload } from "@/domain/validation/review";
import { getReviewCandidateIds } from "@/server/db/review";
import { lockUserGamification } from "@/server/db/locks";
import { recordEvidence } from "@/server/services/evidence";
import { companionReviewMemory } from "@/domain/companion";
import { recordCompanionMemoriesBestEffort } from "@/server/services/companion-memories";

export class ReviewError extends Error {
  constructor(
    readonly code: "not_found" | "invalid" | "forbidden",
    message: string,
  ) {
    super(message);
    this.name = "ReviewError";
  }
}

export type ReviewAnswerView = {
  questionId: string;
  prompt: string;
  isCorrect: boolean;
  correctOptionId: string | null;
  correctText: string | null;
  givenOptionId: string | null;
  givenText: string | null;
  explanation: string | null;
};

export type ReviewResponse = {
  duplicate: boolean;
  score: number;
  maxScore: number;
  xpAwarded: number;
  xp: {
    total: number;
    level: number;
    levelUp: boolean;
    capped: boolean;
  };
  answers: ReviewAnswerView[];
};

type ReviewQuestionRecord = ScoringQuestion & {
  lessonId: string;
  prompt: string;
  explanation: string | null;
  keyConcepts: string[];
  options: { id: string; isCorrect: boolean; text: string }[];
};

type StoredReviewAnswer = {
  questionId: string;
  optionId: string | null;
  textAnswer: string | null;
  isCorrect: boolean;
};

async function loadQuestions(questionIds: string[]): Promise<ReviewQuestionRecord[]> {
  const rows = await prisma.question.findMany({
    where: {
      id: { in: questionIds },
      lesson: { course: { status: "PUBLISHED" } },
    },
    select: {
      id: true,
      lessonId: true,
      type: true,
      prompt: true,
      explanation: true,
      acceptedAnswers: true,
      keyConcepts: true,
      options: { select: { id: true, isCorrect: true, text: true } },
    },
  });

  const byId = new Map(rows.map((row) => [row.id, row]));
  return questionIds
    .map((questionId) => byId.get(questionId))
    .filter((question): question is ReviewQuestionRecord => Boolean(question));
}

function buildAnswerViews(
  questions: ReviewQuestionRecord[],
  scored: ReturnType<typeof scoreAttempt>,
  stored: StoredReviewAnswer[],
): ReviewAnswerView[] {
  const scoredById = new Map(scored.perAnswer.map((answer) => [answer.questionId, answer]));
  const storedById = new Map(stored.map((answer) => [answer.questionId, answer]));
  const explanationById = new Map(
    questions.map((question) => [question.id, question.explanation]),
  );

  return questions.map((question) => {
    const scoredAnswer = scoredById.get(question.id);
    const storedAnswer = storedById.get(question.id);

    return {
      questionId: question.id,
      prompt: question.prompt,
      isCorrect: storedAnswer?.isCorrect ?? scoredAnswer?.isCorrect ?? false,
      correctOptionId: scoredAnswer?.correctOptionId ?? null,
      correctText: scoredAnswer?.correctText ?? null,
      givenOptionId: storedAnswer?.optionId ?? null,
      givenText: storedAnswer?.textAnswer ?? null,
      explanation: explanationById.get(question.id) ?? null,
    };
  });
}

async function findExistingReview(
  userId: string,
  idempotencyKey: string,
): Promise<ReviewResponse | null> {
  const session = await prisma.reviewSession.findUnique({
    where: { userId_idempotencyKey: { userId, idempotencyKey } },
    select: {
      score: true,
      maxScore: true,
      xpAwarded: true,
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

  if (!session) return null;

  const questions = await loadQuestions(session.answers.map((answer) => answer.questionId));
  const scored = scoreAttempt(
    questions,
    session.answers.map((answer) => ({
      questionId: answer.questionId,
      optionId: answer.optionId,
      textAnswer: answer.textAnswer,
    })),
  );

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { xp: true, level: true },
  });

  return {
    duplicate: true,
    score: session.score,
    maxScore: session.maxScore,
    xpAwarded: session.xpAwarded,
    xp: {
      total: user?.xp ?? 0,
      level: user?.level ?? 1,
      levelUp: false,
      capped: false,
    },
    answers: buildAnswerViews(questions, scored, session.answers),
  };
}

function buildGivenAnswers(
  payload: ReviewPayload,
  scoredById: Map<string, { isCorrect: boolean }>,
): StoredReviewAnswer[] {
  return payload.answers.map((answer) => ({
    questionId: answer.questionId,
    optionId: answer.optionId ?? null,
    textAnswer: answer.textAnswer ?? null,
    isCorrect: scoredById.get(answer.questionId)?.isCorrect ?? false,
  }));
}

/**
 * Scores a review round and pays XP once per recovered question.
 *
 * The client may only submit questions that are still in its 14-day mistake
 * window. `XpEvent`'s `(user, reason, sourceId)` unique key guarantees a
 * question never pays review XP twice, and the shared daily cap is applied.
 * Review does not create a `StreakDay`, so it never advances the daily goal or
 * the streak.
 */
export async function submitReview(input: {
  userId: string;
  payload: ReviewPayload;
  now?: Date;
}): Promise<ReviewResponse> {
  const { userId, payload } = input;
  const now = input.now ?? new Date();

  const existing = await findExistingReview(userId, payload.idempotencyKey);
  if (existing) return existing;

  const candidates = await getReviewCandidateIds(userId, now);
  const eligible = new Set(candidates.eligibleIds);
  if (payload.questionIds.some((questionId) => !eligible.has(questionId))) {
    throw new ReviewError(
      "invalid",
      "این سؤال‌ها در بازهٔ مرور اخیر تو نیستند. صفحه را تازه کن.",
    );
  }

  const questions = await loadQuestions(payload.questionIds);
  if (questions.length !== payload.questionIds.length) {
    throw new ReviewError("not_found", "برخی سؤال‌های مرور پیدا نشدند.");
  }

  // Reject an option that belongs to another question (or does not exist).
  // Otherwise the row would store a meaningless answer, or an unknown id would
  // reach the foreign key as a 500.
  const optionOwner = new Map<string, string>();
  for (const question of questions) {
    for (const option of question.options) {
      optionOwner.set(option.id, question.id);
    }
  }
  for (const answer of payload.answers) {
    if (!answer.optionId) continue;
    if (optionOwner.get(answer.optionId) !== answer.questionId) {
      throw new ReviewError("invalid", "گزینهٔ انتخابی برای این سؤال معتبر نیست.");
    }
  }

  const scored = scoreAttempt(
    questions,
    payload.answers.map((answer) => ({
      questionId: answer.questionId,
      optionId: answer.optionId ?? null,
      textAnswer: answer.textAnswer ?? null,
    })),
  );
  const scoredById = new Map(scored.perAnswer.map((answer) => [answer.questionId, answer]));
  const correctQuestionIds = scored.perAnswer
    .filter((answer) => answer.isCorrect)
    .map((answer) => answer.questionId);

  // A concurrent review with a different idempotency key may have paid for one
  // of these questions between our read and our write. The unique XpEvent key
  // rejects the duplicate; we then recompute what is still payable and retry.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const outcome = await prisma.$transaction(async (tx) => {
        // Serialize with quiz attempts for the same learner: the XP total,
        // daily cap and already-paid questions must not change under us.
        await lockUserGamification(tx, userId);

        const user = await tx.user.findUnique({
          where: { id: userId },
          select: { xp: true, level: true, timeZone: true },
        });
        if (!user) throw new ReviewError("forbidden", "حساب کاربری پیدا نشد.");

        const alreadyRewarded =
          correctQuestionIds.length > 0
            ? await tx.xpEvent.findMany({
                where: {
                  userId,
                  reason: XP_REASONS.reviewCorrect,
                  sourceId: { in: correctQuestionIds },
                },
                select: { sourceId: true },
              })
            : [];

        // The shared daily cap follows the learner's own local day.
        const today = localDayStart(now, user.timeZone);
        const dailyXp = await tx.xpEvent.aggregate({
          where: {
            userId,
            createdAt: {
              gte: zonedDayStart(today, user.timeZone),
              lt: zonedDayStart(addDays(today, 1), user.timeZone),
            },
          },
          _sum: { amount: true },
        });

        const xpResult = reviewXp({
          correctQuestionIds,
          alreadyRewardedQuestionIds: alreadyRewarded
            .map((event) => event.sourceId)
            .filter((sourceId): sourceId is string => Boolean(sourceId)),
          dailyXpSoFar: dailyXp._sum.amount ?? 0,
        });

        const reviewSession = await tx.reviewSession.create({
          data: {
            userId,
            idempotencyKey: payload.idempotencyKey,
            score: scored.score,
            maxScore: scored.maxScore,
            xpAwarded: xpResult.awarded,
            createdAt: now,
            answers: {
              create: payload.answers.map((answer) => ({
                questionId: answer.questionId,
                optionId: answer.optionId ?? null,
                textAnswer: answer.textAnswer ?? null,
                isCorrect: scoredById.get(answer.questionId)?.isCorrect ?? false,
              })),
            },
          },
          select: { id: true },
        });

        const lessonByQuestion = new Map(
          questions.map((question) => [question.id, question.lessonId]),
        );
        await recordEvidence(
          tx,
          payload.answers.flatMap((answer) => {
            const lessonId = lessonByQuestion.get(answer.questionId);
            if (!lessonId) return [];
            return [
              {
                userId,
                lessonId,
                questionId: answer.questionId,
                kind: "APPLY" as const,
                source: "REVIEW" as const,
                sourceId: reviewSession.id,
                eventKey: `review:${reviewSession.id}:${answer.questionId}`,
                isCorrect: scoredById.get(answer.questionId)?.isCorrect ?? false,
                helpLevel: "NONE" as const,
                occurredAt: now,
              },
            ];
          }),
        );

        for (const reward of xpResult.rewards) {
          await tx.xpEvent.create({
            data: {
              userId,
              amount: reward.amount,
              reason: XP_REASONS.reviewCorrect,
              sourceId: reward.questionId,
              createdAt: now,
            },
          });
        }

        const totalXp = user.xp + xpResult.awarded;
        const level = levelFromXp(totalXp);

        if (xpResult.awarded > 0) {
          await tx.user.update({
            where: { id: userId },
            data: { xp: { increment: xpResult.awarded }, level },
          });
        }

        return {
          totalXp,
          level,
          previousLevel: user.level,
          xpResult,
          reviewSessionId: reviewSession.id,
        };
      }, { timeout: 15_000, maxWait: 10_000 });

      // One shared memory per completed review round; idempotent by session id
      // and completely independent of XP, streaks and access.
      await recordCompanionMemoriesBestEffort(userId, [
        companionReviewMemory({
          reviewSessionId: outcome.reviewSessionId,
          correct: correctQuestionIds.length,
          total: payload.answers.length,
          occurredAt: now,
        }),
      ]);

      return {
        duplicate: false,
        score: scored.score,
        maxScore: scored.maxScore,
        xpAwarded: outcome.xpResult.awarded,
        xp: {
          total: outcome.totalXp,
          level: outcome.level,
          levelUp: outcome.level > outcome.previousLevel,
          capped: outcome.xpResult.capped,
        },
        answers: buildAnswerViews(questions, scored, buildGivenAnswers(payload, scoredById)),
      };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        const raced = await findExistingReview(userId, payload.idempotencyKey);
        if (raced) return raced;
        continue;
      }
      throw error;
    }
  }

  throw new ReviewError(
    "invalid",
    "مرور هم‌زمان با درخواست دیگری ثبت شد. دوباره تلاش کن.",
  );
}
