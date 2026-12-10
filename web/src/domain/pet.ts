/**
 * Study Pet rules (S4-D) — pure, deterministic and dependency-free.
 *
 * The pet is mostly cosmetic: it never changes scores, access or limits. It
 * does grant one small, capped XP "bond" bonus on the first completed lesson of
 * a local day, but only for learners who have activated their pet by petting
 * or feeding it. Care interactions themselves never write XP. Care score and
 * stage are derived from persisted learning facts (completed attempts,
 * completed quests, active days) plus a small, capped bonus from
 * petting/feeding. Reactions are seeded rows picked with a deterministic
 * weighted hash, so tests never depend on `Math.random`.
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

/** Weights for persisted learning facts and the capped interaction bonus. */
export const PET_CARE = {
  lessonCompleted: 10,
  questCompleted: 15,
  activeDay: 5,
  /** Interactions alone can add at most this much, so the pet cannot be maxed by clicking. */
  bonusCap: 60,
  interaction: { pet: 2, feed: 3, play: 2 },
} as const;

export const PET_BUBBLE_COOLDOWN_MS = 10 * 60 * 1000;
export const PET_BUBBLE_MIN_GAP_MS = 3 * 60 * 1000;
export const PET_INTERACTION_COOLDOWN_MS = 60 * 1000;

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

export type PetInteraction = "pet" | "feed" | "play";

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

/** Everything the dashboard card needs; safe to pass to a client component. */
export type PetView = {
  species: PetSpecies;
  careScore: number;
  stage: PetStage;
  nextStage: PetStage | null;
  remaining: number;
  percent: number;
  /** True once the learner has petted, fed or played with the pet at least once. */
  active: boolean;
  /** Presentation-only mood derived from local time, streak and today's activity. */
  mood: PetMood;
  /** XP the next first lesson of the day can pay for this stage (0..5). */
  bondXp: number;
  canChangeSpecies: boolean;
  muted: boolean;
  soundEnabled: boolean;
  quiet: boolean;
  /** True when bubble presentation is currently suppressed. */
  bubbleSuppressed: boolean;
};

export function careScoreFor(input: {
  lessons: number;
  quests: number;
  activeDays: number;
  bonus: number;
}): number {
  const safe = (value: number) => Math.max(0, Math.trunc(value));
  const bonus = Math.min(safe(input.bonus), PET_CARE.bonusCap);
  return (
    safe(input.lessons) * PET_CARE.lessonCompleted +
    safe(input.quests) * PET_CARE.questCompleted +
    safe(input.activeDays) * PET_CARE.activeDay +
    bonus
  );
}

export function stageFor(careScore: number): PetStage {
  const score = Math.max(0, careScore);
  let stage: PetStage = "BABY";
  for (const candidate of PET_STAGES) {
    if (score >= PET_STAGE_META[candidate].minScore) stage = candidate;
  }
  return stage;
}

export type StageProgress = {
  stage: PetStage;
  nextStage: PetStage | null;
  /** Care still needed for the next stage (0 at the top stage). */
  remaining: number;
  /** 0–100 progress inside the current stage. */
  percent: number;
};

export function stageProgressFor(careScore: number): StageProgress {
  const score = Math.max(0, careScore);
  const stage = stageFor(score);
  const index = PET_STAGES.indexOf(stage);
  const nextStage = PET_STAGES[index + 1] ?? null;

  if (!nextStage) {
    return { stage, nextStage: null, remaining: 0, percent: 100 };
  }

  const current = PET_STAGE_META[stage].minScore;
  const next = PET_STAGE_META[nextStage].minScore;
  const span = Math.max(1, next - current);
  return {
    stage,
    nextStage,
    remaining: Math.max(0, next - score),
    percent: Math.min(100, Math.round(((score - current) / span) * 100)),
  };
}

/** Species may only change while the pet is a baby or small child. */
export function canChangeSpecies(stage: PetStage): boolean {
  return stage === "BABY" || stage === "SMALL";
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
