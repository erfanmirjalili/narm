/**
 * Placement test rules — pure and deterministic.
 *
 * The placement test is advisory: it never changes XP/level and never locks
 * lessons. It asks a fixed bank of questions in order, stores partial answers
 * so it can be resumed, and recommends a starting lesson based on the score.
 */

export type PlacementAnswerRecord = {
  questionId: string;
  optionId: string | null;
};

/** How many diagnostic questions the seeded bank contains. */
export const PLACEMENT_QUESTION_COUNT = 8;

/** Drop duplicate answers and keep only well-formed records from stored JSON. */
export function normalizePlacementAnswers(value: unknown): PlacementAnswerRecord[] {
  if (!Array.isArray(value)) return [];

  const seen = new Set<string>();
  const answers: PlacementAnswerRecord[] = [];

  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) continue;
    const questionId = (entry as { questionId?: unknown }).questionId;
    if (typeof questionId !== "string" || questionId.length === 0) continue;
    if (seen.has(questionId)) continue;

    const rawOption = (entry as { optionId?: unknown }).optionId;
    const optionId =
      typeof rawOption === "string" && rawOption.length > 0 ? rawOption : null;

    seen.add(questionId);
    answers.push({ questionId, optionId });
  }

  return answers;
}

/** Number of distinct questions answered (skips are stored with `optionId: null`). */
export function placementAnsweredCount(answers: PlacementAnswerRecord[]): number {
  return new Set(answers.map((answer) => answer.questionId)).size;
}

/** First question that has not been answered yet, or null when all are done. */
export function nextPlacementQuestionId(
  questions: { id: string }[],
  answers: PlacementAnswerRecord[],
): string | null {
  const answered = new Set(answers.map((answer) => answer.questionId));
  return questions.find((question) => !answered.has(question.id))?.id ?? null;
}

/**
 * Recommended lesson index (0-based) for a score.
 *
 * The score is mapped proportionally onto the ordered lesson list: 0 correct
 * starts at the first lesson, a perfect score starts at the last one. When the
 * course grows, old results keep their stored lesson id; new results scale.
 */
export function recommendLessonIndex(
  score: number,
  maxScore: number,
  lessonCount: number,
): number {
  if (!Number.isFinite(lessonCount) || lessonCount <= 0) return 0;
  if (!Number.isFinite(maxScore) || maxScore <= 0) return 0;

  const total = Math.max(1, Math.trunc(maxScore));
  const correct = Math.min(Math.max(0, Math.trunc(score)), total);
  return Math.min(lessonCount - 1, Math.floor((correct / total) * lessonCount));
}
