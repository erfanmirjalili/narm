import { formatFaNumber } from "@/domain/format";
import { ARENA_SCENARIOS, getArenaScenario } from "./catalog";
import { decodeArenaResult } from "./engine";
import { ARENA_PROFILES } from "./profile";
import { ARENA_DIMENSIONS, type ArenaDimension, type ArenaProfileKey } from "./types";

/**
 * Opt-in Arena decision profile (Package B2).
 *
 * Only results a signed-in learner explicitly saved are summarized here. The
 * profile is content about four simulated decisions, not a personality test,
 * job-readiness claim or leaderboard signal.
 */

export const ARENA_PROFILE_CAVEAT =
  "این خلاصه فقط از نتیجه‌های ذخیره‌شدهٔ آرنا ساخته می‌شود؛ نتیجه‌های سناریوهای یادگیرنده خودکار و نتیجه‌های عمومی را خودت ذخیره می‌کنی. ارزیابی روان‌شناختی یا شغلی نیست و به XP، استریک یا رتبه وصل نمی‌شود.";

export type SavedArenaEvidence = {
  scenarioSlug: string;
  code: string;
  savedAt: Date;
};

export type ArenaProfileCount = {
  key: ArenaProfileKey;
  title: string;
  count: number;
  percent: number;
};

export type ArenaDimensionAverage = {
  key: ArenaDimension;
  /** Persian label comes from the shared arena profile module. */
  value: number;
};

export type SavedArenaProfileView = {
  total: number;
  averageScore: number;
  bestScore: number;
  dominantProfileKey: ArenaProfileKey;
  dominantProfileTitle: string;
  dominantProfileCount: number;
  profileCounts: ArenaProfileCount[];
  dimensionAverages: ArenaDimensionAverage[];
  scenarios: { slug: string; title: string; count: number }[];
  latest: {
    scenarioSlug: string;
    scenarioTitle: string;
    code: string;
    score: number;
    profileKey: ArenaProfileKey;
    profileTitle: string;
    savedAt: Date;
  } | null;
};

type DecodedEvidence = SavedArenaEvidence & {
  scenarioTitle: string;
  score: number;
  profileKey: ArenaProfileKey;
  profileTitle: string;
  dimensions: { key: ArenaDimension; value: number }[];
};

function decodeEvidence(rows: readonly SavedArenaEvidence[]): DecodedEvidence[] {
  const decoded: DecodedEvidence[] = [];
  for (const row of rows) {
    const scenario = getArenaScenario(row.scenarioSlug);
    const evaluation = scenario ? decodeArenaResult(scenario, row.code) : null;
    if (!scenario || !evaluation) continue;
    decoded.push({
      ...row,
      code: evaluation.code,
      scenarioTitle: scenario.title,
      score: evaluation.score,
      profileKey: evaluation.profile.key,
      profileTitle: evaluation.profile.title,
      dimensions: evaluation.dimensions.map((dimension) => ({
        key: dimension.key,
        value: dimension.value,
      })),
    });
  }
  return decoded;
}

export function summarizeSavedArena(
  rows: readonly SavedArenaEvidence[],
): SavedArenaProfileView | null {
  if (rows.length === 0) return null;
  const decoded = decodeEvidence(rows);
  if (decoded.length === 0) return null;

  const total = decoded.length;
  const scoreSum = decoded.reduce((sum, row) => sum + row.score, 0);
  const bestScore = Math.max(...decoded.map((row) => row.score));

  const ordered = [...decoded].sort(
    (a, b) => b.savedAt.getTime() - a.savedAt.getTime(),
  );
  const latest = ordered[0]!;

  const counts = new Map<ArenaProfileKey, number>();
  for (const row of decoded) {
    counts.set(row.profileKey, (counts.get(row.profileKey) ?? 0) + 1);
  }

  const profileCounts: ArenaProfileCount[] = (
    Object.keys(ARENA_PROFILES) as ArenaProfileKey[]
  )
    .map((key) => ({
      key,
      title: ARENA_PROFILES[key].title,
      count: counts.get(key) ?? 0,
      percent: Math.round(((counts.get(key) ?? 0) / total) * 100),
    }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count);

  const dominantProfileKey =
    profileCounts[0]?.key ?? latest.profileKey;

  const dimensionAverages: ArenaDimensionAverage[] = ARENA_DIMENSIONS.map(
    (key) => {
      const sum = decoded.reduce((totalValue, row) => {
        const value =
          row.dimensions.find((dimension) => dimension.key === key)?.value ?? 0;
        return totalValue + value;
      }, 0);
      return { key, value: Math.round(sum / total) };
    },
  );

  const scenarioCounts = new Map<string, { slug: string; title: string; count: number }>();
  for (const row of decoded) {
    const existing = scenarioCounts.get(row.scenarioSlug);
    if (existing) existing.count += 1;
    else
      scenarioCounts.set(row.scenarioSlug, {
        slug: row.scenarioSlug,
        title: row.scenarioTitle,
        count: 1,
      });
  }

  return {
    total,
    averageScore: Math.round(scoreSum / total),
    bestScore,
    dominantProfileKey,
    dominantProfileTitle: ARENA_PROFILES[dominantProfileKey].title,
    dominantProfileCount: counts.get(dominantProfileKey) ?? 0,
    profileCounts,
    dimensionAverages,
    scenarios: [...scenarioCounts.values()],
    latest: {
      scenarioSlug: latest.scenarioSlug,
      scenarioTitle: latest.scenarioTitle,
      code: latest.code,
      score: latest.score,
      profileKey: latest.profileKey,
      profileTitle: latest.profileTitle,
      savedAt: latest.savedAt,
    },
  };
}

export function describeSavedArenaProfile(
  view: SavedArenaProfileView,
): string {
  return `${formatFaNumber(view.total)} نتیجهٔ ذخیره‌شده · میانگین ${formatFaNumber(view.averageScore)} از ۱۰۰ · سبک غالب «${view.dominantProfileTitle}»`;
}

/** Validates a scenario/code pair from a save request. */
export function isValidSavedArenaCode(
  scenarioSlug: string,
  code: string,
): boolean {
  const scenario = getArenaScenario(scenarioSlug);
  if (!scenario) return false;
  return decodeArenaResult(scenario, code) !== null;
}

export const ARENA_SCENARIO_SLUGS = ARENA_SCENARIOS.map((scenario) => scenario.slug);
