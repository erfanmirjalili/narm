import "server-only";

/**
 * Runtime feature flags for the Sprint 6 MVP. Missing values default to on so
 * local, test and existing deployments keep working after the additive
 * migration; `"false"`, `"0"`, `"off"` and `"no"` turn a feature off.
 *
 * Both UI rendering and server mutations check these flags. Turning a feature
 * off never removes evidence, XP events or case rows, and never needs a reverse
 * migration.
 */

export type FeatureName =
  | "caseFiles"
  | "petMistakes"
  | "conceptualFeedback"
  | "arena";

const ENV_KEYS: Record<FeatureName, string> = {
  caseFiles: "FEATURE_CASE_FILES",
  petMistakes: "FEATURE_PET_MISTAKES",
  conceptualFeedback: "FEATURE_CONCEPTUAL_FEEDBACK",
  arena: "FEATURE_ARENA",
};

const DISABLED_VALUES = new Set(["false", "0", "off", "no"]);

export function isFeatureEnabled(name: FeatureName): boolean {
  const raw = process.env[ENV_KEYS[name]];
  if (raw === undefined) return true;
  return !DISABLED_VALUES.has(raw.trim().toLowerCase());
}
