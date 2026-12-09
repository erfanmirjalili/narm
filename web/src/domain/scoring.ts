/**
 * Quiz scoring — pure functions, no database or framework imports.
 *
 * The correct answer key never leaves the server: the UI receives questions
 * without `isCorrect`, submits selections, and this module compares them with
 * the key loaded on the server.
 *
 * Sprint 1 grades SHORT_TEXT with a normalised match against
 * `Question.acceptedAnswers`. Sprint 2 adds rubric-based AI feedback on top.
 */

export type QuestionTypeValue = "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_TEXT";

export type ScoringQuestion = {
  id: string;
  type: QuestionTypeValue;
  options: { id: string; isCorrect: boolean }[];
  acceptedAnswers: string[];
};

export type SubmittedAnswer = {
  questionId: string;
  optionId?: string | null;
  textAnswer?: string | null;
};

export type ScoredAnswer = {
  questionId: string;
  isCorrect: boolean;
  /** Correct option id, or null for short-text questions. */
  correctOptionId: string | null;
  /** First accepted answer, shown to the learner after submitting. */
  correctText: string | null;
  givenOptionId: string | null;
  givenText: string | null;
};

export type ScoringResult = {
  /** One point per question. */
  score: number;
  maxScore: number;
  perAnswer: ScoredAnswer[];
  /** Questions whose key is misconfigured (not exactly one correct option / no accepted answer). */
  invalidQuestionIds: string[];
};

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

/**
 * Normalises user text before comparing short answers:
 * lower-case, unified Arabic/Persian letters, Western digits, no diacritics,
 * no zero-width joiners, collapsed whitespace, punctuation removed.
 */
export function normalizeAnswer(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[\u200c\u200e\u200f]/g, " ")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)))
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Exactly one correct option is required for choice questions. */
export function correctOptionIds(question: ScoringQuestion): string[] {
  return question.options.filter((option) => option.isCorrect).map((option) => option.id);
}

export function scoreAttempt(
  questions: ScoringQuestion[],
  answers: SubmittedAnswer[],
): ScoringResult {
  const answersByQuestion = new Map<string, SubmittedAnswer>();
  for (const answer of answers) {
    answersByQuestion.set(answer.questionId, answer);
  }

  const perAnswer: ScoredAnswer[] = [];
  const invalidQuestionIds: string[] = [];
  let score = 0;

  for (const question of questions) {
    const submitted = answersByQuestion.get(question.id);
    const givenOptionId = submitted?.optionId ?? null;
    const givenText = submitted?.textAnswer ?? null;

    if (question.type === "SHORT_TEXT") {
      const accepted = question.acceptedAnswers
        .map((answer) => normalizeAnswer(answer))
        .filter((answer) => answer.length > 0);

      if (accepted.length === 0) {
        invalidQuestionIds.push(question.id);
      }

      const normalisedGiven = givenText ? normalizeAnswer(givenText) : "";
      const isCorrect = normalisedGiven.length > 0 && accepted.includes(normalisedGiven);

      perAnswer.push({
        questionId: question.id,
        isCorrect,
        correctOptionId: null,
        correctText: question.acceptedAnswers[0] ?? null,
        givenOptionId,
        givenText,
      });
      if (isCorrect) score += 1;
      continue;
    }

    const correctIds = correctOptionIds(question);
    if (correctIds.length !== 1) {
      invalidQuestionIds.push(question.id);
    }

    const isCorrect = correctIds.length === 1 && givenOptionId === correctIds[0];

    perAnswer.push({
      questionId: question.id,
      isCorrect,
      correctOptionId: correctIds[0] ?? null,
      correctText: null,
      givenOptionId,
      givenText,
    });
    if (isCorrect) score += 1;
  }

  return {
    score,
    maxScore: questions.length,
    perAnswer,
    invalidQuestionIds,
  };
}
