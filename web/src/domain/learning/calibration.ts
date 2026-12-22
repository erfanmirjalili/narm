import { formatFaNumber } from "@/domain/format";

/**
 * Confidence calibration (Package B4).
 *
 * Learners can optionally rate how sure they are with each answer. This module
 * is pure and advisory: it compares stated confidence with actual outcomes and
 * never changes scoring, XP, streaks, content access or mastery.
 */

export const CONFIDENCE_LEVELS = [1, 2, 3] as const;
export type ConfidenceLevel = (typeof CONFIDENCE_LEVELS)[number];

export const CONFIDENCE_META: Record<
  ConfidenceLevel,
  { label: string; hint: string; expected: number }
> = {
  1: { label: "حدس می‌زنم", hint: "اطمینان کم", expected: 33 },
  2: { label: "نسبتاً مطمئنم", hint: "اطمینان متوسط", expected: 66 },
  3: { label: "خیلی مطمئنم", hint: "اطمینان بالا", expected: 100 },
};

/** Gap in percentage points before we call calibration over/under-confident. */
export const CALIBRATION_GAP_THRESHOLD = 15;

export function isConfidenceLevel(value: unknown): value is ConfidenceLevel {
  return value === 1 || value === 2 || value === 3;
}

export function normalizeConfidence(value: unknown): ConfidenceLevel | null {
  const numeric =
    typeof value === "number"
      ? value
      : typeof value === "string" && value.trim() !== ""
        ? Number(value)
        : NaN;
  return Number.isInteger(numeric) && isConfidenceLevel(numeric)
    ? numeric
    : null;
}

export type CalibrationAnswerInput = {
  isCorrect: boolean;
  confidence?: number | null;
};

export type CalibrationBucket = {
  level: ConfidenceLevel;
  label: string;
  answers: number;
  correct: number;
  /** 0–100 rounded accuracy in this bucket (0 when empty). */
  accuracy: number;
  /** Stated confidence as a 0–100 percentage. */
  expected: number;
};

export type CalibrationTone =
  | "overconfident"
  | "underconfident"
  | "balanced"
  | "insufficient";

export type CalibrationSummary = {
  /** Questions that carried a valid confidence rating. */
  rated: number;
  correct: number;
  /** Average stated confidence on a 0–100 scale. */
  expectedAccuracy: number;
  /** Actual accuracy on a 0–100 scale. */
  actualAccuracy: number;
  /** Actual minus expected, in percentage points. */
  gap: number;
  buckets: CalibrationBucket[];
  /** Confident (level 3) answers that were wrong. */
  highConfidenceWrong: number;
  /** Low-confidence (level 1) answers that were right. */
  lowConfidenceCorrect: number;
  tone: CalibrationTone;
  title: string;
  body: string;
};

const SAFE_NOTE = "این بازخورد فقط تمرینی است و XP، نمره یا دسترسی را تغییر نمی‌دهد.";

function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

/**
 * Derives calibration feedback from per-answer outcomes and optional
 * confidence levels. One rated answer is not enough to call a pattern; the
 * copy stays factual and avoids labeling the learner.
 */
