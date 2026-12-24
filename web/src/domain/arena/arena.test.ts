import { describe, expect, it } from "vitest";
import {
  ARENA_SCENARIOS,
  LEARNER_ARENA_SCENARIOS,
  PUBLIC_ARENA_SCENARIOS,
  getArenaScenario,
} from "./catalog";
import {
  ARENA_CODE_VERSION,
  arenaCardPath,
  arenaMetricHealth,
  decodeArenaChoices,
  decodeArenaResult,
  encodeArenaChoices,
  evaluateArena,
  initialArenaMetrics,
  isValidChoiceList,
  metricsAfterChoices,
  scoreArenaMetrics,
} from "./engine";
import {
  arenaHealthPercent,
  arenaHealthStatus,
  formatArenaMetricDelta,
  formatArenaMetricValue,
  formatArenaNumber,
} from "./format";
import { ARENA_DIMENSION_LABELS, selectArenaProfile } from "./profile";
import {
  ARENA_DIMENSIONS,
  ARENA_METRIC_IDS,
  type ArenaDimensionScore,
  type ArenaEvaluation,
  type ArenaScenario,
} from "./types";

function allPaths(scenario: ArenaScenario): number[][] {
  let paths: number[][] = [[]];
  for (const step of scenario.steps) {
    paths = paths.flatMap((path) =>
      step.options.map((_, index) => [...path, index]),
    );
  }
  return paths;
}

