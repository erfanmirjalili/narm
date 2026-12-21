/**
 * Closed-case rules shared by the API, services and UI.
 *
 * The case state machine is explicit:
 *
 *   CAUSE -> CORRECTION -> WAITING -> (VERIFICATION when due) -> CLOSED
 *                              ^          |
 *                              +----------+  wrong verification
 *
 * WAITING becomes effectively VERIFICATION when `dueAt` passes, so no cron
 * job is needed. All transitions are server-enforced; this module only holds
 * pure, deterministic helpers and constants.
 */

import { addDays, localDayStart, zonedDayStart } from "@/domain/local-day";
import { hashSeed } from "@/domain/pet";

export const CASE_XP = {
  /** Nominal reward for closing a case; paid at most once per question. */
  closed: 12,
} as const;

/** Local calendar days between a correct correction and verification. */
export const CASE_DELAY_DAYS = 2;
/** Maximum active (not yet closed) cases per learner. */
export const CASE_MAX_ACTIVE = 3;
/** Recently closed cases shown on the cases page and dashboard. */
export const CASE_HISTORY_LIMIT = 5;

export type CaseStatusValue =
  | "CAUSE"
  | "CORRECTION"
  | "WAITING"
  | "VERIFICATION"
  | "CLOSED";

export type CaseStageValue = "CAUSE" | "CORRECTION" | "VERIFICATION";

/** Type of delayed confirmation used in a case's evidence row. */
export type VerificationKindValue = "TRANSFER" | "RECALL";

export const CASE_CAUSE_KEYS = ["a", "b", "c"] as const;
export type CaseCauseKey = (typeof CASE_CAUSE_KEYS)[number];

export const CASE_CAUSE_GENERIC_DISTRACTORS = [
  "صورت سؤال را اشتباه خواندم و گزینه‌ها را جابه‌جا دیدم.",
  "زمان کافی نداشتم و بدون بررسی پاسخ دادم.",
  "برای پاسخ‌دادن عجله کردم و نتیجه را حدس زدم.",
] as const;

/**
 * Effective status at `now`. Stored WAITING rows whose due time has arrived are
 * presented as VERIFICATION; every other status is returned unchanged.
 */
export function effectiveCaseStatus(
  status: CaseStatusValue,
  dueAt: Date | null | undefined,
  now: Date,
): CaseStatusValue {
  if (status === "WAITING" || status === "VERIFICATION") {
    if (dueAt && now.getTime() >= dueAt.getTime()) return "VERIFICATION";
    return "WAITING";
  }
  return status;
}

export function isCaseActive(status: CaseStatusValue): boolean {
  return status !== "CLOSED";
}

/** One active case per learner and original question. */
export function caseActiveKey(userId: string, questionId: string): string {
  return `${userId}:${questionId}`;
}

/**
 * Due instant for delayed verification: local 00:00 of the calendar day two
 * local days after `now`, stored as a UTC instant. This is calendar-day based,
 * not `now + 48h`. The result is fixed at scheduling time, so a later timezone
 * change cannot make an already scheduled case due earlier.
 */
export function caseDelayDueAt(
  now: Date,
  timeZone: string,
): Date {
  const todayMarker = localDayStart(now, timeZone);
  const dueMarker = addDays(todayMarker, CASE_DELAY_DAYS);
  return zonedDayStart(dueMarker, timeZone);
}

export function nextStatusAfterCause(isCorrect: boolean): CaseStatusValue {
  return isCorrect ? "CORRECTION" : "CAUSE";
}

export function nextStatusAfterCorrection(isCorrect: boolean): CaseStatusValue {
  return isCorrect ? "WAITING" : "CORRECTION";
}

export function nextStatusAfterVerification(isCorrect: boolean): CaseStatusValue {
  return isCorrect ? "CLOSED" : "CORRECTION";
}

/** Evidence help level for repeated attempts inside one stage. */
export function helpLevelForAttempt(attempt: number): "NONE" | "HINT" {
  return attempt <= 1 ? "NONE" : "HINT";
}

export type StageQuestion = {
  id: string;
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | "FILL_BLANK" | "SHORT_TEXT";
  order: number;
  options: readonly { id: string; text: string; isCorrect?: boolean }[];
};

/**
 * Picks the verification question. Preference order:
 * 1. another question from the same lesson and variant (transfer);
 * 2. another question from the same lesson (transfer);
 * 3. the original question as recall fallback (options are reshuffled by UI).
 */
