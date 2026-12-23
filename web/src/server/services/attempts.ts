import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { scoreAttempt, type ScoringQuestion } from "@/domain/scoring";
import { RULES, XP_REASONS, levelFromXp, quizXp } from "@/domain/gamification/rules";
import { dailyRewardXp } from "@/domain/gamification/daily";
import { addDays, localDayKey, localDayStart, zonedDayStart } from "@/domain/local-day";
import { awardEligibleBadges, type BadgeAward } from "@/server/services/badges";
import { applyAttemptToQuests, type QuestCompletion, type QuestProgress } from "@/server/services/quests";
import { getPetBond } from "@/server/services/pet";
import {
  companionLessonMemory,
  companionQuestMemory,
} from "@/domain/companion";
import { recordCompanionMemoriesBestEffort } from "@/server/services/companion-memories";
import { lockUserGamification } from "@/server/db/locks";
import { recordEvidence } from "@/server/services/evidence";
import { masteryFor, type MasteryEvidenceRow } from "@/domain/learning/mastery";
import {
  buildMasteryFeedback,
  type MasteryFeedback,
} from "@/domain/learning/mastery-feedback";
import {
  calibrationFor,
  type CalibrationSummary,
} from "@/domain/learning/calibration";
import { isFeatureEnabled } from "@/lib/features";
import type { PetSpecies, PetStage } from "@/domain/pet";
import {
  generateShortAnswerFeedback,
  parseStoredFeedback,
} from "@/server/services/feedback";
import {
  buildShortAnswerFallback,
  type StoredShortAnswerFeedback,
} from "@/domain/ai/feedback-contract";
import type { ShortAnswerFeedbackProvider } from "@/server/ai/feedback-provider";
import type { AttemptPayload, CheckAnswerPayload } from "@/domain/validation/attempt";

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
  /** Present only when FEATURE_CONCEPTUAL_FEEDBACK is enabled. */
  misconception?: string | null;
  /** Present only when FEATURE_CONCEPTUAL_FEEDBACK is enabled. */
  takeaway?: string | null;
  /** AI or fallback feedback for SHORT_TEXT; `null` for choice questions. */
  feedback: StoredShortAnswerFeedback | null;
  /** Optional self-rated confidence (1..3) given with the answer. */
  confidence: number | null;
};

export type DailyXpView = {
  /** Daily bonus XP included in `awarded` by this attempt. */
  awarded: number;
  activity: number;
  streakBonus: number;
  goal: number;
  /** Streak value after this activity. */
  streak: number;
  /** True when the daily-goal bonus was paid by this attempt. */
  goalCompleted: boolean;
  /** Grace cards spent by this activity to cover missed days. */
  graceUsed: number;
  /** New grace cards earned by this attempt (7-day milestones). */
  graceEarned: number;
  /** Grace cards available after this activity. */
  graceCards: number;
};

export type AttemptResponse = {
  /** Stored attempt id; used by opt-in result sharing. */
  attemptId: string;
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
    /** Streak and daily-habit bonuses paid by this attempt. */
    daily: DailyXpView;
  };
  /**
   * Active pet bond. `paid` is the XP added to this attempt; `bonus` is the
   * stage-based amount that the first lesson of a local day can pay.
   */
  pet: {
    name: string;
    species: PetSpecies;
    stage: PetStage;
    bonus: number;
    paid: number;
  } | null;
  /** Badges earned by this attempt (empty when none became eligible). */
  badges: BadgeAward[];
  /** Daily quests this attempt completed (empty when none finished). */
  quests: QuestCompletion[];
  /**
   * Every quest that gained progress from this attempt, including the ones it
   * completed, so the quiz result can show the live counter.
   */
  questProgress: QuestProgress[];
  /**
   * Advisory mastery movement for this lesson: derived from raw learning
   * evidence, never from XP or scores. Shown after the quiz result.
   */
  mastery: MasteryFeedback;
  /**
   * Advisory calibration from the optional confidence ratings submitted with
   * this attempt. Never changes scoring, XP or access.
   */
  calibration: CalibrationSummary;
};

type MasteryEvidenceSelect = {
  kind: MasteryEvidenceRow["kind"];
  isCorrect: boolean;
  helpLevel: MasteryEvidenceRow["helpLevel"];
  occurredAt: Date;
};

function toMasteryRows(rows: readonly MasteryEvidenceSelect[]): MasteryEvidenceRow[] {
  return rows.map((row) => ({
    kind: row.kind,
    isCorrect: row.isCorrect,
    helpLevel: row.helpLevel,
    occurredAt: row.occurredAt,
  }));
}

