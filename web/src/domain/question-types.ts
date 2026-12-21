/**
 * Shared question-type helpers used by client components and server code.
 * This module is pure and never imports the database or framework layers.
 */

export const QUESTION_TYPES = [
  "SINGLE_CHOICE",
  "TRUE_FALSE",
  "FILL_BLANK",
  "SHORT_TEXT",
] as const;

export type QuestionTypeValue = (typeof QUESTION_TYPES)[number];

export const QUESTION_TYPE_LABELS: Record<QuestionTypeValue, string> = {
  SINGLE_CHOICE: "چندگزینه‌ای",
  TRUE_FALSE: "درست / نادرست",
  FILL_BLANK: "جاخالی",
  SHORT_TEXT: "توضیح کوتاه",
};

export function isTextQuestion(type: QuestionTypeValue): boolean {
  return type === "FILL_BLANK" || type === "SHORT_TEXT";
}

export function isBlankMarker(part: string): boolean {
  return /^_{3,}$/.test(part);
}

/** Splits a fill-in-the-blank prompt around its `___` markers for rendering. */
export function splitBlankPrompt(
  prompt: string,
): { kind: "text" | "blank"; value: string }[] {
  return prompt
    .split(/(_{3,})/g)
    .filter((part) => part.length > 0)
    .map((part) => ({
      kind: isBlankMarker(part) ? ("blank" as const) : ("text" as const),
      value: part,
    }));
}

export function hasBlankMarker(prompt: string): boolean {
  return /_{3,}/.test(prompt);
}

export type KeyConcept = {
  /** Human-readable label shown when the answer is revealed. */
  label: string;
  /** All accepted forms (label plus synonyms), before normalisation. */
  synonyms: string[];
};

/**
 * Parses one stored `keyConcepts` entry: `label|synonym 1|synonym 2`.
 * The first non-empty segment is always also accepted as an answer word.
 */
export function parseKeyConcept(raw: string): KeyConcept | null {
  const parts = raw
    .split("|")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (parts.length === 0) return null;

  const synonyms = [...new Set(parts)];
  return { label: parts[0]!, synonyms };
}

export function parseKeyConcepts(rawList: readonly string[]): KeyConcept[] {
  return rawList
    .map(parseKeyConcept)
    .filter((concept): concept is KeyConcept => concept !== null);
}

export function keyConceptLabels(rawList: readonly string[]): string[] {
  return parseKeyConcepts(rawList).map((concept) => concept.label);
}
