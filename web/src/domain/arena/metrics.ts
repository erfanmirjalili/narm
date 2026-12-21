import {
  ARENA_METRIC_IDS,
  type ArenaMetricDefinition,
  type ArenaMetricId,
} from "./types";

/**
 * Every scenario uses the same five simulation dimensions so a result card and
 * the shared engine can stay simple, while the label and starting value are
 * tailored to the story (tickets, traffic spike, or duplicate messages).
 */
const METRIC_BASE: Record<
  ArenaMetricId,
  Omit<ArenaMetricDefinition, "id" | "label" | "initial">
> = {
  latency: {
    unit: "seconds",
    direction: "lower-is-better",
    min: 0.2,
    max: 15,
    good: 2,
    bad: 8,
    weight: 0.22,
    decimals: 1,
  },
  load: {
    unit: "percent",
    direction: "lower-is-better",
    min: 0,
    max: 100,
    good: 55,
    bad: 95,
    weight: 0.18,
    decimals: 0,
  },
  errorRate: {
    unit: "percent",
    direction: "lower-is-better",
    min: 0,
    max: 100,
    good: 3,
    bad: 30,
    weight: 0.2,
    decimals: 0,
  },
  integrity: {
    unit: "percent",
    direction: "higher-is-better",
    min: 0,
    max: 100,
    good: 96,
    bad: 60,
    weight: 0.25,
    decimals: 0,
  },
  cost: {
    unit: "percent",
    direction: "lower-is-better",
    min: 0,
    max: 100,
    good: 45,
    bad: 85,
    weight: 0.15,
    decimals: 0,
  },
};

export type ArenaMetricSeed = Record<
  ArenaMetricId,
  { label: string; initial: number }
>;

export function defineArenaMetrics(
  seeds: ArenaMetricSeed,
): ArenaMetricDefinition[] {
  return ARENA_METRIC_IDS.map((id) => ({
    id,
    ...METRIC_BASE[id],
    label: seeds[id].label,
    initial: seeds[id].initial,
  }));
}