type LessonWithKey = {
  id: string;
  courseId: string;
  title: string;
  variant: number;
  variantCount: number;
  questions: (ScoringQuestion & {
    prompt: string;
    explanation: string | null;
    misconception: string | null;
    takeaway: string | null;
  })[];
};

async function loadLesson(
  lessonId: string,
  requestedVariant: number,
): Promise<LessonWithKey> {
  const lesson = await prisma.lesson.findFirst({
    where: { id: lessonId, course: { status: "PUBLISHED" } },
    select: {
      id: true,
      courseId: true,
      title: true,
      questions: {
        orderBy: [{ variant: "asc" }, { order: "asc" }],
        select: {
          id: true,
          type: true,
          prompt: true,
          explanation: true,
          misconception: true,
          takeaway: true,
          acceptedAnswers: true,
          keyConcepts: true,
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
    title: lesson.title,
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
  stored: {
    questionId: string;
    givenOptionId: string | null;
    givenText: string | null;
    isCorrect: boolean;
    confidence?: number | null;
  }[],
  feedbackByQuestion: ReadonlyMap<string, StoredShortAnswerFeedback> = new Map(),
): AttemptAnswerView[] {
  const scoredById = new Map(scored.perAnswer.map((answer) => [answer.questionId, answer]));
  const storedById = new Map(stored.map((answer) => [answer.questionId, answer]));
  const questionById = new Map(
    lesson.questions.map((question) => [question.id, question]),
  );
  const includeConcept = isFeatureEnabled("conceptualFeedback");

  return lesson.questions.map((question) => {
    const scoredAnswer = scoredById.get(question.id);
    const storedAnswer = storedById.get(question.id);
    const questionRow = questionById.get(question.id);

    return {
      questionId: question.id,
      isCorrect: storedAnswer?.isCorrect ?? scoredAnswer?.isCorrect ?? false,
      correctOptionId: scoredAnswer?.correctOptionId ?? null,
      correctText: scoredAnswer?.correctText ?? null,
      givenOptionId: storedAnswer?.givenOptionId ?? null,
      givenText: storedAnswer?.givenText ?? null,
      explanation: questionRow?.explanation ?? null,
      ...(includeConcept
        ? {
            misconception: questionRow?.misconception ?? null,
            takeaway: questionRow?.takeaway ?? null,
          }
        : {}),
      feedback: feedbackByQuestion.get(question.id) ?? null,
      confidence: storedAnswer?.confidence ?? null,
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
          feedback: true,
          confidence: true,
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
    select: { xp: true, level: true, currentStreak: true, streakGraceCards: true },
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

  const feedbackByQuestion = new Map<string, StoredShortAnswerFeedback>();
  for (const answer of attempt.answers) {
    const feedback = parseStoredFeedback(answer.feedback);
    if (feedback) feedbackByQuestion.set(answer.questionId, feedback);
  }

  const evidenceRows = await prisma.learningEvidence.findMany({
    where: { userId, lessonId },
    select: {
      kind: true,
      isCorrect: true,
      helpLevel: true,
      occurredAt: true,
      source: true,
      sourceId: true,
    },
  });
  const replayNow = new Date();
  const evidenceBeforeThisAttempt = evidenceRows.filter(
    (row) => !(row.source === "QUIZ_ATTEMPT" && row.sourceId === attempt.id),
  );
  const mastery = buildMasteryFeedback(
    masteryFor(toMasteryRows(evidenceBeforeThisAttempt), replayNow),
    masteryFor(toMasteryRows(evidenceRows), replayNow),
  );

  return {
    attemptId: attempt.id,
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
        confidence: answer.confidence,
      })),
      feedbackByQuestion,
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
      daily: {
        awarded: 0,
        activity: 0,
        streakBonus: 0,
        goal: 0,
        streak: user.currentStreak,
        goalCompleted: false,
        graceUsed: 0,
        graceEarned: 0,
        graceCards: user.streakGraceCards,
      },
    },
    // A replayed submit never awards anything new.
    badges: [],
    quests: [],
    questProgress: [],
    pet: null,
    mastery,
    calibration: calibrationFor(
      attempt.answers.map((answer) => ({
        isCorrect: answer.isCorrect,
        confidence: answer.confidence,
      })),
    ),
  };
}

export type CheckAnswerResult = {
  questionId: string;
  isCorrect: boolean;
  correctOptionId: string | null;
  correctText: string | null;
  explanation: string | null;
  misconception?: string | null;
  takeaway?: string | null;
};

/**
 * Grades a single answer for immediate feedback during the quiz. Read-only:
 * it never stores an attempt, evidence or XP, and the full attempt still has
 * to be submitted at the end for score, XP and mastery.
 */
export async function checkQuestionAnswer(input: {
  lessonId: string;
  payload: CheckAnswerPayload;
}): Promise<CheckAnswerResult> {
  const lesson = await loadLesson(input.lessonId, input.payload.variant ?? 1);
  const question = lesson.questions.find(
    (item) => item.id === input.payload.questionId,
  );
  if (!question) {
    throw new AttemptError("invalid", "این سؤال در نسخهٔ فعلی کوییز نیست.");
  }

  if (input.payload.optionId) {
    const belongs = question.options.some(
      (option) => option.id === input.payload.optionId,
    );
    if (!belongs) {
      throw new AttemptError("invalid", "گزینهٔ انتخابی برای این سؤال معتبر نیست.");
    }
  }

  const scored = scoreAttempt(
    [question],
    [
      {
        questionId: question.id,
        optionId: input.payload.optionId ?? null,
        textAnswer: input.payload.textAnswer ?? null,
      },
    ],
  );
  const answer = scored.perAnswer[0]!;
  const includeConcept = isFeatureEnabled("conceptualFeedback");

  return {
    questionId: question.id,
    isCorrect: answer.isCorrect,
    correctOptionId: answer.correctOptionId,
    correctText: answer.correctText,
    explanation: question.explanation,
    ...(includeConcept
      ? {
          misconception: question.misconception,
          takeaway: question.takeaway,
        }
      : {}),
  };
}

export async function submitAttempt(input: {
  userId: string;
  lessonId: string;
  payload: AttemptPayload;
  now?: Date;
  /** Injected in tests; defaults to the server-only env provider. */
  feedbackProvider?: ShortAnswerFeedbackProvider;
  feedbackTimeoutMs?: number;
}): Promise<AttemptResponse> {
  const { userId, lessonId, payload } = input;
  const now = input.now ?? new Date();

  const lesson = await loadLesson(lessonId, payload.variant ?? 1);

  const questionIds = new Set(lesson.questions.map((question) => question.id));
  if (payload.answers.some((answer) => !questionIds.has(answer.questionId))) {
    throw new AttemptError("invalid", "پاسخ برای سؤالی ارسال شده که در این درس نیست.");
  }

  // A lesson is completed only when every question of the served variant was
  // answered. The input schema permits partial arrays, so this is the server
  // boundary that prevents "answer one question, finish the lesson".
  const answeredIds = new Set(payload.answers.map((answer) => answer.questionId));
  if (
    answeredIds.size !== lesson.questions.length ||
    lesson.questions.some((question) => !answeredIds.has(question.id))
  ) {
    throw new AttemptError("invalid", "برای تکمیل درس باید به همهٔ سؤال‌ها پاسخ بدهی.");
  }

  // Every submitted option must belong to the question it answers. Without
  // this, a foreign option id is stored as a meaningless answer and an unknown
  // id reaches the foreign key as a 500.
  const optionOwner = new Map<string, string>();
  for (const question of lesson.questions) {
    for (const option of question.options) {
      optionOwner.set(option.id, question.id);
    }
  }
  for (const answer of payload.answers) {
    if (!answer.optionId) continue;
    if (optionOwner.get(answer.optionId) !== answer.questionId) {
      throw new AttemptError("invalid", "گزینهٔ انتخابی برای این سؤال معتبر نیست.");
    }
  }

  const existing = await findExistingAttempt(
    userId,
    lessonId,
    payload.idempotencyKey,
  );
  if (existing) return existing;

  // A missing pet means the learner has not activated one yet, so no bond XP is
  // paid. The stage is derived from persisted activity before this attempt.
  const petBond = await getPetBond(userId, now);
  const petRaw = petBond?.bonus ?? 0;

  const scored = scoreAttempt(
    lesson.questions,
    payload.answers.map((answer) => ({
      questionId: answer.questionId,
      optionId: answer.optionId ?? null,
      textAnswer: answer.textAnswer ?? null,
    })),
  );

  const perAnswerById = new Map(scored.perAnswer.map((answer) => [answer.questionId, answer]));

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      // One transaction per learner at a time: the reads below and the final
      // XP write must see a stable state.
      await lockUserGamification(tx, userId);

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: {
          xp: true,
          level: true,
          currentStreak: true,
          longestStreak: true,
          lastActiveDay: true,
          streakGraceCards: true,
          timeZone: true,
        },
      });
      if (!user) throw new AttemptError("forbidden", "حساب کاربری پیدا نشد.");

      const previousBest = await tx.lessonAttempt.aggregate({
        where: { userId, lessonId, completedAt: { not: null } },
        _max: { score: true },
      });
      const previousBestCorrect = previousBest._max.score ?? 0;

      const evidenceBeforeRows = await tx.learningEvidence.findMany({
        where: { userId, lessonId },
        select: {
          kind: true,
          isCorrect: true,
          helpLevel: true,
          occurredAt: true,
        },
      });
      const masteryBefore = masteryFor(toMasteryRows(evidenceBeforeRows), now);

      // Streaks, the daily cap and the goal key follow the learner's own zone.
      const today = localDayStart(now, user.timeZone);
      const todayKey = localDayKey(now, user.timeZone);
      const dayStart = zonedDayStart(today, user.timeZone);
      const dayEnd = zonedDayStart(addDays(today, 1), user.timeZone);

      const dailyXp = await tx.xpEvent.aggregate({
        where: { userId, createdAt: { gte: dayStart, lt: dayEnd } },
        _sum: { amount: true },
      });
      const dailyXpBefore = dailyXp._sum.amount ?? 0;

      const xpResult = quizXp({
        correct: scored.score,
        total: scored.maxScore,
        alreadyCompleted: previousBest._max.score !== null,
        previousBestCorrect,
        dailyXpSoFar: dailyXpBefore,
      });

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
              confidence: answer.confidence ?? null,
              isCorrect: perAnswerById.get(answer.questionId)?.isCorrect ?? false,
            })),
          },
        },
        select: { id: true },
      });

      // Base learning evidence is additive and idempotent: it does not change
      // scoring, XP, streaks or pet behavior for the existing attempt pipeline.
      await recordEvidence(
        tx,
        payload.answers.map((answer) => ({
          userId,
          lessonId,
          questionId: answer.questionId,
          kind: "APPLY" as const,
          source: "QUIZ_ATTEMPT" as const,
          sourceId: attempt.id,
          eventKey: `quiz:${attempt.id}:${answer.questionId}`,
          isCorrect: perAnswerById.get(answer.questionId)?.isCorrect ?? false,
          helpLevel: "NONE" as const,
          occurredAt: now,
        })),
      );
      const masteryAfter = masteryFor(
        toMasteryRows([
          ...evidenceBeforeRows,
          ...payload.answers.map((answer) => ({
            kind: "APPLY" as const,
            isCorrect: perAnswerById.get(answer.questionId)?.isCorrect ?? false,
            helpLevel: "NONE" as const,
            occurredAt: now,
          })),
        ]),
        now,
      );
      const masteryFeedback = buildMasteryFeedback(masteryBefore, masteryAfter);

      if (xpResult.awarded > 0) {
        await tx.xpEvent.create({
          data: {
            userId,
            amount: xpResult.awarded,
            reason: XP_REASONS.lessonCompleted,
            sourceId: attempt.id,
            createdAt: now,
          },
        });
      }

      // `createMany` + skipDuplicates is the idempotent "first activity today"
      // check. Two concurrent first attempts cannot both win the insert.
      const createdDay = await tx.streakDay.createMany({
        data: [
          {
            userId,
            day: today,
            lessonsCompleted: 1,
            correctAnswers: scored.score,
            totalAnswers: scored.maxScore,
          },
        ],
        skipDuplicates: true,
      });
      const firstActivityToday = createdDay.count === 1;

      if (!firstActivityToday) {
        await tx.streakDay.update({
          where: { userId_day: { userId, day: today } },
          data: {
            lessonsCompleted: { increment: 1 },
            correctAnswers: { increment: scored.score },
            totalAnswers: { increment: scored.maxScore },
          },
        });
      }

      const dayRow = await tx.streakDay.findUniqueOrThrow({
        where: { userId_day: { userId, day: today } },
        select: {
          lessonsCompleted: true,
          totalAnswers: true,
          goalAwarded: true,
        },
      });

      const daily = dailyRewardXp({
        firstActivityToday,
        lastActiveDay: user.lastActiveDay,
        today,
        currentStreak: user.currentStreak,
        lessonsToday: dayRow.lessonsCompleted,
        answersToday: dayRow.totalAnswers,
        goalAwarded: dayRow.goalAwarded,
        dailyXpSoFar: dailyXpBefore + xpResult.awarded,
        graceCards: user.streakGraceCards,
      });

      const dailyEvents = [
        { reason: XP_REASONS.dailyActivity, amount: daily.activityXp },
        { reason: XP_REASONS.streakMilestone, amount: daily.streakBonusXp },
        { reason: XP_REASONS.dailyGoal, amount: daily.goalXp },
      ]
        .filter((event) => event.amount > 0)
        .map((event) => ({
          userId,
          amount: event.amount,
          reason: event.reason,
          sourceId: todayKey,
          createdAt: now,
        }));
      if (dailyEvents.length > 0) {
        // The unique (user, reason, sourceId) key makes this idempotent even if
        // an older build already paid one of these events.
        await tx.xpEvent.createMany({ data: dailyEvents, skipDuplicates: true });
      }

      if (daily.goalPaid) {
        await tx.streakDay.update({
          where: { userId_day: { userId, day: today } },
          data: { goalAwarded: true },
        });
      }

      // Quest progress and completion are written in this same transaction,
      // after the daily rewards, so the remaining cap is the real one and the
      // quest XP lands in the same `user.xp` update as the quiz XP.
      const quests = await applyAttemptToQuests(tx, {
        userId,
        lessonId,
        correctAnswers: scored.score,
        now,
        day: today,
        capRemaining:
          RULES.dailyXpCap - (dailyXpBefore + xpResult.awarded + daily.awarded),
      });

      // The pet bond is the first completed lesson of the local day, not merely
      // the first activity: a review or quest earlier in the day must not block
      // it. `createMany` + skipDuplicates claims the day atomically, so two
      // concurrent first lessons can never both be paid. It is also clamped by
      // whatever room the global daily cap still has.
      let petPaid = 0;
      let petRawReported = 0;
      if (petRaw > 0) {
        const alreadyClaimed = await tx.xpEvent.findFirst({
          where: { userId, reason: XP_REASONS.petBond, sourceId: todayKey },
          select: { id: true },
        });

        if (!alreadyClaimed) {
          const capRemaining = Math.max(
            0,
            RULES.dailyXpCap -
              (dailyXpBefore + xpResult.awarded + daily.awarded + quests.paidXp),
          );
          const candidate = Math.min(petRaw, capRemaining);
          petRawReported = petRaw;

          if (candidate > 0) {
            const claim = await tx.xpEvent.createMany({
              data: [
                {
                  userId,
                  amount: candidate,
                  reason: XP_REASONS.petBond,
                  sourceId: todayKey,
                  createdAt: now,
                },
              ],
              skipDuplicates: true,
            });
            if (claim.count === 1) petPaid = candidate;
          }
        }
      }

      const totalAwarded =
        xpResult.awarded + daily.awarded + quests.paidXp + petPaid;
      const totalXp = user.xp + totalAwarded;
      const level = levelFromXp(totalXp);

      if (firstActivityToday || totalAwarded > 0) {
        await tx.user.update({
          where: { id: userId },
          data: {
            xp: { increment: totalAwarded },
            level,
            ...(firstActivityToday
              ? {
                  currentStreak: daily.streak,
                  longestStreak: Math.max(user.longestStreak, daily.streak),
                  lastActiveDay: today,
                  streakGraceCards: daily.graceCards,
                }
              : {}),
          },
        });
      }

      await tx.enrollment.upsert({
        where: { userId_courseId: { userId, courseId: lesson.courseId } },
        create: { userId, courseId: lesson.courseId },
        update: {},
      });

      // Badge eligibility is evaluated here, after the XP and streak rows are
      // written, so the counters see this attempt. The award itself is
      // idempotent: the (userId, badgeId) unique key makes a replay a no-op.
      const badges = await awardEligibleBadges(tx, userId, {
        currentStreak: firstActivityToday ? daily.streak : user.currentStreak,
        level,
        now,
      });

      return {
        totalXp,
        level,
        previousLevel: user.level,
        previousBestCorrect,
        xpResult,
        attemptId: attempt.id,
        daily,
        badges,
        questsPaidXp: quests.paidXp,
        questsRawXp: quests.rawXp,
        questsCapped: quests.capped,
        quests: quests.completed,
        questProgress: quests.advanced,
        petRaw: petRawReported,
        petPaid,
        masteryFeedback,
      };
    }, { timeout: 15_000, maxWait: 10_000 });

    // Shared scrapbook memories are written after XP, streaks and quests have
    // committed. The event keys make replays idempotent, and a memory failure
    // is swallowed so it can never affect scoring, XP or access.
    await recordCompanionMemoriesBestEffort(userId, [
      companionLessonMemory({
        userId,
        attemptId: outcome.attemptId,
        lessonTitle: lesson.title,
        score: scored.score,
        maxScore: scored.maxScore,
        occurredAt: now,
      }),
      ...outcome.quests.map((quest) =>
        companionQuestMemory({
          questId: `${outcome.attemptId}:${quest.code}`,
          title: quest.title,
          occurredAt: now,
        }),
      ),
    ]);

    // Qualitative feedback runs after the attempt, XP and quests are committed.
    // A provider failure is swallowed by the feedback service, so it can never
    // roll back or block a scored attempt (S3-G).
    const feedbackByQuestion = new Map<string, StoredShortAnswerFeedback>();
    const shortAnswerQuestions = lesson.questions.filter(
      (question) => question.type === "SHORT_TEXT",
    );

    await Promise.all(
      shortAnswerQuestions.map(async (question) => {
        const submitted = payload.answers.find(
          (answer) => answer.questionId === question.id,
        );
        const feedbackContext = {
          questionPrompt: question.prompt,
          correctAnswers:
            question.acceptedAnswers.length > 0
              ? question.acceptedAnswers
              : (question.keyConcepts ?? [])
                  .map((concept) => concept.split("|")[0]?.trim() ?? "")
                  .filter((label) => label.length > 0),
          givenAnswer: submitted?.textAnswer?.trim() ?? "",
          isCorrect: perAnswerById.get(question.id)?.isCorrect ?? false,
          storedExplanation: question.explanation,
          learnerLevel: outcome.level,
        };
        let feedback: StoredShortAnswerFeedback;
        try {
          feedback = await generateShortAnswerFeedback(feedbackContext, {
            provider: input.feedbackProvider,
            userId,
            timeoutMs: input.feedbackTimeoutMs,
          });
        } catch {
          feedback = {
            ...buildShortAnswerFallback(feedbackContext),
            source: "fallback",
          };
        }

        feedbackByQuestion.set(question.id, feedback);

        // Persist for replays and for the quiz result after a reload. A failed
        // update only loses persistence; this response still shows the text.
        await prisma.attemptAnswer
          .updateMany({
            where: { attemptId: outcome.attemptId, questionId: question.id },
            data: { feedback },
          })
          .catch(() => undefined);
      }),
    );

    return {
      attemptId: outcome.attemptId,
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
          confidence: answer.confidence ?? null,
        })),
        feedbackByQuestion,
      ),
      xp: {
        awarded:
          outcome.xpResult.awarded +
          outcome.daily.awarded +
          outcome.questsPaidXp +
          outcome.petPaid,
        raw:
          outcome.xpResult.raw +
          outcome.daily.raw +
          outcome.questsRawXp +
          outcome.petRaw,
        capped:
          outcome.xpResult.capped ||
          outcome.daily.capped ||
          outcome.questsCapped ||
          outcome.petPaid < outcome.petRaw,
        total: outcome.totalXp,
        level: outcome.level,
        levelUp: outcome.level > outcome.previousLevel,
        previousBest: outcome.previousBestCorrect,
        best: Math.max(outcome.previousBestCorrect, scored.score),
        improved: scored.score > outcome.previousBestCorrect,
        daily: {
          awarded: outcome.daily.awarded,
          activity: outcome.daily.activityXp,
          streakBonus: outcome.daily.streakBonusXp,
          goal: outcome.daily.goalXp,
          streak: outcome.daily.streak,
          goalCompleted: outcome.daily.goalPaid,
          graceUsed: outcome.daily.graceUsed,
          graceEarned: outcome.daily.graceEarned,
          graceCards: outcome.daily.graceCards,
        },
      },
      pet: petBond
        ? {
            name: petBond.name,
            species: petBond.species,
            stage: petBond.stage,
            bonus: petBond.bonus,
            paid: outcome.petPaid,
          }
        : null,
      badges: outcome.badges,
      quests: outcome.quests,
      questProgress: outcome.questProgress,
      mastery: outcome.masteryFeedback,
      calibration: calibrationFor(
        payload.answers.map((answer) => ({
          isCorrect: perAnswerById.get(answer.questionId)?.isCorrect ?? false,
          confidence: answer.confidence ?? null,
        })),
      ),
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
