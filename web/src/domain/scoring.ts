import { parseKeyConcepts } from "@/domain/question-types";

/**
 * Quiz scoring — pure functions, no database or framework imports.
 *
 * The correct answer key never leaves the server: the UI receives questions
 * without `isCorrect`, submits selections, and this module compares them with
 * the key loaded on the server.
 *
 * Text questions are always graded deterministically:
 * - FILL_BLANK compares the normalised answer with `acceptedAnswers`.
 * - SHORT_TEXT uses concept-based grading when `keyConcepts` is present
 *   (every concept must appear through one of its synonyms), otherwise falls
 *   back to exact normalised matching against `acceptedAnswers`.
 */

export type QuestionTypeValue =
  | "SINGLE_CHOICE"
  | "TRUE_FALSE"
  | "FILL_BLANK"
  | "SHORT_TEXT";

export type ScoringQuestion = {
  id: string;
  type: QuestionTypeValue;
  options: { id: string; isCorrect: boolean }[];
  acceptedAnswers: string[];
  /** Optional `label|synonym|synonym` entries for concept-based short answers. */
  keyConcepts?: string[];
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

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Keeps short Latin acronyms (AP, CP, JWT…) from matching inside another word
 * such as "API". Longer aliases and Persian suffixes stay substring-friendly.
 */
function containsConceptAlias(normalisedGiven: string, alias: string): boolean {
  if (/^[a-z0-9]{1,3}$/.test(alias)) {
    return new RegExp(`(?:^|\\s)${escapeRegExp(alias)}(?:\\s|$)`).test(
      normalisedGiven,
    );
  }
  return normalisedGiven.includes(alias);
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

    if (question.type === "FILL_BLANK" || question.type === "SHORT_TEXT") {
      const normalisedGiven = givenText ? normalizeAnswer(givenText) : "";
      const rawConcepts = (question.keyConcepts ?? [])
        .map((concept) => concept.trim())
        .filter((concept) => concept.length > 0);
      const useConcepts = question.type === "SHORT_TEXT" && rawConcepts.length > 0;

      let isCorrect = false;
      let correctText: string | null = null;

      if (useConcepts) {
        const concepts = parseKeyConcepts(rawConcepts);
        const groups = concepts.map((concept) =>
          [...new Set(concept.synonyms.map((synonym) => normalizeAnswer(synonym)))]
            .filter((synonym) => synonym.length > 1),
        );
        const configured =
          concepts.length === rawConcepts.length &&
          groups.length > 0 &&
          groups.every((group) => group.length > 0);

        if (!configured) invalidQuestionIds.push(question.id);

        isCorrect =
          configured &&
          normalisedGiven.length > 0 &&
          groups.every((group) =>
            group.some((alias) => containsConceptAlias(normalisedGiven, alias)),
          );
        correctText = concepts.length > 0
          ? concepts.map((concept) => concept.label).join("، ")
          : null;
      } else {
        const accepted = question.acceptedAnswers
          .map((answer) => normalizeAnswer(answer))
          .filter((answer) => answer.length > 0);

        if (accepted.length === 0) {
          invalidQuestionIds.push(question.id);
        }

        isCorrect =
          normalisedGiven.length > 0 && accepted.includes(normalisedGiven);
        correctText = question.acceptedAnswers[0]?.trim() || null;
      }

      perAnswer.push({
        questionId: question.id,
        isCorrect,
        correctOptionId: null,
        correctText,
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
