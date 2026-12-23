import "server-only";
import type { Prisma } from "@prisma/client";
import {
  CASE_MAX_ACTIVE,
  CASE_XP,
  caseActiveKey,
  caseDelayDueAt,
  effectiveCaseStatus,
  helpLevelForAttempt,
  nextStatusAfterCause,
  nextStatusAfterCorrection,
  nextStatusAfterVerification,
  type CaseStageValue,
  type CaseStatusValue,
  type VerificationKindValue,
} from "@/domain/learning/cases";
import { isFeatureEnabled } from "@/lib/features";
import { prisma } from "@/lib/prisma";
import { XP_REASONS, levelFromXp } from "@/domain/gamification/rules";
import { getReviewCandidateIds } from "@/server/db/review";
import { lockUserGamification } from "@/server/db/locks";
import {
  getCaseDetail,
  type CaseDetail,
} from "@/server/db/cases";
import { resolveCaseStage, type CaseQuestionData } from "@/server/services/case-stage";
import { recordEvidence } from "@/server/services/evidence";
import { awardXp } from "@/server/services/xp";
import { companionCaseClosedMemory } from "@/domain/companion";
import { recordCompanionMemoriesBestEffort } from "@/server/services/companion-memories";

export type CaseErrorCode =
  | "invalid"
  | "not_found"
  | "forbidden"
  | "conflict"
  | "disabled";

export class CaseError extends Error {
  constructor(
    public readonly code: CaseErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "CaseError";
  }
}

export type CaseStepOutcome = {
  caseId: string;
  stage: CaseStageValue;
  attempt: number;
  isCorrect: boolean;
  correctText: string | null;
  correctOptionId: string | null;
  explanation: string | null;
  misconception: string | null;
  takeaway: string | null;
  verificationKind: VerificationKindValue | null;
  /** Effective status after this step. */
  status: CaseStatusValue;
  dueAt: string | null;
  closed: boolean;
  rawXp: number;
  paidXp: number;
  capped: boolean;
  rewardAlreadyClaimed: boolean;
};

export type CaseStepResponse = {
  duplicate: boolean;
  outcome: CaseStepOutcome;
  caseDetail: CaseDetail | null;
};

function ensureEnabled(): void {
  if (!isFeatureEnabled("caseFiles")) {
    throw new CaseError("disabled", "این بخش در حال حاضر فعال نیست.");
  }
}

function toQuestionData(
  row: {
    id: string;
    lessonId: string;
    type: "SINGLE_CHOICE" | "TRUE_FALSE" | "FILL_BLANK" | "SHORT_TEXT";
    prompt: string;
    explanation: string | null;
    takeaway: string | null;
    misconception: string | null;
    variant: number;
    order: number;
    options: {
      id: string;
      text: string;
      isCorrect: boolean;
      order: number;
    }[];
  },
): CaseQuestionData {
  return {
    id: row.id,
    lessonId: row.lessonId,
    type: row.type,
    prompt: row.prompt,
    explanation: row.explanation,
    takeaway: row.takeaway,
    misconception: row.misconception,
    variant: row.variant,
    order: row.order,
    options: row.options.map((option) => ({
      id: option.id,
      text: option.text,
      isCorrect: option.isCorrect,
      order: option.order,
    })),
  };
}

const questionInclude = {
  options: { orderBy: { order: "asc" as const } },
} satisfies Prisma.QuestionInclude;

/**
 * Turns a recent mistake (from the same 14-day review candidate pool) into a
 * closed case. The case stays completable even after the original mistake
 * leaves the 14-day window; only creation checks that window.
 */