export function selectVerificationQuestion<T extends StageQuestion>(input: {
  original: T;
  lessonQuestions: readonly T[];
  variant: number;
}): { question: T; kind: "TRANSFER" | "RECALL" } {
  const candidates = input.lessonQuestions.filter(
    (question) =>
      question.id !== input.original.id &&
      question.type !== "SHORT_TEXT" &&
    question.type !== "FILL_BLANK" &&
      question.options.length >= 2,
  );
  const sameVariant = candidates
    .filter((question) => (question as T & { variant?: number }).variant === input.variant)
    .sort((a, b) => a.order - b.order);
  const sameLesson = candidates
    .slice()
    .sort((a, b) => a.order - b.order);

  const transfer = sameVariant[0] ?? sameLesson[0];
  if (transfer) return { question: transfer, kind: "TRANSFER" };
  return { question: input.original, kind: "RECALL" };
}

/**
 * Picks the correction practice question. Prefer another question from the
 * same lesson; fall back to the original with reshuffled options.
 */
export function selectCorrectionQuestion<T extends StageQuestion>(input: {
  original: T;
  lessonQuestions: readonly T[];
  variant: number;
}): { question: T; isOriginal: boolean } {
  const picked = selectVerificationQuestion(input);
  return picked.kind === "TRANSFER"
    ? { question: picked.question, isOriginal: false }
    : { question: input.original, isOriginal: true };
}

function deterministicOrder<T>(items: readonly T[], seed: string): T[] {
  const result = items.slice();
  let state = (hashSeed(seed) || 1) >>> 0;
  for (let index = result.length - 1; index > 0; index -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const swapIndex = state % (index + 1);
    const current = result[index]!;
    result[index] = result[swapIndex]!;
    result[swapIndex] = current;
  }
  return result;
}

/** Deterministic option order for a question, used when a stage reuses it. */
export function orderQuestionOptions<T>(
  options: readonly T[],
  seed: string,
): T[] {
  return deterministicOrder(options, seed);
}

export type CauseStageOption = {
  key: CaseCauseKey;
  text: string;
};

export type CauseStage = {
  prompt: string;
  options: CauseStageOption[];
  /** Text of the correct option, returned only after submission. */
  correctText: string;
};

export type CauseStageInput = {
  seed: string;
  misconception?: string | null;
  explanation?: string | null;
  takeaway?: string | null;
  correctAnswerText?: string | null;
  /** Other misconceptions from the same lesson/course, for plausible options. */
  peerMisconceptions?: readonly (string | null | undefined)[];
};

function cleanText(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function uniqueDistractors(
  candidates: readonly (string | null | undefined)[],
  correct: string,
): string[] {
  const seen = new Set<string>([correct]);
  const result: string[] = [];
  for (const candidate of candidates) {
    const text = cleanText(candidate);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    result.push(text);
    if (result.length === 2) break;
  }
  for (const fallback of CASE_CAUSE_GENERIC_DISTRACTORS) {
    if (result.length === 2) break;
    if (seen.has(fallback)) continue;
    seen.add(fallback);
    result.push(fallback);
  }
  return result.slice(0, 2);
}

/**
 * Builds the cause stage. With a seeded misconception, the learner identifies
 * that belief among other misconceptions/generic distractors. Without one, the
 * correct option is the question's own explanation/takeaway (or a factual
 * statement of the correct answer); no subject-matter claim is invented.
 */
export function buildCauseStage(input: CauseStageInput): CauseStage {
  const misconception = cleanText(input.misconception);
  const explanation = cleanText(input.explanation);
  const takeaway = cleanText(input.takeaway);
  const correctAnswerText = cleanText(input.correctAnswerText);

  let prompt: string;
  let correct: string;
  let distractors: string[];

  if (misconception) {
    prompt = "به نظرت کدام برداشت باعث انتخاب این پاسخ شد؟";
    correct = misconception;
    distractors = uniqueDistractors(
      input.peerMisconceptions ?? [],
      correct,
    );
  } else {
    prompt = "کدام جمله علت درست نبودن پاسخ را درست توضیح می‌دهد؟";
    correct =
      explanation ??
      takeaway ??
      (correctAnswerText
        ? `پاسخ درست «${correctAnswerText}» بود؛ انتخاب من با آن تفاوت داشت.`
        : "پاسخ درست را با دقت بیشتری بررسی نکردم و یکی از شرط‌های اصلی مفهوم را نادیده گرفتم.");
    distractors = uniqueDistractors(
      CASE_CAUSE_GENERIC_DISTRACTORS.slice(1),
      correct,
    );
  }

  const raw = deterministicOrder(
    [
      { text: correct, isCorrect: true },
      ...distractors.map((text) => ({ text, isCorrect: false })),
    ],
    `cause:${input.seed}`,
  );

  return {
    prompt,
    options: raw.map((option, index) => ({
      key: CASE_CAUSE_KEYS[index]!,
      text: option.text,
    })),
    correctText: correct,
  };
}

/** Whether this case may pay a reward at all (only a first closure). */
export function caseRewardRaw(input: {
  closing: boolean;
  alreadyClaimedForQuestion: boolean;
}): number {
  if (!input.closing || input.alreadyClaimedForQuestion) return 0;
  return CASE_XP.closed;
}
