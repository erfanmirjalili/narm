/**
 * Study Pet identity and presentation rules — pure and dependency-free.
 *
 * The companion's growth, personality, daily wish, memories and keepsakes
 * live in `src/domain/companion.ts`. This module keeps the shared identity
 * (species/stage types and labels), legacy reaction data, deterministic
 * reaction picker, mood and quiet-hours helpers used across the app.
 *
 * The only XP effect of the pet remains the tiny `pet_bond` bonus on the first
 * completed lesson of a local day, already clamped by the global daily cap.
 * Nothing in this module writes XP, scores or access decisions.
 */

export const PET_SPECIES = ["DOG", "CAT", "CRAB"] as const;
export type PetSpecies = (typeof PET_SPECIES)[number];

export const PET_STAGES = ["BABY", "SMALL", "TEEN", "ADULT", "MASTER"] as const;
export type PetStage = (typeof PET_STAGES)[number];

export const PET_EVENTS = [
  "GREETING",
  "CARE",
  "LESSON_COMPLETED",
  "QUEST_COMPLETED",
] as const;
export type PetEvent = (typeof PET_EVENTS)[number];

export const PET_SPECIES_META: Record<
  PetSpecies,
  { label: string; glyph: string }
> = {
  DOG: { label: "سگ", glyph: "🐶" },
  CAT: { label: "گربه", glyph: "🐱" },
  CRAB: { label: "خرچنگ", glyph: "🦀" },
};

/**
 * Stage labels for reactions, shares and recaps. The companion grows through
 * four active stages (`BABY`, `SMALL`, `TEEN`, `ADULT`); `MASTER` remains in
 * the enum and seed data so old shares/reactions stay readable.
 */
export const PET_STAGE_META: Record<
  PetStage,
  { label: string; minScore: number }
> = {
  BABY: { label: "نوزاد", minScore: 0 },
  SMALL: { label: "کوچک", minScore: 40 },
  TEEN: { label: "نوجوان", minScore: 120 },
  ADULT: { label: "بالغ", minScore: 300 },
  MASTER: { label: "استاد", minScore: 600 },
};

export const PET_BUBBLE_COOLDOWN_MS = 10 * 60 * 1000;
export const PET_BUBBLE_MIN_GAP_MS = 3 * 60 * 1000;

/**
 * XP "bond" bonus paid with the first completed lesson of a local day.
 *
 * The bonus is intentionally tiny and still obeys the global daily XP cap. It
 * exists to make the pet feel connected to learning without letting pet care
 * become an XP farm: only the first lesson of the day can pay it, and only
 * after the learner has activated the pet (`Pet` row exists).
 */
export const PET_BOND_XP: Record<PetStage, number> = {
  BABY: 0,
  SMALL: 1,
  TEEN: 2,
  ADULT: 3,
  MASTER: 5,
};

export function petBondXpFor(stage: PetStage): number {
  return PET_BOND_XP[stage] ?? 0;
}

/**
 * Mood is a presentation-only state derived from the learner's local time and
 * recent activity. It never changes care score, XP or access; it only chooses
 * which idle motions and copy the avatar shows, like a mascot in a learning app.
 */
export const PET_MOODS = ["cheerful", "curious", "sleepy", "proud", "calm"] as const;
export type PetMood = (typeof PET_MOODS)[number];

export const PET_MOOD_META: Record<PetMood, { label: string; glyph: string }> = {
  cheerful: { label: "سرحال", glyph: "✨" },
  curious: { label: "کنجکاو", glyph: "👀" },
  sleepy: { label: "خواب‌آلود", glyph: "💤" },
  proud: { label: "افتخار", glyph: "🏆" },
  calm: { label: "آرام", glyph: "🌿" },
};

export function petMoodFor(input: {
  hour: number;
  quiet: boolean;
  lessonsToday: number;
  streak: number;
  active: boolean;
}): PetMood {
  if (input.quiet || input.hour >= 22 || input.hour < 7) return "sleepy";
  if (input.streak >= 3) return "proud";
  if (input.lessonsToday > 0) return "cheerful";
  if (input.active) return "curious";
  return "calm";
}

