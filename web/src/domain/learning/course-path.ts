import type { MasteryStatus, MasterySummary } from "./mastery";

/**
 * Pure course path derivation (Package B). Turns a course's lessons plus
 * completed attempts and mastery summaries into ordered stations. The path is
 * advisory: future stations are never locked.
 */

export type CoursePathStationStatus = "completed" | "current" | "upcoming";

export type CoursePathStation = {
  lessonId: string;
  status: CoursePathStationStatus;
  masteryStatus: MasteryStatus;
  masteryScore: number;
  /** Suggested review station: a completed lesson not yet secure. */
  recommendedReview: boolean;
};

export type CoursePathView = {
  stations: CoursePathStation[];
  currentLessonId: string | null;
  suggestedReviewLessonId: string | null;
  completedCount: number;
  secureCount: number;
  practicingCount: number;
  newCount: number;
};

function emptyMastery(): MasterySummary {
  return {
    status: "new",
    score: 0,
    evidenceCount: 0,
    delayedCorrect: 0,
    lastEvidenceAt: null,
  };
}

export function buildCoursePath(input: {
  lessons: readonly { id: string }[];
  completedLessonIds: ReadonlySet<string>;
  masteryByLessonId: ReadonlyMap<string, MasterySummary>;
}): CoursePathView {
  const { lessons, completedLessonIds, masteryByLessonId } = input;

  const currentLessonId =
    lessons.find((lesson) => !completedLessonIds.has(lesson.id))?.id ?? null;

  // Review suggestion prefers the weakest completed lesson that is still
  // "practicing"; secure lessons need no nudge.
  let suggestedReviewLessonId: string | null = null;
  let suggestedScore = Infinity;
  for (const lesson of lessons) {
    if (!completedLessonIds.has(lesson.id)) continue;
    const mastery = masteryByLessonId.get(lesson.id) ?? emptyMastery();
    if (mastery.status === "practicing" && mastery.score < suggestedScore) {
      suggestedScore = mastery.score;
      suggestedReviewLessonId = lesson.id;
    }
  }

  let completedCount = 0;
  let secureCount = 0;
  let practicingCount = 0;
  let newCount = 0;

  const stations: CoursePathStation[] = lessons.map((lesson) => {
    const completed = completedLessonIds.has(lesson.id);
    const mastery = masteryByLessonId.get(lesson.id) ?? emptyMastery();
    if (completed) completedCount += 1;
    if (mastery.status === "secure") secureCount += 1;
    else if (mastery.status === "practicing") practicingCount += 1;
    else newCount += 1;

    return {
      lessonId: lesson.id,
      status: completed
        ? "completed"
        : lesson.id === currentLessonId
          ? "current"
          : "upcoming",
      masteryStatus: mastery.status,
      masteryScore: mastery.score,
      recommendedReview: lesson.id === suggestedReviewLessonId,
    };
  });

  return {
    stations,
    currentLessonId,
    suggestedReviewLessonId,
    completedCount,
    secureCount,
    practicingCount,
    newCount,
  };
}