export async function createCase(input: {
  userId: string;
  questionId: string;
  now?: Date;
}): Promise<CaseDetail> {
  ensureEnabled();
  const now = input.now ?? new Date();
  const questionId = input.questionId.trim();
  if (!questionId) {
    throw new CaseError("invalid", "سؤال پرونده معتبر نیست.");
  }

  const created = await prisma.$transaction(
    async (tx) => {
      await lockUserGamification(tx, input.userId);

      const candidates = await getReviewCandidateIds(input.userId, now, tx);
      if (!candidates.eligibleIds.includes(questionId)) {
        throw new CaseError(
          "invalid",
          "این سؤال در اشتباه‌های ۱۴ روز اخیر تو نیست. فقط اشتباه‌های تازه پرونده می‌شوند.",
        );
      }

      const question = await tx.question.findUnique({
        where: { id: questionId },
        include: questionInclude,
      });
      if (
        !question ||
        question.type === "SHORT_TEXT" ||
    question.type === "FILL_BLANK" ||
        question.options.length < 2
      ) {
        throw new CaseError(
          "invalid",
          "برای این سؤال نمی‌توان پروندهٔ گزینه‌ای ساخت.",
        );
      }

      const activeRows = await tx.caseFile.findMany({
        where: { userId: input.userId, status: { not: "CLOSED" } },
        select: { questionId: true },
      });
      if (activeRows.some((row) => row.questionId === questionId)) {
        throw new CaseError(
          "conflict",
          "برای این سؤال از قبل یک پروندهٔ فعال داری؛ همان را کامل کن.",
        );
      }
      if (activeRows.length >= CASE_MAX_ACTIVE) {
        throw new CaseError(
          "conflict",
          `حداکثر ${CASE_MAX_ACTIVE} پروندهٔ فعال هم‌زمان داری. اول یکی را ببند.`,
        );
      }

      const row = await tx.caseFile.create({
        data: {
          userId: input.userId,
          lessonId: question.lessonId,
          questionId,
          status: "CAUSE",
          activeKey: caseActiveKey(input.userId, questionId),
          openedAt: now,
          createdAt: now,
        },
        select: { id: true },
      });
      return row;
    },
    { timeout: 15_000, maxWait: 10_000 },
  );

  const detail = await getCaseDetail(input.userId, created.id, now);
  if (!detail) throw new CaseError("not_found", "پرونده ساخته نشد.");
  return detail;
}

/**
 * Submits one answer for the current stage. The whole transition — answer row,
 * evidence, case state, reward claim, XP ledger and user XP — commits in one
 * transaction under the learner's gamification lock.
 */