describe("Arena catalog and scenarios", () => {
  it("ships two public and four learner scenarios with stable unique slugs", () => {
    expect(ARENA_SCENARIOS.map((scenario) => scenario.slug)).toEqual([
      "last-ticket",
      "friday-rush",
      "duplicate-message",
      "hot-key",
      "double-charge",
      "peak-season",
    ]);
    expect(PUBLIC_ARENA_SCENARIOS.map((scenario) => scenario.slug)).toEqual([
      "last-ticket",
      "friday-rush",
    ]);
    expect(LEARNER_ARENA_SCENARIOS.map((scenario) => scenario.slug)).toEqual([
      "duplicate-message",
      "hot-key",
      "double-charge",
      "peak-season",
    ]);
    expect(new Set(ARENA_SCENARIOS.map((scenario) => scenario.slug)).size).toBe(
      ARENA_SCENARIOS.length,
    );
    expect(getArenaScenario("missing")).toBeNull();
    expect(getArenaScenario("last-ticket")?.title).toBe("آخرین بلیت");
    expect(getArenaScenario("double-charge")?.title).toBe("پرداخت دوبل");
    expect(getArenaScenario("peak-season")?.title).toBe("پیک پایان سال");
  });

  it("gates learner scenarios behind lessons and makes the last one cumulative", () => {
    for (const scenario of PUBLIC_ARENA_SCENARIOS) {
      expect(scenario.access).toBe("PUBLIC");
      expect(scenario.kind).toBe("PUBLIC");
      expect(scenario.requiredLessons).toEqual([]);
    }

    const topics = LEARNER_ARENA_SCENARIOS.filter(
      (scenario) => scenario.kind === "TOPIC",
    );
    const cumulative = LEARNER_ARENA_SCENARIOS.filter(
      (scenario) => scenario.kind === "CUMULATIVE",
    );
    expect(topics).toHaveLength(3);
    expect(cumulative).toHaveLength(1);
    expect(cumulative[0]!.slug).toBe("peak-season");

    for (const scenario of LEARNER_ARENA_SCENARIOS) {
      expect(scenario.access).toBe("LEARNER");
      expect(scenario.requiredLessons.length).toBeGreaterThanOrEqual(2);
      for (const lesson of scenario.requiredLessons) {
        expect(lesson.courseSlug).toBe("system-design-basics");
        expect(lesson.lessonSlug.length).toBeGreaterThan(0);
        expect(lesson.title.length).toBeGreaterThan(0);
      }
    }

    // The capstone requires every lesson from the three topic clusters.
    const capstoneKeys = new Set(
      cumulative[0]!.requiredLessons.map(
        (lesson) => `${lesson.courseSlug}/${lesson.lessonSlug}`,
      ),
    );
    for (const topic of topics) {
      for (const lesson of topic.requiredLessons) {
        expect(
          capstoneKeys.has(`${lesson.courseSlug}/${lesson.lessonSlug}`),
        ).toBe(true);
      }
    }
  });

  it("authors four decisions with 3–4 defensible trade-offs each", () => {
    for (const scenario of ARENA_SCENARIOS) {
      expect(scenario.steps).toHaveLength(4);
      expect(scenario.steps.length).toBeLessThanOrEqual(4);
      const stepIds = scenario.steps.map((step) => step.id);
      expect(new Set(stepIds).size).toBe(stepIds.length);

      for (const step of scenario.steps) {
        expect(step.options.length).toBeGreaterThanOrEqual(3);
        expect(step.options.length).toBeLessThanOrEqual(4);
        expect(new Set(step.options.map((option) => option.id)).size).toBe(
          step.options.length,
        );
        expect(step.prompt.length).toBeGreaterThan(10);

        for (const option of step.options) {
          expect(option.outcome.length).toBeGreaterThan(10);
          expect(Object.keys(option.effects).length).toBeGreaterThan(0);
          expect(
            Object.keys(option.effects).every((key) =>
              (ARENA_METRIC_IDS as readonly string[]).includes(key),
            ),
          ).toBe(true);
          // No option should be an unambiguously dominant free win: every
          // trade-off moves at least two metrics in a non-neutral way.
          expect(Object.keys(option.effects).length).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it("defines all five bounded metrics and valid related lessons", () => {
    for (const scenario of ARENA_SCENARIOS) {
      expect(scenario.metrics.map((metric) => metric.id)).toEqual([
        ...ARENA_METRIC_IDS,
      ]);
      for (const metric of scenario.metrics) {
        expect(metric.min).toBeLessThan(metric.max);
        expect(metric.initial).toBeGreaterThanOrEqual(metric.min);
        expect(metric.initial).toBeLessThanOrEqual(metric.max);
        expect(metric.weight).toBeGreaterThan(0);
        expect(metric.label.length).toBeGreaterThan(0);
        if (metric.direction === "higher-is-better") {
          expect(metric.good).toBeGreaterThan(metric.bad);
        } else {
          expect(metric.good).toBeLessThan(metric.bad);
        }
        expect(metric.good).toBeGreaterThanOrEqual(metric.min);
        expect(metric.good).toBeLessThanOrEqual(metric.max);
        expect(metric.bad).toBeGreaterThanOrEqual(metric.min);
        expect(metric.bad).toBeLessThanOrEqual(metric.max);
      }
      expect(scenario.recommendedLessons.length).toBeGreaterThanOrEqual(2);
      for (const lesson of scenario.recommendedLessons) {
        expect(lesson.courseSlug).toBe("system-design-basics");
        expect(lesson.lessonSlug.length).toBeGreaterThan(0);
      }
    }
  });

  it("does not import database, server or gamification code", async () => {
    const sources = await Promise.all(
      [
        "./catalog",
        "./engine",
        "./format",
        "./metrics",
        "./profile",
        "./types",
        "./access",
        "./scenarios/last-ticket",
        "./scenarios/friday-rush",
        "./scenarios/duplicate-message",
        "./scenarios/hot-key",
        "./scenarios/double-charge",
        "./scenarios/peak-season",
      ].map(async (modulePath) => {
        const loaded = await import(modulePath);
        return JSON.stringify(loaded);
      }),
    );
    const joined = sources.join(" ");
    expect(joined).not.toMatch(/prisma|xpEvent|learningEvidence|streak|quest/i);
  });
});

describe("Arena deterministic engine", () => {
  it("encodes and decodes choices with a version marker", () => {
    for (const scenario of ARENA_SCENARIOS) {
      const code = encodeArenaChoices(scenario, [0, 1, 2, 0]);
      expect(code).toBe(`v${ARENA_CODE_VERSION}-0120`);
      expect(decodeArenaChoices(scenario, code!)).toEqual([0, 1, 2, 0]);
      expect(decodeArenaResult(scenario, code!)?.choices).toEqual([0, 1, 2, 0]);
    }
  });

  it("rejects malformed, out-of-range, wrong-version and wrong-length codes", () => {
    const scenario = getArenaScenario("last-ticket")!;
    for (const code of [
      "",
      "v1-",
      "v1-000",
      "v1-00000",
      "v1-01x0",
      "v2-0000",
      "0000",
      "v1-0400",
      "v1--100",
    ]) {
      expect(decodeArenaChoices(scenario, code), code).toBeNull();
      expect(decodeArenaResult(scenario, code), code).toBeNull();
    }
    expect(encodeArenaChoices(scenario, [0, 0, 0])).toBeNull();
    expect(encodeArenaChoices(scenario, [0, 0, 9, 0])).toBeNull();
    expect(
      encodeArenaChoices(scenario, [0, 1.5, 0, 0]),
    ).toBeNull();
    expect(isValidChoiceList(scenario, [0, 1, 2, 4])).toBe(false);
  });

  it("is deterministic and keeps every possible path bounded", () => {
    for (const scenario of ARENA_SCENARIOS) {
      const paths = allPaths(scenario);
      expect(paths.length).toBeLessThanOrEqual(256);
      const scores = new Set<number>();

      for (const path of paths) {
        const first = evaluateArena(scenario, path)!;
        const second = evaluateArena(scenario, path)!;
        expect(second).toEqual(first);
        expect(first.code).toBe(encodeArenaChoices(scenario, path));
        expect(first.score).toBeGreaterThanOrEqual(0);
        expect(first.score).toBeLessThanOrEqual(100);
        expect(Number.isInteger(first.score)).toBe(true);
        expect(first.metrics).toEqual(metricsAfterChoices(scenario, path));
        expect(first.steps).toHaveLength(4);
        expect(first.dimensions).toHaveLength(ARENA_DIMENSIONS.length);

        for (const metric of scenario.metrics) {
          const value = first.metrics[metric.id];
          expect(Number.isFinite(value)).toBe(true);
          expect(value).toBeGreaterThanOrEqual(metric.min);
          expect(value).toBeLessThanOrEqual(metric.max);
        }
        for (const dimension of first.dimensions) {
          expect(dimension.value).toBeGreaterThanOrEqual(0);
          expect(dimension.value).toBeLessThanOrEqual(100);
          expect(dimension.label).toBe(ARENA_DIMENSION_LABELS[dimension.key]);
        }
        // Replaying the result code reproduces exactly the same evaluation.
        expect(decodeArenaResult(scenario, first.code)).toEqual(first);
        scores.add(first.score);
      }

      // Meaningful spread: choices must matter, and the best plan should
      // actually be able to stabilize the system.
      expect(scores.size).toBeGreaterThanOrEqual(8);
      expect(Math.max(...scores)).toBeGreaterThanOrEqual(75);
      expect(Math.min(...scores)).toBeLessThan(60);
    }
  });

  it("clamps effects to metric bounds and ignores NaN/Infinity", () => {
    const scenario = getArenaScenario("friday-rush")!;
    const initial = initialArenaMetrics(scenario);
    expect(initial.latency).toBe(6.8);
    const clamped = evaluateArena(scenario, [3, 3, 3, 3])!;
    for (const metric of scenario.metrics) {
      const value = clamped.metrics[metric.id];
      expect(value).toBeGreaterThanOrEqual(metric.min);
      expect(value).toBeLessThanOrEqual(metric.max);
    }
    expect(arenaMetricHealth(scenario.metrics[0]!, 999)).toBe(0);
    expect(arenaMetricHealth(scenario.metrics[0]!, -999)).toBe(1);
    expect(arenaMetricHealth(scenario.metrics[0]!, Number.NaN)).toBe(0);
    expect(scoreArenaMetrics(scenario.metrics, initial)).toBeGreaterThan(0);
  });

  it("keeps only changed deltas in resolved steps and explains outcomes", () => {
    const scenario = getArenaScenario("duplicate-message")!;
    const result = evaluateArena(scenario, [0, 0, 0, 0])!;
    for (const [index, step] of result.steps.entries()) {
      expect(step.stepId).toBe(scenario.steps[index]!.id);
      expect(step.deltas.length).toBeGreaterThan(0);
      for (const delta of step.deltas) {
        expect(delta.delta).not.toBe(0);
        if (delta.delta > 0) expect(delta.after).toBeGreaterThan(delta.before);
        else expect(delta.after).toBeLessThan(delta.before);
      }
    }
  });
});

describe("Arena profile and formatting", () => {
  it("selects a decision style from the strongest dimension, with a balanced fallback", () => {
    const make = (values: [number, number, number, number]): ArenaDimensionScore[] =>
      ARENA_DIMENSIONS.map((key, index) => ({
        key,
        label: ARENA_DIMENSION_LABELS[key],
        value: values[index]!,
      }));

    expect(selectArenaProfile(make([90, 20, 20, 20])).key).toBe("detective");
    expect(selectArenaProfile(make([20, 90, 20, 20])).key).toBe("architect");
    expect(selectArenaProfile(make([20, 20, 90, 20])).key).toBe("guardian");
    expect(selectArenaProfile(make([20, 20, 20, 90])).key).toBe("builder");
    expect(selectArenaProfile(make([70, 68, 20, 20])).key).toBe("pragmatist");
    expect(selectArenaProfile(make([0, 0, 0, 0])).key).toBe("pragmatist");
  });

  it("returns valid profiles and verdicts for every path", () => {
    const profiles = new Set<string>();
    const verdicts = new Set<string>();
    for (const scenario of ARENA_SCENARIOS) {
      for (const path of allPaths(scenario)) {
        const evaluation: ArenaEvaluation = evaluateArena(scenario, path)!;
        expect(evaluation.profile.title.length).toBeGreaterThan(0);
        expect(evaluation.profile.description.length).toBeGreaterThan(0);
        expect(evaluation.verdict.title.length).toBeGreaterThan(0);
        profiles.add(evaluation.profile.key);
        verdicts.add(evaluation.verdict.title);
      }
    }
    expect(profiles.size).toBeGreaterThanOrEqual(3);
    expect(verdicts.size).toBeGreaterThanOrEqual(2);
  });

  it("formats Persian numbers and metric deltas without Intl dependencies", () => {
    expect(formatArenaNumber(1234.5, 1)).toBe("۱٬۲۳۴٫۵");
    expect(formatArenaNumber(-2.2, 1)).toBe("−۲٫۲");
    expect(formatArenaNumber(0)).toBe("۰");
    expect(
      formatArenaMetricValue(
        { unit: "seconds", decimals: 1 },
        2.5,
      ),
    ).toBe("۲٫۵ ثانیه");
    expect(
      formatArenaMetricValue({ unit: "percent", decimals: 0 }, 34),
    ).toBe("۳۴٪");
    expect(
      formatArenaMetricDelta({ unit: "percent", decimals: 0 }, -8),
    ).toBe("−۸٪");
    expect(
      formatArenaMetricDelta({ unit: "seconds", decimals: 1 }, 0.3),
    ).toBe("+۰٫۳ ثانیه");
    expect(arenaHealthPercent(scenarioMetric("latency"), 0.2)).toBe(100);
    expect(arenaHealthPercent(scenarioMetric("latency"), 15)).toBe(0);
  });

  it("maps metric health to a written status so meaning is not colour-only", () => {
    expect(arenaHealthStatus(100)).toEqual({ key: "stable", label: "پایدار" });
    expect(arenaHealthStatus(70).key).toBe("stable");
    expect(arenaHealthStatus(69).key).toBe("fragile");
    expect(arenaHealthStatus(40).key).toBe("fragile");
    expect(arenaHealthStatus(39)).toEqual({ key: "critical", label: "بحرانی" });
  });

  it("builds deterministic public result and card paths", () => {
    expect(arenaCardPath("last-ticket", "v1-0120", "og")).toBe(
      "/arena/result/last-ticket/v1-0120/card?format=og",
    );
    expect(arenaCardPath("last-ticket", "v1-0120", "story", true)).toBe(
      "/arena/result/last-ticket/v1-0120/card?format=story&download=1",
    );
  });
});

function scenarioMetric(id: "latency") {
  return getArenaScenario("last-ticket")!.metrics.find(
    (metric) => metric.id === id,
  )!;
}