/**
 * Ambient idle actions. They are selected deterministically from a mood-specific
 * pool and rendered with CSS only, so tests never depend on timers or random
 * numbers. The dashboard and the pet room both cycle through them.
 */
export const PET_IDLE_ACTIONS = [
  "breathe",
  "look",
  "hop",
  "stretch",
  "wiggle",
  "nap",
] as const;
export type PetIdleAction = (typeof PET_IDLE_ACTIONS)[number];

export const PET_ACTIVITY_LABEL: Record<PetIdleAction, string> = {
  breathe: "آرام نفس می‌کشد",
  look: "کنجکاو اطراف را نگاه می‌کند",
  hop: "ذوق‌زده کوچک می‌پرد",
  stretch: "خودش را کش‌وقوس می‌دهد",
  wiggle: "تکان می‌خورد و می‌رقصد",
  nap: "چرت می‌زند",
};

const MOOD_ACTIONS: Record<PetMood, readonly PetIdleAction[]> = {
  cheerful: ["hop", "wiggle", "breathe", "look"],
  curious: ["look", "breathe", "hop", "stretch"],
  sleepy: ["nap", "nap", "breathe", "stretch"],
  proud: ["wiggle", "hop", "breathe", "look"],
  calm: ["breathe", "look", "stretch", "wiggle"],
};

export function pickIdleAction(
  seed: string | number,
  mood: PetMood,
): PetIdleAction {
  const pool = MOOD_ACTIONS[mood] ?? MOOD_ACTIONS.calm;
  const value =
    typeof seed === "number" ? seed >>> 0 : hashSeed(String(seed));
  return pool[value % pool.length]!;
}

/** Quiet-time window in the learner's local hour; the window may wrap midnight. */
export function isQuietHour(hour: number, start: number, end: number): boolean {
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return false;
  if (!Number.isInteger(start) || !Number.isInteger(end)) return false;
  if (start === end) return false;
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

/** At most one bubble per ten minutes (which also satisfies the 3-minute gap). */
export function canShowBubble(now: Date, lastBubbleAt: Date | null): boolean {
  if (!lastBubbleAt) return true;
  const gap = now.getTime() - lastBubbleAt.getTime();
  return gap >= Math.max(PET_BUBBLE_COOLDOWN_MS, PET_BUBBLE_MIN_GAP_MS);
}

export function bubbleEventFor(input: {
  questsCompletedToday: number;
  lessonsCompletedToday: number;
}): PetEvent {
  if (input.questsCompletedToday > 0) return "QUEST_COMPLETED";
  if (input.lessonsCompletedToday > 0) return "LESSON_COMPLETED";
  return "GREETING";
}

export type PetReactionCandidate = {
  code: string;
  event: PetEvent;
  weight: number;
  text: string;
};

/** FNV-1a, so the same user/day/event always produces the same pick. */
export function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Picks one seeded reaction for the event. Falls back to `GREETING` when the
 * stage has no rows for the event, and avoids `lastCode` while alternatives
 * exist. `seed` makes the weighted choice deterministic in tests and stable
 * within one bubble window.
 */
export function pickReaction(input: {
  reactions: readonly PetReactionCandidate[];
  event: PetEvent;
  seed: string | number;
  lastCode?: string | null;
}): PetReactionCandidate | null {
  let pool = input.reactions.filter((reaction) => reaction.event === input.event);
  if (pool.length === 0) {
    pool = input.reactions.filter((reaction) => reaction.event === "GREETING");
  }
  if (pool.length === 0) return null;

  if (input.lastCode && pool.length > 1) {
    const withoutLast = pool.filter((reaction) => reaction.code !== input.lastCode);
    if (withoutLast.length > 0) pool = withoutLast;
  }

  const weights = pool.map((reaction) => Math.max(1, Math.trunc(reaction.weight)));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const seed =
    typeof input.seed === "number" ? input.seed : hashSeed(String(input.seed));
  let cursor = (seed >>> 0) % total;

  for (let index = 0; index < pool.length; index += 1) {
    cursor -= weights[index]!;
    if (cursor < 0) return pool[index]!;
  }
  return pool[pool.length - 1]!;
}
