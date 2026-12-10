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
    GREETING: ["واق! خوش برگشتی.", "دُمم را برایت تکان می‌دهم!"],
    CARE: ["نوازش خوبی بود!", "بیشتر نوازم کن، دوست دارم."],
    LESSON_COMPLETED: ["آفرین! یک درس دیگر تمام شد.", "هر درس تو را قوی‌تر می‌کند."],
    QUEST_COMPLETED: ["کوئست امروز را زدی!", "یک قدم دیگر جلو افتادی."],
  },
  CAT: {
    GREETING: ["میو… بالاخره برگشتی.", "برای تو جا باز کرده‌ام."],
    CARE: ["خرخر می‌کنم؛ ادامه بده.", "نوازش را دوست دارم."],
    LESSON_COMPLETED: ["یک درس دیگر؛ خوب بود.", "آرام و پیوسته پیش می‌روی."],
    QUEST_COMPLETED: ["کوئست را زدی؛ میو!", "امروز روز توست."],
  },
  CRAB: {
    GREETING: ["کلیک! خوش آمدی.", "چنگکم را برایت تکان می‌دهم."],
    CARE: ["کلیک کلیک! این را دوست دارم.", "باز هم نوازش؟ آری!"],
    LESSON_COMPLETED: ["درس دیگری فتح شد.", "قدم‌های کوچک، پیشرفت بزرگ."],
    QUEST_COMPLETED: ["کوئست امروز را گرفتی!", "یک قدم جلوتر در ساحل."],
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
