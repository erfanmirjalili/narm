import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  CASE_HISTORY_LIMIT,
  CASE_MAX_ACTIVE,
  CASE_XP,
  effectiveCaseStatus,
  type CaseStageValue,
  type CaseStatusValue,
} from "@/domain/learning/cases";
import {
  MASTERY_LABEL,
  masteryByLesson,
  MASTERY_WINDOW_DAYS,
  type MasteryStatus,
  type MasterySummary,
} from "@/domain/learning/mastery";
import { getReviewCandidateIds } from "@/server/db/review";
import {
  resolveCaseStage,
  type CaseQuestionData,
  type CaseStageView,
} from "@/server/services/case-stage";

const DAY_MS = 24 * 60 * 60 * 1000;

const caseInclude = {
  question: {
    include: {
      options: { orderBy: { order: "asc" as const } },
      lesson: {
        select: {
          id: true,
          title: true,
          slug: true,
          course: { select: { slug: true, status: true } },
        },
      },
    },
  },
  answers: {
    orderBy: [{ createdAt: "asc" as const }, { attempt: "asc" as const }],
    select: {
      stage: true,
      attempt: true,
      isCorrect: true,
      createdAt: true,
      questionId: true,
      selectedKey: true,
      selectedOptionId: true,
    },
  },
  rewardClaim: {
    select: { rawXp: true, paidXp: true, capped: true, createdAt: true },
  },
} satisfies Prisma.CaseFileInclude;

type CaseRow = Prisma.CaseFileGetPayload<{ include: typeof caseInclude }>;

export type CaseQuestionSummary = {
  id: string;
  prompt: string;
  lessonId: string;
  lessonTitle: string;
  lessonSlug: string;
  courseSlug: string;
};

export type CaseMasteryView = {
  status: MasteryStatus;
  label: string;
  score: number;
  evidenceCount: number;
  delayedCorrect: number;
};

export type CaseCard = {
  id: string;
  effectiveStatus: CaseStatusValue;
  storedStatus: CaseStatusValue;
  dueAt: string | null;
  openedAt: string;
  closedAt: string | null;
  paidXp: number;
  question: CaseQuestionSummary;
  mastery: CaseMasteryView | null;
};

export type CaseAnswerSummary = {
  stage: CaseStageValue;
  attempt: number;
  isCorrect: boolean;
  createdAt: string;
};

export type CaseRewardView = {
  nominal: number;
  rawXp: number;
  paidXp: number;
  capped: boolean;
  claimedAt: string;
  /** True when this question's lifetime claim belongs to an earlier case. */
  alreadyClaimed: boolean;
};

export type CaseDetail = CaseCard & {
  stage: CaseStageView | null;
  answers: CaseAnswerSummary[];
  reward: CaseRewardView | null;
};

export type EligibleCaseQuestion = {
  id: string;
  prompt: string;
  lessonTitle: string;
  lessonSlug: string;
  courseSlug: string;
  rewardAlreadyClaimed: boolean;
};

export type CasesPageData = {
  active: CaseCard[];
  closed: CaseCard[];
  candidates: EligibleCaseQuestion[];
  activeCount: number;
  maxActive: number;
  readyCount: number;
  correctionCount: number;
  causeCount: number;
  waitingCount: number;
  canCreate: boolean;
};

export type CasesSummary = {
  activeCount: number;
  maxActive: number;
  readyCount: number;
  correctionCount: number;
  causeCount: number;
  waitingCount: number;
  primaryCaseId: string | null;
  primaryStatus: CaseStatusValue | null;
};

const ACTIVE_PRIORITY: Record<CaseStatusValue, number> = {
  VERIFICATION: 0,
  CORRECTION: 1,
  CAUSE: 2,
  WAITING: 3,
  CLOSED: 4,
};

