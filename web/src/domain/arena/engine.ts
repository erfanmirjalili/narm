import {
  ARENA_METRIC_IDS,
  type ArenaDimension,
  type ArenaDimensionScore,
  type ArenaEvaluation,
  type ArenaMetricDefinition,
  type ArenaMetricDelta,
  type ArenaMetrics,
  type ArenaResolvedStep,
  type ArenaScenario,
} from "./types";
import {
  ARENA_DIMENSION_LABELS,
  arenaVerdictFor,
  selectArenaProfile,
} from "./profile";

/**
 * Pure, deterministic Arena engine. The live runner, the shared result page
 * and the image card all call this same module, so a result code always
 * reproduces the same metrics, score and decision style.
 *
 * The code carries only the chosen option indices, prefixed with the content
 * version (`v1-`). It is not a cryptographic signature: anyone can craft a
 * valid sequence, but there is no XP, prize or server-side stake involved.
 */
export const ARENA_CODE_VERSION = 1;

const CODE_PREFIX = `v${ARENA_CODE_VERSION}-`;

function roundMetric(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function clampMetric(def: ArenaMetricDefinition, value: number): number {
  const safe = Number.isFinite(value) ? value : def.initial;
  return roundMetric(Math.min(def.max, Math.max(def.min, safe)));
}

export function initialArenaMetrics(scenario: ArenaScenario): ArenaMetrics {
  const metrics = {} as ArenaMetrics;
  for (const def of scenario.metrics) metrics[def.id] = def.initial;
  return metrics;
}

export function applyArenaEffects(
  definitions: ArenaMetricDefinition[],
  metrics: ArenaMetrics,
  effects: Partial<ArenaMetrics>,
): ArenaMetrics {
  const next = { ...metrics };
  for (const def of definitions) {
    const effect = effects[def.id];
    if (effect === undefined || !Number.isFinite(effect)) continue;
    next[def.id] = clampMetric(def, next[def.id] + effect);
  }
  return next;
}

/**
 * Replays any prefix of decisions. The runner uses it for live metrics after
 * each step; evaluation uses the full path through `evaluateArena`.
 */
export function metricsAfterChoices(
  scenario: ArenaScenario,
  choices: number[],
): ArenaMetrics {
  let metrics = initialArenaMetrics(scenario);
  for (let index = 0; index < scenario.steps.length; index += 1) {
    const choice = choices[index];
    if (choice === undefined) break;
    const option = scenario.steps[index]?.options[choice];
    if (!option) break;
    metrics = applyArenaEffects(scenario.metrics, metrics, option.effects);
  }
  return metrics;
}

export function isValidChoiceList(
  scenario: ArenaScenario,
  choices: number[],
): boolean {
  if (choices.length !== scenario.steps.length) return false;
  return choices.every((choice, index) => {
    if (!Number.isInteger(choice)) return false;
    const options = scenario.steps[index]?.options ?? [];
    return choice >= 0 && choice < options.length;
  });
}

export function encodeArenaChoices(
  scenario: ArenaScenario,
  choices: number[],
): string | null {
  if (!isValidChoiceList(scenario, choices)) return null;
  // The compact code uses one digit per step, so the authored scenarios are
  // deliberately capped at four options per step.
  if (scenario.steps.some((step) => step.options.length > 4)) return null;
  return `${CODE_PREFIX}${choices.join("")}`;
}

export function decodeArenaChoices(
  scenario: ArenaScenario,
  code: string,
): number[] | null {
  if (!code.startsWith(CODE_PREFIX)) return null;
  const digits = code.slice(CODE_PREFIX.length);
  if (digits.length !== scenario.steps.length) return null;
  if (!/^[0-3]+$/.test(digits)) return null;

  const choices = [...digits].map(Number);
  return isValidChoiceList(scenario, choices) ? choices : null;
}

export function arenaMetricHealth(
  def: ArenaMetricDefinition,
  value: number,
): number {
  if (!Number.isFinite(value)) return 0;

  // Health is measured against a realistic operating band rather than the
  // absolute min/max. A 60% CPU load under a crisis is acceptable; 95% is not.
  const bounded = Math.min(def.max, Math.max(def.min, value));
  const span = Math.abs(def.bad - def.good);
  if (span <= 0) return 0;
  const ratio =
    def.direction === "higher-is-better"
      ? (bounded - def.bad) / (def.good - def.bad)
      : (def.bad - bounded) / (def.bad - def.good);
  return Math.min(1, Math.max(0, ratio));
}

export function scoreArenaMetrics(
  definitions: ArenaMetricDefinition[],
  metrics: ArenaMetrics,
): number {
  const totalWeight = definitions.reduce(
    (sum, def) => sum + Math.max(0, def.weight),
    0,
  );
  if (totalWeight <= 0) return 0;

  const weighted = definitions.reduce(
    (sum, def) => sum + arenaMetricHealth(def, metrics[def.id]) * Math.max(0, def.weight),
    0,
  );
  return Math.min(100, Math.max(0, Math.round((weighted / totalWeight) * 100)));
}

export function scoreArenaDimensions(
  scenario: ArenaScenario,
  choices: number[],
): ArenaDimensionScore[] {
  const dimensions = Object.keys(ARENA_DIMENSION_LABELS) as ArenaDimension[];
  const raw: Record<ArenaDimension, number> = {
    diagnosis: 0,
    architecture: 0,
    reliability: 0,
    execution: 0,
  };
  const maxPotential: Record<ArenaDimension, number> = {
    diagnosis: 0,
    architecture: 0,
    reliability: 0,
    execution: 0,
  };

  scenario.steps.forEach((step, stepIndex) => {
    const choice = choices[stepIndex];

    for (const dimension of dimensions) {
      const stepMax = step.options.reduce(
        (best, option) => Math.max(best, option.signals[dimension] ?? 0),
        0,
      );
      maxPotential[dimension] += stepMax;

      if (choice === undefined) continue;
      const option = step.options[choice];
      raw[dimension] += option?.signals[dimension] ?? 0;
    }
  });

  return dimensions.map((key) => ({
    key,
    label: ARENA_DIMENSION_LABELS[key],
    value:
      maxPotential[key] > 0
        ? Math.min(100, Math.max(0, Math.round((raw[key] / maxPotential[key]) * 100)))
        : 0,
  }));
}

export function diffArenaMetrics(
  definitions: ArenaMetricDefinition[],
  before: ArenaMetrics,
  after: ArenaMetrics,
): ArenaMetricDelta[] {
  return definitions.map((def) => {
    const prior = before[def.id];
    const next = after[def.id];
    const delta = roundMetric(next - prior);
    const improved =
      delta === 0
        ? null
        : def.direction === "higher-is-better"
          ? delta > 0
          : delta < 0;

    return {
      metricId: def.id,
      label: def.label,
      unit: def.unit,
      decimals: def.decimals,
      before: prior,
      after: next,
      delta,
      improved,
    };
  });
}

export function evaluateArena(
  scenario: ArenaScenario,
  choices: number[],
): ArenaEvaluation | null {
  const code = encodeArenaChoices(scenario, choices);
  if (!code) return null;

  const initialMetrics = initialArenaMetrics(scenario);
  let running = initialMetrics;
  const resolvedSteps: ArenaResolvedStep[] = [];

  scenario.steps.forEach((step, index) => {
    const choice = choices[index]!;
    const option = step.options[choice]!;
    const before = running;
    const after = applyArenaEffects(scenario.metrics, running, option.effects);

    resolvedSteps.push({
      stepId: step.id,
      prompt: step.prompt,
      optionId: option.id,
      optionLabel: option.label,
      outcome: option.outcome,
      deltas: diffArenaMetrics(scenario.metrics, before, after).filter(
        (delta) => delta.delta !== 0,
      ),
    });
    running = after;
  });

  const score = scoreArenaMetrics(scenario.metrics, running);
  const dimensions = scoreArenaDimensions(scenario, choices);

  return {
    code,
    choices: [...choices],
    initialMetrics,
    metrics: running,
    score,
    dimensions,
    profile: selectArenaProfile(dimensions),
    verdict: arenaVerdictFor(score),
    steps: resolvedSteps,
  };
}

export function decodeArenaResult(
  scenario: ArenaScenario,
  code: string,
): ArenaEvaluation | null {
  const choices = decodeArenaChoices(scenario, code);
  if (!choices) return null;
  return evaluateArena(scenario, choices);
}

export function arenaScenarioPath(slug: string): string {
  return `/arena/${encodeURIComponent(slug)}`;
}

export function arenaResultPath(scenarioSlug: string, code: string): string {
  return `/arena/result/${encodeURIComponent(scenarioSlug)}/${encodeURIComponent(code)}`;
}

export function arenaCardPath(
  scenarioSlug: string,
  code: string,
  format: "story" | "square" | "og",
  download = false,
): string {
  const query = `format=${format}${download ? "&download=1" : ""}`;
  return `${arenaResultPath(scenarioSlug, code)}/card?${query}`;
}

/** Used by tests and validation to ensure every metric definition is present. */
export function hasAllArenaMetrics(definitions: ArenaMetricDefinition[]): boolean {
  const ids = new Set(definitions.map((def) => def.id));
  return ARENA_METRIC_IDS.every((id) => ids.has(id));
}
