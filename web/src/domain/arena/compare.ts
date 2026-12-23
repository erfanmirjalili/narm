import { formatArenaNumber } from "./format";
import { getArenaScenario } from "./catalog";
import { decodeArenaResult } from "./engine";
import type { ArenaEvaluation, ArenaScenario } from "./types";

/**
 * Async Arena comparison (Package B3). Two people can compare results by
 * sharing the existing `v1-…` result link; the server only decodes the codes
 * with the same deterministic engine. No account data from the friend is read.
 */

export const ARENA_COMPARE_CAVEAT =
  "این مقایسه فقط دو نتیجهٔ منتشرشده با کد آرنا را کنار هم می‌گذارد؛ هیچ داده‌ای از حساب دوستت خوانده نمی‌شود و به XP یا رتبه اثری ندارد.";

const RESULT_LINK_PATTERN = /\/arena\/result\/([^/?#\s]+)\/(v\d+-[0-9]+)/i;
const SLUG_CODE_PATTERN = /^([a-z0-9-]+)\/(v\d+-[0-9]+)$/i;
const PLAIN_CODE_PATTERN = /^v\d+-[0-9]+$/i;

/**
 * Accepts a full result URL, `scenario/code`, or a plain `v1-…` code (paired
 * with the fallback scenario). Returns the normalized scenario and code only
 * when the deterministic engine can decode it.
 */
export function parseArenaShareInput(
  raw: string,
  fallbackScenarioSlug?: string,
): { scenarioSlug: string; code: string } | null {
  const input = raw.trim();
  if (input.length === 0 || input.length > 600) return null;

  let scenarioSlug: string | null = null;
  let code: string | null = null;

  const linkMatch = RESULT_LINK_PATTERN.exec(input);
  if (linkMatch) {
    try {
      scenarioSlug = decodeURIComponent(linkMatch[1]!);
    } catch {
      return null;
    }
    code = linkMatch[2]!;
  } else {
    const slugMatch = SLUG_CODE_PATTERN.exec(input);
    if (slugMatch) {
      scenarioSlug = slugMatch[1]!;
      code = slugMatch[2]!;
    } else if (PLAIN_CODE_PATTERN.test(input)) {
      scenarioSlug = fallbackScenarioSlug ?? null;
      code = input;
    }
  }

  if (!scenarioSlug || !code) return null;
  const scenario = getArenaScenario(scenarioSlug);
  if (!scenario) return null;
  const evaluation = decodeArenaResult(scenario, code);
  if (!evaluation) return null;
  return { scenarioSlug: scenario.slug, code: evaluation.code };
}

export type ArenaComparisonRow = {
  key: string;
  label: string;
  mine: number;
  theirs: number;
  /** Positive means the viewer ("mine") is ahead on this row. */
  delta: number;
};

export type ArenaComparison = {
  scenarioSlug: string;
  scenarioTitle: string;
  mine: {
    code: string;
    score: number;
    profileKey: string;
    profileTitle: string;
  };
  theirs: {
    code: string;
    score: number;
    profileKey: string;
    profileTitle: string;
  };
  rows: ArenaComparisonRow[];
  lead: "mine" | "theirs" | "tie";
  scoreDelta: number;
  summary: string;
};

export function compareArenaEvaluations(
  scenario: ArenaScenario,
  mine: ArenaEvaluation,
  theirs: ArenaEvaluation,
): ArenaComparison {
  const scoreDelta = mine.score - theirs.score;
  const lead: ArenaComparison["lead"] =
    scoreDelta > 0 ? "mine" : scoreDelta < 0 ? "theirs" : "tie";
  const summary =
    lead === "mine"
      ? `تو ${formatArenaNumber(Math.abs(scoreDelta))} امتیاز جلوتری.`
      : lead === "theirs"
        ? `نتیجهٔ دوستت ${formatArenaNumber(Math.abs(scoreDelta))} امتیاز جلوتر است.`
        : "امتیاز هر دو نتیجه برابر است.";

  const rows: ArenaComparisonRow[] = [
    {
      key: "score",
      label: "امتیاز نهایی",
      mine: mine.score,
      theirs: theirs.score,
      delta: scoreDelta,
    },
    ...mine.dimensions.map((dimension) => {
      const other =
        theirs.dimensions.find((item) => item.key === dimension.key)?.value ?? 0;
      return {
        key: dimension.key,
        label: dimension.label,
        mine: dimension.value,
        theirs: other,
        delta: dimension.value - other,
      };
    }),
  ];

  return {
    scenarioSlug: scenario.slug,
    scenarioTitle: scenario.title,
    mine: {
      code: mine.code,
      score: mine.score,
      profileKey: mine.profile.key,
      profileTitle: mine.profile.title,
    },
    theirs: {
      code: theirs.code,
      score: theirs.score,
      profileKey: theirs.profile.key,
      profileTitle: theirs.profile.title,
    },
    rows,
    lead,
    scoreDelta,
    summary,
  };
}

export function compareArenaResults(input: {
  scenarioSlug: string;
  mineCode: string;
  theirsCode: string;
}): ArenaComparison | null {
  const scenario = getArenaScenario(input.scenarioSlug);
  if (!scenario) return null;
  const mine = decodeArenaResult(scenario, input.mineCode);
  const theirs = decodeArenaResult(scenario, input.theirsCode);
  if (!mine || !theirs) return null;
  return compareArenaEvaluations(scenario, mine, theirs);
}
