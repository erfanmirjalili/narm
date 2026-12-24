import type { ArenaScenario } from "./types";
import { lastTicketScenario } from "./scenarios/last-ticket";
import { fridayRushScenario } from "./scenarios/friday-rush";
import { duplicateMessageScenario } from "./scenarios/duplicate-message";
import { hotKeyScenario } from "./scenarios/hot-key";
import { doubleChargeScenario } from "./scenarios/double-charge";
import { peakSeasonScenario } from "./scenarios/peak-season";

/**
 * The full Arena catalog. Scenario slugs and option order are part of the
 * shareable result code contract: changing them requires bumping the code
 * version in `engine.ts` so old links keep working.
 */
export const ARENA_SCENARIOS: readonly ArenaScenario[] = [
  lastTicketScenario,
  fridayRushScenario,
  duplicateMessageScenario,
  hotKeyScenario,
  doubleChargeScenario,
  peakSeasonScenario,
];

/** Playable without an account; never gated by lessons. */
export const PUBLIC_ARENA_SCENARIOS: readonly ArenaScenario[] =
  ARENA_SCENARIOS.filter((scenario) => scenario.access === "PUBLIC");

/** Require a signed-in learner and completion of `requiredLessons`. */
export const LEARNER_ARENA_SCENARIOS: readonly ArenaScenario[] =
  ARENA_SCENARIOS.filter((scenario) => scenario.access === "LEARNER");

export const ARENA_FEATURED_SLUG = "last-ticket";

export function getArenaScenario(slug: string): ArenaScenario | null {
  return ARENA_SCENARIOS.find((scenario) => scenario.slug === slug) ?? null;
}

export function featuredArenaScenario(): ArenaScenario {
  return (
    ARENA_SCENARIOS.find((scenario) => scenario.slug === ARENA_FEATURED_SLUG) ??
    ARENA_SCENARIOS[0]!
  );
}
