import type { ArenaScenario } from "./types";
import { lastTicketScenario } from "./scenarios/last-ticket";
import { fridayRushScenario } from "./scenarios/friday-rush";
import { duplicateMessageScenario } from "./scenarios/duplicate-message";
import { hotKeyScenario } from "./scenarios/hot-key";

/**
 * The public Arena catalog. Scenario slugs and option order are part of the
 * shareable result code contract: changing them requires bumping the code
 * version in `engine.ts` so old links keep working.
 */
export const ARENA_SCENARIOS: readonly ArenaScenario[] = [
  lastTicketScenario,
  fridayRushScenario,
  duplicateMessageScenario,
  hotKeyScenario,
];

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
