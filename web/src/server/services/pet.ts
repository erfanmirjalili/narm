import "server-only";
import { prisma } from "@/lib/prisma";
import { localHour, localDayStart, zonedDayStart, addDays, APP_TIME_ZONE } from "@/domain/local-day";
import {
  PET_BUBBLE_COOLDOWN_MS,
  PET_CARE,
  PET_INTERACTION_COOLDOWN_MS,
  bubbleEventFor,
  canChangeSpecies,
  canShowBubble,
  careScoreFor,
  isQuietHour,
  petBondXpFor,
  petMoodFor,
  pickReaction,
  stageFor,
  stageProgressFor,
  type PetEvent,
  type PetInteraction,
  type PetSpecies,
  type PetStage,
  type PetView,
} from "@/domain/pet";
import {
  petAsleepFor,
  sceneBucketFor,
  type SceneBucket,
} from "@/domain/pet-room";

export class PetError extends Error {
  constructor(
    readonly code: "invalid" | "locked" | "cooldown" | "not_found",
    message: string,
  ) {
    super(message);
    this.name = "PetError";
  }
}

type PetFacts = {
  lessons: number;
  quests: number;
  activeDays: number;
};

type PetRow = {
  id: string;
  species: PetSpecies;
  careBonus: number;
  lastBubbleAt: Date | null;
  lastReactionCode: string | null;
  lastInteractionAt: Date | null;
};

const petSelect = {
  id: true,
  species: true,
  careBonus: true,
  lastBubbleAt: true,
  lastReactionCode: true,
  lastInteractionAt: true,
} as const;

async function loadPet(userId: string): Promise<PetRow | null> {
  return prisma.pet.findUnique({ where: { userId }, select: petSelect });
}

async function ensurePet(userId: string): Promise<PetRow> {
  return prisma.pet.upsert({
    where: { userId },
    update: {},
    create: { userId },
    select: petSelect,
  });
}

const defaultPet: PetRow = {
  id: "",
  species: "DOG",
  careBonus: 0,
  lastBubbleAt: null,
  lastReactionCode: null,
  lastInteractionAt: null,
};

async function loadSettings(userId: string) {
  return prisma.userSetting.findUnique({
    where: { userId },
    select: {
      soundEnabled: true,
      petMuted: true,
      quietHoursStart: true,
      quietHoursEnd: true,
    },
  });
}

async function loadFacts(userId: string): Promise<PetFacts> {
  const [lessons, quests, activeDays] = await Promise.all([
    prisma.lessonAttempt.count({
      where: { userId, completedAt: { not: null } },
    }),
    prisma.quest.count({ where: { userId, status: "COMPLETED" } }),
    prisma.streakDay.count({
      where: { userId, lessonsCompleted: { gt: 0 } },
    }),
  ]);
  return { lessons, quests, activeDays };
}

/** Extra facts that only choose the pet's mood; they never affect care score. */
async function loadMoodFacts(
  userId: string,
  now: Date,
  timeZone: string,
): Promise<{ lessonsToday: number; streak: number }> {
  const day = localDayStart(now, timeZone);
  const [lessonsToday, user] = await Promise.all([
    prisma.lessonAttempt.count({
      where: {
        userId,
        completedAt: {
          gte: zonedDayStart(day, timeZone),
          lt: zonedDayStart(addDays(day, 1), timeZone),
        },
      },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { currentStreak: true },
    }),
  ]);
  return { lessonsToday, streak: user?.currentStreak ?? 0 };
}

function suppressionFor(
  now: Date,
  timeZone: string,
  settings: Awaited<ReturnType<typeof loadSettings>>,
): { muted: boolean; soundEnabled: boolean; quiet: boolean } {
  const muted = settings?.petMuted ?? false;
  const soundEnabled = settings?.soundEnabled ?? true;
  const quiet = isQuietHour(
    localHour(now, timeZone),
    settings?.quietHoursStart ?? 22,
    settings?.quietHoursEnd ?? 8,
  );
  return { muted, soundEnabled, quiet };
}

/**
 * The dashboard's pet state. Care score and stage are always derived from
 * persisted facts plus the capped bonus, so they cannot drift or be edited.
 */
