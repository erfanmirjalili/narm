import type { ArenaLessonLink, ArenaScenario } from "./types";

/** Stable key that matches a published lesson independent of database ids. */
export function arenaLessonKey(courseSlug: string, lessonSlug: string): string {
  return `${courseSlug}/${lessonSlug}`;
}

export type ArenaScenarioAccessState = {
  /** Public scenarios are always unlocked; learner scenarios require every
   * lesson in `requiredLessons`. */
  unlocked: boolean;
  completedRequired: ArenaLessonLink[];
  remainingLessons: ArenaLessonLink[];
  completedCount: number;
  totalCount: number;
};

/**
 * Pure access check shared by pages, the hub and the auto-save API so the
 * client can never unlock a learner scenario on its own.
 */
export function evaluateArenaScenarioAccess(
  scenario: ArenaScenario,
  completedLessonKeys: ReadonlySet<string>,
): ArenaScenarioAccessState {
  if (scenario.access === "PUBLIC") {
    return {
      unlocked: true,
      completedRequired: [],
      remainingLessons: [],
      completedCount: 0,
      totalCount: 0,
    };
  }

  const completedRequired: ArenaLessonLink[] = [];
  const remainingLessons: ArenaLessonLink[] = [];
  for (const lesson of scenario.requiredLessons) {
    const key = arenaLessonKey(lesson.courseSlug, lesson.lessonSlug);
    if (completedLessonKeys.has(key)) completedRequired.push(lesson);
    else remainingLessons.push(lesson);
  }

  return {
    unlocked: remainingLessons.length === 0,
    completedRequired,
    remainingLessons,
    completedCount: completedRequired.length,
    totalCount: scenario.requiredLessons.length,
  };
}