function toMasteryView(summary: MasterySummary): CaseMasteryView {
  return {
    status: summary.status,
    label: MASTERY_LABEL[summary.status],
    score: summary.score,
    evidenceCount: summary.evidenceCount,
    delayedCorrect: summary.delayedCorrect,
  };
}

function toQuestionSummary(row: CaseRow): CaseQuestionSummary {
  return {
    id: row.question.id,
    prompt: row.question.prompt,
    lessonId: row.lessonId,
    lessonTitle: row.question.lesson.title,
    lessonSlug: row.question.lesson.slug,
    courseSlug: row.question.lesson.course.slug,
  };
}

function toQuestionData(
  row: CaseRow["question"],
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

function toCard(
  row: CaseRow,
  now: Date,
  mastery: CaseMasteryView | null = null,
): CaseCard {
  const effectiveStatus = effectiveCaseStatus(row.status, row.dueAt, now);
  return {
    id: row.id,
    effectiveStatus,
    storedStatus: row.status,
    dueAt: row.dueAt?.toISOString() ?? null,
    openedAt: row.openedAt.toISOString(),
    closedAt: row.closedAt?.toISOString() ?? null,
    paidXp: row.paidXp,
    question: toQuestionSummary(row),
    mastery,
  };
}

function attemptNumberFor(row: CaseRow, stage: CaseStageValue): number {
  return row.answers.filter((answer) => answer.stage === stage).length + 1;
}

function sortActiveCards(a: CaseCard, b: CaseCard): number {
  const priority =
    ACTIVE_PRIORITY[a.effectiveStatus] - ACTIVE_PRIORITY[b.effectiveStatus];
  if (priority !== 0) return priority;
  if (a.effectiveStatus === "WAITING" && b.effectiveStatus === "WAITING") {
    const aDue = a.dueAt ? new Date(a.dueAt).getTime() : Number.MAX_SAFE_INTEGER;
    const bDue = b.dueAt ? new Date(b.dueAt).getTime() : Number.MAX_SAFE_INTEGER;
    if (aDue !== bDue) return aDue - bDue;
  }
  return new Date(a.openedAt).getTime() - new Date(b.openedAt).getTime();
}

async function loadLessonData(lessonId: string) {
  const rows = await prisma.question.findMany({
    where: { lessonId },
    orderBy: [{ variant: "asc" }, { order: "asc" }],
    include: { options: { orderBy: { order: "asc" } } },
  });
  return rows.map((row) => ({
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
  })) satisfies CaseQuestionData[];
}

async function loadLessonMastery(
  userId: string,
  lessonIds: string[],
  now: Date,
): Promise<Map<string, CaseMasteryView>> {
  if (lessonIds.length === 0) return new Map();
  const cutoff = new Date(now.getTime() - MASTERY_WINDOW_DAYS * DAY_MS);
  const rows = await prisma.learningEvidence.findMany({
    where: {
      userId,
      lessonId: { in: lessonIds },
      occurredAt: { gte: cutoff, lte: now },
    },
    select: {
      lessonId: true,
      kind: true,
      isCorrect: true,
      helpLevel: true,
      occurredAt: true,
    },
  });
  const grouped = masteryByLesson(
    rows.map((row) => ({
      lessonId: row.lessonId,
      kind: row.kind,
      isCorrect: row.isCorrect,
      helpLevel: row.helpLevel,
      occurredAt: row.occurredAt,
    })),
    now,
  );
  const result = new Map<string, CaseMasteryView>();
  for (const [lessonId, summary] of grouped) {
    result.set(lessonId, toMasteryView(summary));
  }
  return result;
}

/** Full case view used by the cases page runner and step API responses. */
export async function getCaseDetail(
  userId: string,
  caseId: string,
  now = new Date(),
): Promise<CaseDetail | null> {
  const row = await prisma.caseFile.findFirst({
    where: { id: caseId, userId },
    include: caseInclude,
  });
  if (!row) return null;

  const lessonQuestions =
    row.status === "CLOSED" ? [] : await loadLessonData(row.lessonId);
  const original =
    lessonQuestions.find((question) => question.id === row.questionId) ??
    toQuestionData(row.question);

  const effectiveStatus = effectiveCaseStatus(row.status, row.dueAt, now);
  let stage: CaseStageView | null = null;

  if (
    effectiveStatus === "CAUSE" ||
    effectiveStatus === "CORRECTION" ||
    effectiveStatus === "VERIFICATION"
  ) {
    const stageName: CaseStageValue = effectiveStatus;
    const peerMisconceptions = lessonQuestions
      .filter((question) => question.id !== original.id)
      .map((question) => question.misconception);
    stage = resolveCaseStage({
      stage: stageName,
      caseId: row.id,
      original,
      lessonQuestions,
      peerMisconceptions: peerMisconceptions.length > 0 ? peerMisconceptions : undefined,
      attempt: attemptNumberFor(row, stageName),
    }).view;
  }

  const masteryMap =
    row.status === "CLOSED"
      ? await loadLessonMastery(userId, [row.lessonId], now)
      : new Map<string, CaseMasteryView>();
  const mastery = masteryMap.get(row.lessonId) ?? null;

  const otherClaim =
    row.status === "CLOSED" && !row.rewardClaim
      ? await prisma.caseRewardClaim.findUnique({
          where: { userId_questionId: { userId, questionId: row.questionId } },
          select: { createdAt: true },
        })
      : null;

  return {
    ...toCard(row, now, mastery),
    effectiveStatus,
    stage,
    answers: row.answers.map((answer) => ({
      stage: answer.stage,
      attempt: answer.attempt,
      isCorrect: answer.isCorrect,
      createdAt: answer.createdAt.toISOString(),
    })),
    reward: row.rewardClaim
      ? {
          nominal: CASE_XP.closed,
          rawXp: row.rewardClaim.rawXp,
          paidXp: row.rewardClaim.paidXp,
          capped: row.rewardClaim.capped,
          claimedAt: row.rewardClaim.createdAt.toISOString(),
          alreadyClaimed: false,
        }
      : otherClaim
        ? {
            nominal: CASE_XP.closed,
            rawXp: 0,
            paidXp: 0,
            capped: false,
            claimedAt: otherClaim.createdAt.toISOString(),
            alreadyClaimed: true,
          }
        : null,
  };
}

/** Read model for `/cases`: active cases, recent closures and eligible mistakes. */
export async function getCasesPageData(
  userId: string,
  now = new Date(),
  focusQuestionId?: string | null,
): Promise<CasesPageData> {
  const [activeRows, closedRows] = await Promise.all([
    prisma.caseFile.findMany({
      where: { userId, status: { not: "CLOSED" } },
      include: caseInclude,
      orderBy: { openedAt: "asc" },
    }),
    prisma.caseFile.findMany({
      where: { userId, status: "CLOSED" },
      include: caseInclude,
      orderBy: { closedAt: "desc" },
      take: CASE_HISTORY_LIMIT,
    }),
  ]);

  const active = activeRows.map((row) => toCard(row, now)).sort(sortActiveCards);
  const closedLessonIds = [...new Set(closedRows.map((row) => row.lessonId))];
  const closedMastery = await loadLessonMastery(userId, closedLessonIds, now);
  const closed = closedRows.map((row) =>
    toCard(row, now, closedMastery.get(row.lessonId) ?? null),
  );

  const counts = {
    readyCount: active.filter((row) => row.effectiveStatus === "VERIFICATION").length,
    correctionCount: active.filter((row) => row.effectiveStatus === "CORRECTION").length,
    causeCount: active.filter((row) => row.effectiveStatus === "CAUSE").length,
    waitingCount: active.filter((row) => row.effectiveStatus === "WAITING").length,
  };

  const activeQuestionIds = new Set(active.map((row) => row.question.id));
  const candidatesResult = await getReviewCandidateIds(userId, now);
  const eligibleIds = candidatesResult.eligibleIds.filter(
    (id) => !activeQuestionIds.has(id),
  );

  const questionRows =
    eligibleIds.length > 0
      ? await prisma.question.findMany({
          where: {
            id: { in: eligibleIds },
            lesson: { course: { status: "PUBLISHED" } },
          },
          include: {
            options: { select: { id: true } },
            lesson: {
              select: {
                title: true,
                slug: true,
                course: { select: { slug: true } },
              },
            },
          },
        })
      : [];
  const byId = new Map(questionRows.map((row) => [row.id, row]));

  const orderedEligible = eligibleIds.filter((id) => {
    const row = byId.get(id);
    return Boolean(
    row &&
      row.type !== "SHORT_TEXT" &&
      row.type !== "FILL_BLANK" &&
      row.options.length >= 2,
  );
  });

  const selectedIds = new Set(orderedEligible.slice(0, 8));
  if (focusQuestionId && orderedEligible.includes(focusQuestionId)) {
    selectedIds.add(focusQuestionId);
  }
  const finalIds = [
    ...(focusQuestionId && selectedIds.has(focusQuestionId) ? [focusQuestionId] : []),
    ...orderedEligible.filter(
      (id) => selectedIds.has(id) && id !== focusQuestionId,
    ),
  ];

  const claims =
    finalIds.length > 0
      ? await prisma.caseRewardClaim.findMany({
          where: { userId, questionId: { in: finalIds } },
          select: { questionId: true },
        })
      : [];
  const claimedQuestions = new Set(claims.map((claim) => claim.questionId));

  const candidates: EligibleCaseQuestion[] = finalIds.flatMap((id) => {
    const row = byId.get(id);
    if (!row) return [];
    return [
      {
        id: row.id,
        prompt: row.prompt,
        lessonTitle: row.lesson.title,
        lessonSlug: row.lesson.slug,
        courseSlug: row.lesson.course.slug,
        rewardAlreadyClaimed: claimedQuestions.has(id),
      },
    ];
  });

  return {
    active,
    closed,
    candidates,
    activeCount: active.length,
    maxActive: CASE_MAX_ACTIVE,
    ...counts,
    canCreate: active.length < CASE_MAX_ACTIVE,
  };
}

/** Lightweight dashboard summary; no question rows or options are loaded. */
export async function getCasesSummary(
  userId: string,
  now = new Date(),
): Promise<CasesSummary> {
  const rows = await prisma.caseFile.findMany({
    where: { userId, status: { not: "CLOSED" } },
    select: { id: true, status: true, dueAt: true, openedAt: true },
    orderBy: { openedAt: "asc" },
  });

  const mapped = rows
    .map((row) => ({
      id: row.id,
      status: effectiveCaseStatus(row.status, row.dueAt, now),
      dueAt: row.dueAt,
      openedAt: row.openedAt,
    }))
    .sort((a, b) => {
      const priority = ACTIVE_PRIORITY[a.status] - ACTIVE_PRIORITY[b.status];
      if (priority !== 0) return priority;
      const aDue = a.dueAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
      const bDue = b.dueAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
      return aDue - bDue || a.openedAt.getTime() - b.openedAt.getTime();
    });

  const primary = mapped[0] ?? null;
  return {
    activeCount: rows.length,
    maxActive: CASE_MAX_ACTIVE,
    readyCount: mapped.filter((row) => row.status === "VERIFICATION").length,
    correctionCount: mapped.filter((row) => row.status === "CORRECTION").length,
    causeCount: mapped.filter((row) => row.status === "CAUSE").length,
    waitingCount: mapped.filter((row) => row.status === "WAITING").length,
    primaryCaseId: primary?.id ?? null,
    primaryStatus: primary?.status ?? null,
  };
}
