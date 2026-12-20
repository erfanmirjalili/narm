/**
 * Deterministic daily selection for the educational pet mistake.
 *
 * The first selection of a local day is persisted by the server, so this pure
 * function only needs to pick the best candidate for an unseen day. Priority:
 *   1. weak lesson, not shown in the recent window;
 *   2. studied lesson, not shown in the recent window;
 *   3. general misconception (no lesson), not shown in the recent window;
 *   4. any unseen active candidate;
 *   5. oldest repeat when every active candidate was shown recently.
 */

import { hashSeed } from "@/domain/pet";

export type PetMistakeCandidate = {
  id: string;
  lessonId: string | null;
  order: number;
  active?: boolean;
  /** Index in the recent-days list: 0 = shown today/most recent. */
  lastShownIndex?: number;
};

export const PET_MISTAKE_RECENT_DAYS = 7;

function byOrderThenId(a: PetMistakeCandidate, b: PetMistakeCandidate): number {
  return a.order - b.order || a.id.localeCompare(b.id);
}

function pickDeterministic(
  candidates: readonly PetMistakeCandidate[],
  seed: string,
): PetMistakeCandidate {
  const sorted = candidates.slice().sort(byOrderThenId);
  const index = hashSeed(seed) % sorted.length;
  return sorted[index]!;
}

export function pickDailyPetMistake(input: {
  mistakes: readonly PetMistakeCandidate[];
  userId: string;
  dayKey: string;
  weakLessonIds?: readonly string[];
  studiedLessonIds?: readonly string[];
  /** Recent assignments, most recent first (up to PET_MISTAKE_RECENT_DAYS). */
  recentMistakeIds?: readonly string[];
}): PetMistakeCandidate | null {
  const active = input.mistakes.filter((mistake) => mistake.active !== false);
  if (active.length === 0) return null;

  const recent = new Set(input.recentMistakeIds ?? []);
  const fresh = active.filter((mistake) => !recent.has(mistake.id));
  const seed = `pet-mistake:${input.userId}:${input.dayKey}`;

  if (fresh.length > 0) {
    const weak = new Set(input.weakLessonIds ?? []);
    const studied = new Set(input.studiedLessonIds ?? []);
    const weakFresh = fresh.filter(
      (mistake) => mistake.lessonId !== null && weak.has(mistake.lessonId),
    );
    if (weakFresh.length > 0) {
      return pickDeterministic(weakFresh, seed);
    }

    const studiedFresh = fresh.filter(
      (mistake) => mistake.lessonId !== null && studied.has(mistake.lessonId),
    );
    if (studiedFresh.length > 0) {
      return pickDeterministic(studiedFresh, seed);
    }

    const generalFresh = fresh.filter((mistake) => mistake.lessonId === null);
    if (generalFresh.length > 0) {
      return pickDeterministic(generalFresh, seed);
    }

    return pickDeterministic(fresh, seed);
  }

  // Every active item is recent: repeat the one whose last showing is oldest.
  const lastShownById = new Map<string, number>();
  input.recentMistakeIds?.forEach((id, index) => {
    if (!lastShownById.has(id)) lastShownById.set(id, index);
  });
  const oldestIndex = Math.max(
    ...[...lastShownById.values()],
  );
  const oldest = active.filter(
    (mistake) => lastShownById.get(mistake.id) === oldestIndex,
  );
  return pickDeterministic(oldest.length > 0 ? oldest : active, seed);
}