export async function getPetView(
  userId: string,
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<PetView> {
  const stored = await loadPet(userId);
  const pet = stored ?? defaultPet;
  const [facts, settings, moodFacts] = await Promise.all([
    loadFacts(userId),
    loadSettings(userId),
    loadMoodFacts(userId, now, timeZone),
  ]);

  const careScore = careScoreFor({ ...facts, bonus: pet.careBonus });
  const progress = stageProgressFor(careScore);
  const { muted, soundEnabled, quiet } = suppressionFor(now, timeZone, settings);
  const mood = petMoodFor({
    hour: localHour(now, timeZone),
    quiet,
    lessonsToday: moodFacts.lessonsToday,
    streak: moodFacts.streak,
    active: stored !== null,
  });

  return {
    species: pet.species,
    careScore,
    stage: progress.stage,
    nextStage: progress.nextStage,
    remaining: progress.remaining,
    percent: progress.percent,
    active: stored !== null,
    mood,
    bondXp: petBondXpFor(progress.stage),
    canChangeSpecies: canChangeSpecies(progress.stage),
    muted,
    soundEnabled,
    quiet,
    bubbleSuppressed: muted || quiet,
  };
}

/** Companion presence used by the sidebar pet avatar; one small indexed query. */
export type PetPresence = {
  species: PetSpecies;
  streak: number;
  scene: SceneBucket;
  asleep: boolean;
  timeZone: string;
};

/**
 * Companion presence for a signed-in learner. A missing `Pet` row means the
 * learner has not chosen a pet yet, so the sidebar keeps the default paw icon.
 */
export async function getPetPresence(
  user: {
    id: string;
    streak: number;
    timeZone: string;
    lastActiveDay: Date | null;
  },
  now: Date = new Date(),
): Promise<PetPresence | null> {
  const pet = await loadPet(user.id);
  if (!pet) return null;

  return {
    species: pet.species,
    streak: user.streak,
    scene: sceneBucketFor(user.timeZone, now),
    asleep: petAsleepFor(user.lastActiveDay, now, user.timeZone),
    timeZone: user.timeZone,
  };
}

export type PetBond = {
  species: PetSpecies;
  stage: PetStage;
  /** Stage-based XP the first completed lesson of the day may pay. */
  bonus: number;
};/**
 * Lightweight bond state used by the attempt pipeline. A missing `Pet` row
 * means the learner has not activated a pet yet, so no bond XP is paid.
 */
export async function getPetBond(userId: string): Promise<PetBond | null> {
  const pet = await loadPet(userId);
  if (!pet) return null;

  const facts = await loadFacts(userId);
  const stage = stageFor(careScoreFor({ ...facts, bonus: pet.careBonus }));
  return { species: pet.species, stage, bonus: petBondXpFor(stage) };
}

export async function changePetSpecies(
  userId: string,
  species: PetSpecies,
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<PetView> {
  const view = await getPetView(userId, now, timeZone);

  if (!view.canChangeSpecies) {
    throw new PetError(
      "locked",
      "بعد از مرحلهٔ نوجوانی، گونهٔ پت دیگر تغییر نمی‌کند.",
    );
  }

  await prisma.pet.upsert({
    where: { userId },
    update: { species },
    create: { userId, species },
  });

  return getPetView(userId, now, timeZone);
}

/**
 * Petting/feeding/playing adds a small capped care bonus. The interaction itself
 * never writes XP; an active pet can only add its small bond XP to the first
 * completed lesson of the day. A one-minute cooldown prevents click spam.
 */
export async function interactWithPet(
  userId: string,
  interaction: PetInteraction,
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<PetView> {
  const pet = await ensurePet(userId);

  if (
    pet.lastInteractionAt &&
    now.getTime() - pet.lastInteractionAt.getTime() < PET_INTERACTION_COOLDOWN_MS
  ) {
    throw new PetError("cooldown", "یک دقیقه صبر کن و دوباره امتحان کن.");
  }

  const amount = PET_CARE.interaction[interaction];
  await prisma.pet.update({
    where: { id: pet.id },
    data: {
      careBonus: Math.min(PET_CARE.bonusCap, pet.careBonus + amount),
      lastInteractionAt: now,
    },
  });

  return getPetView(userId, now, timeZone);
}

export type PetBubble = {
  text: string;
  event: PetEvent;
};

/**
 * Returns one bubble when the 10-minute window allows it. Muted pets, quiet
 * hours and the cooldown all return `null` without updating state, so a reload
 * cannot be used to bypass the limit. The caller (API route) re-checks auth.
 */
export async function takePetBubble(
  userId: string,
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<PetBubble | null> {
  const pet = (await loadPet(userId)) ?? defaultPet;
  const settings = await loadSettings(userId);
  const { muted, quiet } = suppressionFor(now, timeZone, settings);
  if (muted || quiet) return null;
  if (!canShowBubble(now, pet.lastBubbleAt)) return null;

  const facts = await loadFacts(userId);
  const careScore = careScoreFor({ ...facts, bonus: pet.careBonus });
  const stage = stageProgressFor(careScore).stage;

  const dayMarker = localDayStart(now, timeZone);
  const [questsToday, lessonsToday] = await Promise.all([
    prisma.quest.count({
      where: { userId, day: dayMarker, status: "COMPLETED" },
    }),
    prisma.lessonAttempt.count({
      where: {
        userId,
        completedAt: {
          gte: zonedDayStart(dayMarker, timeZone),
          lt: zonedDayStart(addDays(dayMarker, 1), timeZone),
        },
      },
    }),
  ]);
  const event = bubbleEventFor({
    questsCompletedToday: questsToday,
    lessonsCompletedToday: lessonsToday,
  });

  const reactions = await prisma.petReaction.findMany({
    where: {
      species: pet.species,
      stage,
      event: { in: [event, "GREETING"] },
    },
    select: { code: true, event: true, weight: true, text: true },
  });

  const picked = pickReaction({
    reactions: reactions.map((reaction) => ({
      code: reaction.code,
      event: reaction.event,
      weight: reaction.weight,
      text: reaction.text,
    })),
    event,
    seed: `${userId}:${stage}:${event}:${Math.floor(now.getTime() / PET_BUBBLE_COOLDOWN_MS)}`,
    lastCode: pet.lastReactionCode,
  });

  if (!picked) return null;

  await prisma.pet.upsert({
    where: { userId },
    update: {
      lastBubbleAt: now,
      lastReactionCode: picked.code,
    },
    create: {
      userId,
      lastBubbleAt: now,
      lastReactionCode: picked.code,
    },
  });

  return { text: picked.text, event: picked.event };
}
