import { describe, expect, it } from "vitest";
import {
  arenaLessonKey,
  evaluateArenaScenarioAccess,
} from "./access";
import { getArenaScenario } from "./catalog";

const publicScenario = getArenaScenario("last-ticket")!;
const topicScenario = getArenaScenario("duplicate-message")!;
const cumulativeScenario = getArenaScenario("peak-season")!;

function lessonKeys(scenario: typeof topicScenario): Set<string> {
  return new Set(
    scenario.requiredLessons.map((lesson) =>
      arenaLessonKey(lesson.courseSlug, lesson.lessonSlug),
    ),
  );
}

describe("evaluateArenaScenarioAccess", () => {
  it("always unlocks public scenarios regardless of lesson progress", () => {
    const state = evaluateArenaScenarioAccess(publicScenario, new Set());
    expect(state).toMatchObject({
      unlocked: true,
      completedRequired: [],
      remainingLessons: [],
      completedCount: 0,
      totalCount: 0,
    });
  });

  it("keeps a learner scenario locked until every required lesson is done", () => {
    const none = evaluateArenaScenarioAccess(topicScenario, new Set());
    expect(none.unlocked).toBe(false);
    expect(none.completedCount).toBe(0);
    expect(none.totalCount).toBe(topicScenario.requiredLessons.length);
    expect(none.remainingLessons).toEqual(topicScenario.requiredLessons);

    const first = topicScenario.requiredLessons[0]!;
    const partial = evaluateArenaScenarioAccess(
      topicScenario,
      new Set([arenaLessonKey(first.courseSlug, first.lessonSlug)]),
    );
    expect(partial.unlocked).toBe(false);
    expect(partial.completedCount).toBe(1);
    expect(partial.completedRequired).toEqual([first]);
    expect(partial.remainingLessons).toHaveLength(
      topicScenario.requiredLessons.length - 1,
    );
    expect(partial.remainingLessons).not.toContainEqual(first);

    const complete = evaluateArenaScenarioAccess(
      topicScenario,
      lessonKeys(topicScenario),
    );
    expect(complete.unlocked).toBe(true);
    expect(complete.remainingLessons).toEqual([]);
    expect(complete.completedCount).toBe(topicScenario.requiredLessons.length);
  });

  it("unlocks the cumulative scenario only after all clusters are complete", () => {
    expect(
      evaluateArenaScenarioAccess(cumulativeScenario, new Set()).unlocked,
    ).toBe(false);

    const allButOne = new Set(
      cumulativeScenario.requiredLessons
        .slice(0, -1)
        .map((lesson) => arenaLessonKey(lesson.courseSlug, lesson.lessonSlug)),
    );
    const almost = evaluateArenaScenarioAccess(cumulativeScenario, allButOne);
    expect(almost.unlocked).toBe(false);
    expect(almost.remainingLessons).toEqual([
      cumulativeScenario.requiredLessons.at(-1),
    ]);

    const complete = evaluateArenaScenarioAccess(
      cumulativeScenario,
      lessonKeys(cumulativeScenario),
    );
    expect(complete.unlocked).toBe(true);
    expect(complete.remainingLessons).toEqual([]);
    expect(complete.completedCount).toBe(
      cumulativeScenario.requiredLessons.length,
    );
  });
});
