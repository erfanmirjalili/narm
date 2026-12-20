/**
 * Deterministic conceptual feedback copy.
 *
 * Optional `Question.takeaway` / `Question.misconception` are used when seeded;
 * otherwise the fallback only restates existing lesson/question content. It
 * never invents a subject-matter claim or claims mastery without evidence.
 */

export type ConceptQuestionInput = {
  explanation?: string | null;
  takeaway?: string | null;
  misconception?: string | null;
  /** Text of the accepted/correct answer, when available. */
  correctText?: string | null;
};

const FALLBACK_MISCONCEPTION =
  "برای این سؤال اشتباه رایج ثبت نشده است؛ پاسخ درست و توضیح درس را با هم مقایسه کن.";

const FALLBACK_TAKEAWAY =
  "همین مفهوم را با یک مثال تازه دوباره بررسی کن تا شرط‌های اصلی‌اش روشن بماند.";

function clean(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

/** First sentence of a longer explanation, keeping it short and faithful. */
function firstSentence(text: string): string {
  const match = text.match(/^(.+?[.!؟?])(\s|$)/u);
  return (match?.[1] ?? text).trim();
}

export function conceptTakeaway(input: ConceptQuestionInput): string {
  const explicit = clean(input.takeaway);
  if (explicit) return explicit;
  const explanation = clean(input.explanation);
  if (explanation) return firstSentence(explanation);
  const correct = clean(input.correctText);
  if (correct) return `پاسخ درست این سؤال «${correct}» است؛ شرط اصلی همین نکته بود.`;
  return FALLBACK_TAKEAWAY;
}

export function conceptMisconception(input: ConceptQuestionInput): string {
  const explicit = clean(input.misconception);
  if (explicit) return explicit;
  const correct = clean(input.correctText);
  if (correct) {
    return `برای این سؤال اشتباه رایج ثبت نشده است؛ دقت کن چرا پاسخ درست «${correct}» است و گزینه‌های دیگر با آن چه تفاوتی دارند.`;
  }
  return FALLBACK_MISCONCEPTION;
}

function toPersianDigits(value: number): string {
  return String(Math.max(0, Math.trunc(value))).replace(
    /\d/g,
    (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)] ?? digit,
  );
}

export type ConceptNext = {
  title: string;
  body: string;
  firstWrongQuestionId: string | null;
};

/**
 * Summary shown in the quiz result card. `firstWrongQuestionId` is the first
 * incorrect question of the served variant, used for the optional case link.
 */
export function buildConceptNext(input: {
  correct: number;
  total: number;
  firstWrongQuestionId?: string | null;
}): ConceptNext {
  const correct = Math.max(0, Math.trunc(input.correct));
  const total = Math.max(0, Math.trunc(input.total));
  const wrong = Math.max(0, total - correct);
  const firstWrongQuestionId =
    wrong > 0 ? (input.firstWrongQuestionId ?? null) : null;

  if (total > 0 && wrong === 0) {
    return {
      title: "الان می‌توانی…",
      body: "الان می‌توانی مفاهیم این درس را در یک سناریوی تازه توضیح بدهی.",
      firstWrongQuestionId: null,
    };
  }

  if (wrong > 0) {
    return {
      title: "الان می‌توانی…",
      body: `${toPersianDigits(correct)} نکته را تشخیص دادی؛ ${toPersianDigits(wrong)} باور اشتباه را با پروندهٔ مختومه تثبیت کن.`,
      firstWrongQuestionId,
    };
  }

  return {
    title: "الان می‌توانی…",
    body: "این کوییز هنوز پاسخی برای بررسی ندارد؛ درس را یک بار دیگر بخوان و دوباره امتحان کن.",
    firstWrongQuestionId: null,
  };
}
