import { describe, expect, it } from "vitest";
import {
  ARENA_COMPARE_CAVEAT,
  compareArenaEvaluations,
  compareArenaResults,
  parseArenaShareInput,
} from "./compare";
import { getArenaScenario } from "./catalog";
import { decodeArenaResult, encodeArenaChoices, evaluateArena } from "./engine";

const scenario = getArenaScenario("last-ticket")!;
const other = getArenaScenario("friday-rush")!;

const pathA = [0, 0, 0, 0];
const pathB = scenario.steps.map((step) => step.options.length - 1);
const codeA = encodeArenaChoices(scenario, pathA)!;
const codeB = encodeArenaChoices(scenario, pathB)!;

describe("parseArenaShareInput", () => {
  it("parses a full result URL", () => {
    const parsed = parseArenaShareInput(
      `https://narm.example/arena/result/last-ticket/${codeA}`,
    );
    expect(parsed).toEqual({ scenarioSlug: "last-ticket", code: codeA });
    expect(
      parseArenaShareInput(`/arena/result/last-ticket/${codeA}?utm=x`),
    ).toEqual({ scenarioSlug: "last-ticket", code: codeA });
  });

  it("parses scenario/code and a plain code with a fallback scenario", () => {
    expect(parseArenaShareInput(`last-ticket/${codeA}`)).toEqual({
      scenarioSlug: "last-ticket",
      code: codeA,
    });
    expect(parseArenaShareInput(codeA, "last-ticket")).toEqual({
      scenarioSlug: "last-ticket",
      code: codeA,
    });
    expect(parseArenaShareInput(codeA)).toBeNull();
  });

  it("rejects malformed percent-encoding without throwing", () => {
    for (const input of [
      "/arena/result/bad%ZZ/v1-0000",
      "/arena/result/%E0%A4%A/v1-0000",
      "https://narm.example/arena/result/%/v1-0000",
    ]) {
      expect(parseArenaShareInput(input, "last-ticket"), input).toBeNull();
    }
  });

  it("rejects invalid, unknown-scenario and oversized input", () => {
    for (const input of [
      "",
      "   ",
      "v1-9999",
      `missing/${codeA}`,
      `last-ticket/${codeA} extra`,
      `https://narm.example/arena/result/last-ticket/v2-0000`,
      "x".repeat(601),
    ]) {
      expect(parseArenaShareInput(input, "last-ticket"), input).toBeNull();
    }
  });
});

describe("compareArenaResults", () => {
  it("compares two valid results of the same scenario", () => {
    const comparison = compareArenaResults({
      scenarioSlug: "last-ticket",
      mineCode: codeA,
      theirsCode: codeB,
    });
    expect(comparison).not.toBeNull();
    const evalA = decodeArenaResult(scenario, codeA)!;
    const evalB = decodeArenaResult(scenario, codeB)!;
    expect(comparison!.scenarioSlug).toBe("last-ticket");
    expect(comparison!.mine.score).toBe(evalA.score);
    expect(comparison!.theirs.score).toBe(evalB.score);
    expect(comparison!.scoreDelta).toBe(evalA.score - evalB.score);
    expect(comparison!.lead).toBe(
      evalA.score > evalB.score ? "mine" : evalA.score < evalB.score ? "theirs" : "tie",
    );
    expect(comparison!.rows.map((row) => row.key)).toEqual([
      "score",
      "diagnosis",
      "architecture",
      "reliability",
      "execution",
    ]);
    for (const row of comparison!.rows) {
      expect(row.delta).toBe(row.mine - row.theirs);
    }
  });

  it("reports a tie for identical codes", () => {
    const comparison = compareArenaResults({
      scenarioSlug: "last-ticket",
      mineCode: codeA,
      theirsCode: codeA,
    });
    expect(comparison!.lead).toBe("tie");
    expect(comparison!.scoreDelta).toBe(0);
    expect(comparison!.rows.every((row) => row.delta === 0)).toBe(true);
  });

  it("returns null for unknown scenario or malformed codes", () => {
    expect(
      compareArenaResults({
        scenarioSlug: "missing",
        mineCode: codeA,
        theirsCode: codeB,
      }),
    ).toBeNull();
    expect(
      compareArenaResults({
        scenarioSlug: "last-ticket",
        mineCode: codeA,
        theirsCode: "v1-9999",
      }),
    ).toBeNull();
    expect(
      compareArenaResults({
        scenarioSlug: "last-ticket",
        mineCode: codeA,
        theirsCode: encodeArenaChoices(other, [0, 0, 0, 0])!,
      }),
    ).not.toBeNull(); // paths may coincidentally be valid for both, but engine decodes for the requested scenario.
  });
});

describe("compareArenaEvaluations", () => {
  it("summarizes the lead in Persian and keeps the caveat", () => {
    const mine = evaluateArena(scenario, pathA)!;
    const theirs = evaluateArena(scenario, pathB)!;
    const comparison = compareArenaEvaluations(scenario, mine, theirs);
    expect(comparison.scenarioTitle).toBe(scenario.title);
    expect(comparison.mine.profileTitle).toBe(mine.profile.title);
    expect(comparison.theirs.profileTitle).toBe(theirs.profile.title);
    expect(comparison.summary.length).toBeGreaterThan(0);
    expect(ARENA_COMPARE_CAVEAT).toContain("XP");
  });
});
