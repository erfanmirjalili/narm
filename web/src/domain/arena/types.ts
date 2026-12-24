/**
 * Narm Arena — shared, dependency-free types for the public system-design
 * crisis simulator. Arena is intentionally isolated from XP, streaks, pets,
 * quests, evidence and the database; it only turns a small set of decisions
 * into deterministic simulated outcomes.
 */

export const ARENA_DIMENSIONS = [
  "diagnosis",
  "architecture",
  "reliability",
  "execution",
] as const;
export type ArenaDimension = (typeof ARENA_DIMENSIONS)[number];

export const ARENA_METRIC_IDS = [
  "latency",
  "load",
  "errorRate",
  "integrity",
  "cost",
] as const;
export type ArenaMetricId = (typeof ARENA_METRIC_IDS)[number];
export type ArenaMetrics = Record<ArenaMetricId, number>;

export type ArenaMetricDefinition = {
  id: ArenaMetricId;
  /** Scenario-specific Persian label, e.g. «بار پایگاه داده». */
  label: string;
  unit: "seconds" | "percent";
  direction: "higher-is-better" | "lower-is-better";
  initial: number;
  min: number;
  max: number;
  /** Value at or beyond which this metric counts as fully healthy. */
  good: number;
  /** Value at or beyond which this metric counts as a full crisis. */
  bad: number;
  /** Relative contribution to the 0–100 health score. */
  weight: number;
  decimals: number;
};

export type ArenaOption = {
  id: string;
  label: string;
  /** Short one-line explanation shown under the option label. */
  description: string;
  effects: Partial<ArenaMetrics>;
  signals: Partial<Record<ArenaDimension, number>>;
  /** Immediate consequence shown after choosing this option. */
  outcome: string;
};

export type ArenaStep = {
  id: string;
  prompt: string;
  context?: string;
  options: ArenaOption[];
};

export type ArenaLessonLink = {
  courseSlug: string;
  lessonSlug: string;
  title: string;
};

export type ArenaScenarioAccess = "PUBLIC" | "LEARNER";

export type ArenaScenarioKind = "PUBLIC" | "TOPIC" | "CUMULATIVE";

export type ArenaScenario = {
  slug: string;
  title: string;
  englishTitle: string;
  hook: string;
  summary: string;
  durationLabel: string;
  metrics: ArenaMetricDefinition[];
  steps: ArenaStep[];
  recommendedLessons: ArenaLessonLink[];
  /** Public scenarios are playable without an account. Learner scenarios
   * require signing in and completing every lesson in `requiredLessons`. */
  access: ArenaScenarioAccess;
  /** Topic scenarios focus on one lesson cluster; the cumulative scenario
   * combines all three clusters as a capstone. */
  kind: ArenaScenarioKind;
  /** Lessons that must be completed before a learner scenario unlocks. */
  requiredLessons: ArenaLessonLink[];
};

export type ArenaDimensionScore = {
  key: ArenaDimension;
  label: string;
  value: number;
};

export type ArenaVerdict = {
  title: string;
  description: string;
};

export type ArenaMetricDelta = {
  metricId: ArenaMetricId;
  label: string;
  unit: ArenaMetricDefinition["unit"];
  decimals: number;
  before: number;
  after: number;
  delta: number;
  /** null when nothing changed, true for a healthy move, false otherwise. */
  improved: boolean | null;
};

export type ArenaResolvedStep = {
  stepId: string;
  prompt: string;
  optionId: string;
  optionLabel: string;
  outcome: string;
  deltas: ArenaMetricDelta[];
};

export type ArenaEvaluation = {
  code: string;
  choices: number[];
  initialMetrics: ArenaMetrics;
  metrics: ArenaMetrics;
  score: number;
  dimensions: ArenaDimensionScore[];
  profile: ArenaProfile;
  verdict: ArenaVerdict;
  steps: ArenaResolvedStep[];
};

export type ArenaProfileKey =
  | "detective"
  | "architect"
  | "guardian"
  | "builder"
  | "pragmatist";

export type ArenaProfile = {
  key: ArenaProfileKey;
  title: string;
  englishTitle: string;
  tagline: string;
  description: string;
};

export const ARENA_CARD_FORMATS = ["story", "square", "og"] as const;
export type ArenaCardFormat = (typeof ARENA_CARD_FORMATS)[number];
