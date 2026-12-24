/**
 * Seed data for Study Pet reactions (S4-D).
 *
 * The database is the source of truth at runtime; this module only builds the
 * idempotent seed rows. Every species × stage × event has two pre-written texts
 * so the deterministic picker can avoid an immediate repeat. No AI, no
 * user-generated text and no XP are involved.
 */

import {
  PET_EVENTS,
  PET_SPECIES,
  PET_STAGES,
  type PetEvent,
  type PetSpecies,
  type PetStage,
} from "@/domain/pet";

type SpeciesTexts = Record<PetEvent, readonly [string, string]>;

const TEXTS: Record<PetSpecies, SpeciesTexts> = {
  DOG: {
    GREETING: ["واق! خوش برگشتی!", "سلام! دلم برات تنگ شده بود!"],
    CARE: ["آخیش! نوازش خوبی بود!", "بازم نوازم کن!"],
    LESSON_COMPLETED: ["آفرین! عالی بودی!", "Wowwwww! یه درس دیگه تموم شد!"],
    QUEST_COMPLETED: ["ایول! کوئست تموم شد!", "یه قدم دیگه جلو افتادی!"],
  },
  CAT: {
    GREETING: ["میو! خوش برگشتی!", "میو… دلم برات تنگ شده بود!"],
    CARE: ["خرخر… نوازش خوبی بود!", "بازم نوازم کن!"],
    LESSON_COMPLETED: ["آفرین! عالی بودی!", "میو! یه درس دیگه تموم شد!"],
    QUEST_COMPLETED: ["ایول! کوئست تموم شد!", "میو! امروز روز توئه!"],
  },
};

export type PetReactionSeedRow = {
  code: string;
  species: PetSpecies;
  stage: PetStage;
  event: PetEvent;
  text: string;
  weight: number;
};

export const PET_REACTION_SEED: readonly PetReactionSeedRow[] = PET_SPECIES.flatMap(
  (species) =>
    PET_STAGES.flatMap((stage) =>
      PET_EVENTS.flatMap((event) =>
        TEXTS[species][event].map((text, index) => ({
          code: `${species}_${stage}_${event}_${index + 1}`,
          species,
          stage,
          event,
          text,
          weight: index === 0 ? 3 : 1,
        })),
      ),
    ),
);

/** Codes the seed owns, so stale rows from an older seed can be pruned. */
export const PET_REACTION_CODES = PET_REACTION_SEED.map((row) => row.code);
