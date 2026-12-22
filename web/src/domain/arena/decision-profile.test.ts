import { describe, expect, it } from "vitest";
import { ARENA_PROFILES } from "./profile";
import { ARENA_SCENARIOS, getArenaScenario } from "./catalog";
import {
  ARENA_PROFILE_CAVEAT,
  ARENA_SCENARIO_SLUGS,
  describeSavedArenaProfile,
  isValidSavedArenaCode,
  summarizeSavedArena,
} from "./decision-profile";
import { decodeArenaResult, encodeArenaChoices, evaluateArena } from "./engine";

const scenario = getArenaScenario("last-ticket")!;

function lastPathIndices(item: typeof scenario): number[] {
  return item.steps.map((step) => step.options.length - 1);
}

const codeA = encodeArenaChoices(scenario, [0, 0, 0, 0])!;
const codeB = encodeArenaChoices(scenario, lastPathIndices(scenario))!;

describe("isValidSavedArenaCode", () => {
  it("validates through the deterministic engine", () => {
    expect(isValidSavedArenaCode("last-ticket", codeA)).toBe(true);
    expect(isValidSavedArenaCode("missing", codeA)).toBe(false);
    expect(isValidSavedArenaCode("last-ticket", "v1-9999")).toBe(false);
    expect(isValidSavedArenaCode("last-ticket", "")).toBe(false);
  });
});

describe("summarizeSavedArena", () => {
  it("returns null when nothing is saved or no row decodes", () => {
    expect(summarizeSavedArena([])).toBeNull();
    expect(
      summarizeSavedArena([
        { scenarioSlug: "missing", code: codeA, savedAt: new Date() },
        { scenarioSlug: "last-ticket", code: "v1-9999", savedAt: new Date() },
      ]),
    ).toBeNull();
  });

  it("only counts explicitly saved, decoded results", () => {
    const evalA = decodeArenaResult(scenario, codeA)!;
    const evalB = decodeArenaResult(scenario, codeB)!;
    const view = summarizeSavedArena([
      { scenarioSlug: "last-ticket", code: codeA, savedAt: new Date("2026-12-01T10:00:00Z") },
      { scenarioSlug: "last-ticket", code: codeB, savedAt: new Date("2026-12-05T10:00:00Z") },
      // Invalid rows are skipped rather than inflating the summary.
      { scenarioSlug: "last-ticket", code: "nope", savedAt: new Date("2026-12-09T10:00:00Z") },
    ]);
    expect(view).not.toBeNull();
    expect(view!.total).toBe(2);
    expect(view!.averageScore).toBe(Math.round((evalA.score + evalB.score) / 2));
    expect(view!.bestScore).toBe(Math.max(evalA.score, evalB.score));
    expect(view!.latest?.code).toBe(codeB);
    expect(view!.latest?.scenarioSlug).toBe("last-ticket");
    expect(view!.scenarios).toEqual([
      { slug: "last-ticket", title: scenario.title, count: 2 },
    ]);
    expect(view!.dimensionAverages).toHaveLength(4);
    for (const average of view!.dimensionAverages) {
      expect(average.value).toBeGreaterThanOrEqual(0);
      expect(average.value).toBeLessThanOrEqual(100);
    }
    // Percent shares over saved results sum close to 100.
    const shareSum = view!.profileCounts.reduce((sum, entry) => sum + entry.percent, 0);
    expect(Math.abs(shareSum - 100)).toBeLessThanOrEqual(2);
    for (const entry of view!.profileCounts) {
      expect(entry.title).toBe(ARENA_PROFILES[entry.key].title);
    }
    expect(describeSavedArenaProfile(view!)).toContain(view!.dominantProfileTitle);
  });

  it("groups multiple scenarios and sorts latest by saved time", () => {
    const friday = getArenaScenario("friday-rush")!;
    const codeFriday = encodeArenaChoices(
      friday,
      friday.steps.map((step) => step.options.length - 1),
    )!;
    const view = summarizeSavedArena([
      { scenarioSlug: "last-ticket", code: codeA, savedAt: new Date("2026-12-01T10:00:00Z") },
      { scenarioSlug: "friday-rush", code: codeFriday, savedAt: new Date("2026-12-09T10:00:00Z") },
    ]);
    expect(view!.total).toBe(2);
    expect(view!.scenarios.map((item) => item.slug).sort()).toEqual([
      "friday-rush",
      "last-ticket",
    ]);
    expect(view!.latest?.scenarioSlug).toBe("friday-rush");
    expect(view!.latest?.code).toBe(codeFriday);
    expect(ARENA_SCENARIO_SLUGS).toEqual(ARENA_SCENARIOS.map((item) => item.slug));
    expect(ARENA_PROFILE_CAVEAT).toContain("XP");
  });

  it("matches the engine score for a single saved evaluation", () => {
    const evaluation = evaluateArena(scenario, [0, 0, 0, 0])!;
    const view = summarizeSavedArena([
      { scenarioSlug: "last-ticket", code: evaluation.code, savedAt: new Date() },
    ]);
    expect(view!.total).toBe(1);
    expect(view!.averageScore).toBe(evaluation.score);
    expect(view!.bestScore).toBe(evaluation.score);
    expect(view!.dominantProfileTitle).toBe(evaluation.profile.title);
    expect(view!.profileCounts).toEqual([
      {
        key: evaluation.profile.key,
        title: evaluation.profile.title,
        count: 1,
        percent: 100,
      },
    ]);
  });
});
