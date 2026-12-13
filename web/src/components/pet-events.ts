/**
 * One tiny browser event bus for the corner pet.
 *
 * Quiz and lesson views emit an intent; the mounted `CornerPet` listens and
 * plays a short reaction. Nothing here touches XP, care, streak or the network.
 * Events are client-only: call these from handlers, never during render.
 */

export const COMPANION_EVENT = "narm:companion-reaction";

/** A single short animation the pet can play. */
export type CompanionReaction = "happy" | "sad" | "celebrate" | "streak";

export type CompanionEventDetail =
  | {
      type: "reaction";
      reaction: CompanionReaction;
    }
  | {
      type: "quiz";
      /** One entry per submitted answer, in order; true means correct. */
      answers: boolean[];
      /** Optional line the pet says after the answer reactions finish. */
      message?: string;
    };

export function emitCompanionEvent(detail: CompanionEventDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<CompanionEventDetail>(COMPANION_EVENT, { detail }));
}

/** Called once after a quiz attempt is accepted, with the per-answer outcome. */
export function emitQuizOutcome(answers: boolean[], message?: string): void {
  const line = message?.trim();
  emitCompanionEvent({
    type: "quiz",
    answers,
    ...(line ? { message: line } : {}),
  });
}

/** Final reaction for a quiz result when per-answer feedback is not useful. */
export function quizReactionFor(
  correct: number,
  total: number,
): CompanionReaction {
  if (total <= 0) return "happy";
  if (correct >= total) return "celebrate";
  return correct / total >= 0.7 ? "happy" : "sad";
}