export function calibrationFor(
  answers: readonly CalibrationAnswerInput[],
): CalibrationSummary {
  const buckets: CalibrationBucket[] = CONFIDENCE_LEVELS.map((level) => ({
    level,
    label: CONFIDENCE_META[level].label,
    answers: 0,
    correct: 0,
    accuracy: 0,
    expected: CONFIDENCE_META[level].expected,
  }));

  let rated = 0;
  let correct = 0;
  let expectedSum = 0;
  let highConfidenceWrong = 0;
  let lowConfidenceCorrect = 0;

  for (const answer of answers) {
    const level = normalizeConfidence(answer.confidence);
    if (level === null) continue;
    rated += 1;
    expectedSum += CONFIDENCE_META[level].expected;
    const bucket = buckets[level - 1]!;
    bucket.answers += 1;
    if (answer.isCorrect) {
      correct += 1;
      bucket.correct += 1;
      if (level === 1) lowConfidenceCorrect += 1;
    } else if (level === 3) {
      highConfidenceWrong += 1;
    }
  }

  for (const bucket of buckets) {
    bucket.accuracy = percent(bucket.correct, bucket.answers);
  }

  const expectedAccuracy = rated > 0 ? Math.round(expectedSum / rated) : 0;
  const actualAccuracy = percent(correct, rated);
  const gap = rated > 0 ? actualAccuracy - expectedAccuracy : 0;

  let tone: CalibrationTone;
  if (rated === 0) tone = "insufficient";
  else if (rated < 2) tone = "insufficient";
  else if (gap <= -CALIBRATION_GAP_THRESHOLD) tone = "overconfident";
  else if (gap >= CALIBRATION_GAP_THRESHOLD) tone = "underconfident";
  else tone = "balanced";

  if (tone === "insufficient") {
    return {
      rated,
      correct,
      expectedAccuracy,
      actualAccuracy,
      gap,
      buckets,
      highConfidenceWrong,
      lowConfidenceCorrect,
      tone,
      title:
        rated === 0
          ? "هنوز اطمینان‌سنجی ثبت نشده"
          : "نمونهٔ اطمینان‌سنجی کم است",
      body:
        rated === 0
          ? `کنار هر سؤال می‌توانی بگویی چقدر مطمئنی؛ بعد اینجا می‌بینی اطمینانت چقدر با نتیجه هم‌خوان است. ${SAFE_NOTE}`
          : `فقط ${formatFaNumber(rated)} پاسخ اطمینان‌سنجی شد؛ برای دیدن الگو چند پاسخ دیگر هم اطمینان‌ات را ثبت کن. ${SAFE_NOTE}`,
    };
  }

  if (tone === "overconfident") {
    return {
      rated,
      correct,
      expectedAccuracy,
      actualAccuracy,
      gap,
      buckets,
      highConfidenceWrong,
      lowConfidenceCorrect,
      tone,
      title: "اطمینانت از نتیجه جلوتر بود",
      body: `دقت واقعی ${formatFaNumber(actualAccuracy)}٪ بود، ولی میانگین اطمینانت ${formatFaNumber(expectedAccuracy)}٪.${
        highConfidenceWrong > 0
          ? ` ${formatFaNumber(highConfidenceWrong)} پاسخ «خیلی مطمئنم» غلط بود؛ دفعهٔ بعد یک دلیل مخالف برای گزینه‌ات پیدا کن.`
          : ""
      } ${SAFE_NOTE}`,
    };
  }

  if (tone === "underconfident") {
    return {
      rated,
      correct,
      expectedAccuracy,
      actualAccuracy,
      gap,
      buckets,
      highConfidenceWrong,
      lowConfidenceCorrect,
      tone,
      title: "بیشتر از آنچه فکر می‌کردی درست بودی",
      body: `دقت واقعی ${formatFaNumber(actualAccuracy)}٪ بود، ولی میانگین اطمینانت ${formatFaNumber(expectedAccuracy)}٪.${
        lowConfidenceCorrect > 0
          ? ` ${formatFaNumber(lowConfidenceCorrect)} پاسخ را با اطمینان کم درست زدی؛ به شواهدت کمی بیشتر اعتماد کن.`
          : ""
      } ${SAFE_NOTE}`,
    };
  }

  return {
    rated,
    correct,
    expectedAccuracy,
    actualAccuracy,
    gap,
    buckets,
    highConfidenceWrong,
    lowConfidenceCorrect,
    tone,
    title: "اطمینانت با نتیجه هم‌خوان است",
    body: `دقت واقعی ${formatFaNumber(actualAccuracy)}٪ و میانگین اطمینان ${formatFaNumber(expectedAccuracy)}٪ بود. همین تعادل را نگه دار. ${SAFE_NOTE}`,
  };
}