export async function submitCaseStep(input: {
  userId: string;
  caseId: string;
  payload:
    | { stage: "CAUSE"; requestId: string; selectedKey: string }
    | { stage: "CORRECTION" | "VERIFICATION"; requestId: string; optionId: string };
  now?: Date;
}): Promise<CaseStepResponse> {
  ensureEnabled();
  const now = input.now ?? new Date();
  const { userId, caseId, payload } = input;

  const result = await prisma.$transaction(
    async (tx) => {
      await lockUserGamification(tx, userId);

      const caseRow = await tx.caseFile.findUnique({
        where: { id: caseId },
        include: {
          question: { include: questionInclude },
          answers: { orderBy: [{ createdAt: "asc" }, { attempt: "asc" }] },
          rewardClaim: true,
        },
      });
      if (!caseRow || caseRow.userId !== userId) {
        throw new CaseError("not_found", "پرونده پیدا نشد.");
      }

      // Network retries replay the stored result for the same request key.
      const retried = caseRow.answers.find(
        (answer) => answer.requestKey === payload.requestId,
      );
      if (retried) {
        const sameSelection =
          retried.stage === payload.stage &&
          retried.selectedKey ===
            (payload.stage === "CAUSE" ? payload.selectedKey : null) &&
          retried.selectedOptionId ===
            (payload.stage === "CAUSE" ? null : payload.optionId);
        if (!sameSelection) {
          throw new CaseError(
            "invalid",
            "کلید درخواست قبلاً برای پاسخ دیگری استفاده شده است.",
          );
        }
        const stored = retried.result as unknown as CaseStepOutcome | null;
        if (!stored) {
          throw new CaseError(
            "invalid",
            "نتیجهٔ این درخواست در دسترس نیست؛ صفحه را تازه کن.",
          );
        }
        return { outcome: stored, duplicate: true };
      }

      if (caseRow.status === "CLOSED") {
        throw new CaseError("invalid", "این پرونده بسته شده و قابل تغییر نیست.");
      }

      const effective = effectiveCaseStatus(caseRow.status, caseRow.dueAt, now);
      if (effective === "CLOSED") {
        throw new CaseError("invalid", "این پرونده بسته شده و قابل تغییر نیست.");
      }
      if (effective === "WAITING") {
        throw new CaseError(
          "invalid",
          "مرحلهٔ تأیید این پرونده هنوز نرسیده است. بعد از تاریخ موعد برگرد.",
        );
      }
      if (payload.stage !== effective) {
        throw new CaseError(
          "invalid",
          "ترتیب مراحل پرونده رعایت نشده است؛ مرحلهٔ فعلی را پاسخ بده.",
        );
      }

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { xp: true, level: true, timeZone: true },
      });
      if (!user) throw new CaseError("forbidden", "حساب کاربری پیدا نشد.");

      const lessonQuestions =
        payload.stage === "CAUSE"
          ? []
          : (
              await tx.question.findMany({
                where: { lessonId: caseRow.lessonId },
                orderBy: [{ variant: "asc" }, { order: "asc" }],
                include: questionInclude,
              })
            ).map(toQuestionData);

      const original = toQuestionData(caseRow.question);
      const stageAttempt =
        caseRow.answers.filter((answer) => answer.stage === payload.stage).length + 1;

      const resolved = resolveCaseStage({
        stage: payload.stage,
        caseId: caseRow.id,
        original,
        lessonQuestions,
        peerMisconceptions: lessonQuestions
          .filter((question) => question.id !== original.id)
          .map((question) => question.misconception),
        attempt: stageAttempt,
      });

      let isCorrect = false;
      let selectedOptionId: string | null = null;
      let selectedKey: string | null = null;
      let correctOptionId: string | null = null;
      let correctText: string | null = null;
      let explanation: string | null = null;
      let misconception: string | null = null;
      let takeaway: string | null = null;

      if (payload.stage === "CAUSE") {
        const chosen = resolved.view.options.find(
          (option) => option.key === payload.selectedKey,
        );
        if (!chosen) {
          throw new CaseError("invalid", "گزینهٔ مرحلهٔ علت معتبر نیست.");
        }
        isCorrect = chosen.text === resolved.causeCorrectText;
        selectedKey = payload.selectedKey;
        correctText = resolved.causeCorrectText;
        explanation = original.explanation;
        misconception = original.misconception;
        takeaway = original.takeaway;
      } else {
        const chosen = resolved.question.options.find(
          (option) => option.id === payload.optionId,
        );
        if (!chosen) {
          throw new CaseError(
            "invalid",
            "این گزینه متعلق به سؤال فعلی این مرحله نیست.",
          );
        }
        const correctOption = resolved.question.options.find(
          (option) => option.isCorrect,
        );
        isCorrect = chosen.isCorrect;
        selectedOptionId = chosen.id;
        correctOptionId = correctOption?.id ?? null;
        correctText = correctOption?.text ?? null;
        explanation = resolved.question.explanation;
        misconception = resolved.question.misconception;
        takeaway = resolved.question.takeaway;
      }

      // Persist the real response first; the evidence key is tied to its id so
      // retries can never duplicate evidence while genuine attempts can add rows.
      const createdAnswer = await tx.caseFileAnswer.create({
        data: {
          caseId: caseRow.id,
          stage: payload.stage,
          attempt: stageAttempt,
          requestKey: payload.requestId,
          questionId: resolved.question.id,
          selectedKey,
          selectedOptionId,
          isCorrect,
          createdAt: now,
        },
        select: { id: true },
      });

      const evidenceKind =
        payload.stage === "CAUSE"
          ? ("DIAGNOSE" as const)
          : payload.stage === "CORRECTION"
            ? ("APPLY" as const)
            : ("DELAYED" as const);

      await recordEvidence(tx, [
        {
          userId,
          lessonId: caseRow.lessonId,
          questionId: resolved.question.id,
          kind: evidenceKind,
          source:
            payload.stage === "CAUSE"
              ? "CASE_CAUSE"
              : payload.stage === "CORRECTION"
                ? "CASE_CORRECTION"
                : "CASE_VERIFICATION",
          sourceId: createdAnswer.id,
          eventKey: `case:${createdAnswer.id}`,
          isCorrect,
          helpLevel: helpLevelForAttempt(stageAttempt),
          verificationKind:
            payload.stage === "VERIFICATION"
              ? resolved.verificationKind
              : null,
          occurredAt: now,
        },
      ]);

      let nextStatus: CaseStatusValue;
      let nextDueAt: Date | null = caseRow.dueAt;
      let closedAt: Date | null = caseRow.closedAt;
      let paidXp = caseRow.paidXp;
      let rawXp = 0;
      let capped = false;
      let rewardAlreadyClaimed = false;

      if (payload.stage === "CAUSE") {
        nextStatus = nextStatusAfterCause(isCorrect);
        nextDueAt = null;
      } else if (payload.stage === "CORRECTION") {
        nextStatus = nextStatusAfterCorrection(isCorrect);
        nextDueAt = isCorrect ? caseDelayDueAt(now, user.timeZone) : null;
      } else {
        nextStatus = nextStatusAfterVerification(isCorrect);
        if (isCorrect) {
          closedAt = now;
          nextDueAt = null;
          const existingClaim = await tx.caseRewardClaim.findUnique({
            where: {
              userId_questionId: { userId, questionId: caseRow.questionId },
            },
            select: { id: true, paidXp: true, rawXp: true, capped: true },
          });
          if (existingClaim) {
            rewardAlreadyClaimed = true;
            paidXp = 0;
            rawXp = 0;
          } else {
            const award = await awardXp(tx, {
              userId,
              reason: XP_REASONS.caseClosed,
              sourceId: caseRow.questionId,
              rawAmount: CASE_XP.closed,
              now,
              timeZone: user.timeZone,
            });
            const claim = await tx.caseRewardClaim.create({
              data: {
                userId,
                questionId: caseRow.questionId,
                caseId: caseRow.id,
                rawXp: award.raw,
                paidXp: award.paid,
                capped: award.capped,
                createdAt: now,
              },
              select: { rawXp: true, paidXp: true, capped: true },
            });
            rawXp = claim.rawXp;
            paidXp = claim.paidXp;
            capped = claim.capped;
            if (claim.paidXp > 0) {
              const totalXp = user.xp + claim.paidXp;
              await tx.user.update({
                where: { id: userId },
                data: {
                  xp: { increment: claim.paidXp },
                  level: levelFromXp(totalXp),
                },
              });
            }
          }
        } else {
          // Failed verification returns the case to correction with a fresh
          // delayed-verification schedule after the next correct correction.
          nextDueAt = null;
        }
      }

      const closes = nextStatus === "CLOSED";
      const effectiveAfter = effectiveCaseStatus(nextStatus, nextDueAt, now);

      await tx.caseFile.update({
        where: { id: caseRow.id },
        data: {
          status: nextStatus,
          dueAt: nextDueAt,
          activeKey: closes ? null : caseRow.activeKey ?? caseActiveKey(userId, caseRow.questionId),
          closedAt: closes ? closedAt : null,
          paidXp: closes ? paidXp : caseRow.paidXp,
        },
      });

      const outcome: CaseStepOutcome = {
        caseId: caseRow.id,
        stage: payload.stage,
        attempt: stageAttempt,
        isCorrect,
        correctText,
        correctOptionId,
        explanation,
        misconception,
        takeaway,
        verificationKind:
          payload.stage === "VERIFICATION" ? resolved.verificationKind : null,
        status: effectiveAfter,
        dueAt: nextDueAt?.toISOString() ?? null,
        closed: closes,
        rawXp,
        paidXp: closes ? paidXp : 0,
        capped,
        rewardAlreadyClaimed,
      };

      await tx.caseFileAnswer.update({
        where: { id: createdAnswer.id },
        data: { result: outcome as unknown as Prisma.InputJsonValue },
      });

      return { outcome, duplicate: false, questionPrompt: caseRow.question.prompt ?? "" };
    },
    { timeout: 15_000, maxWait: 10_000 },
  );

  if (result.outcome.closed) {
    await recordCompanionMemoriesBestEffort(userId, [
      companionCaseClosedMemory({
        caseId: result.outcome.caseId,
        prompt: result.questionPrompt ?? "",
        occurredAt: now,
      }),
    ]);
  }

  const detail = await getCaseDetail(userId, caseId, now);
  return {
    duplicate: result.duplicate,
    outcome: result.outcome,
    caseDetail: detail,
  };
}
