import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { addDays, APP_TIME_ZONE, localDayKey, localDayStart, localHour, zonedDayStart } from "@/domain/local-day";
import {
  COMPANION_ACCESSORIES,
  COMPANION_GROWTH,
  COMPANION_PERSONALITY_META,
  companionAbsenceFor,
  companionAccessoryFor,
  companionAdoptionMemory,
  companionPersonalityFor,
  companionStageFor,
  companionStageProgressFor,
  isCompanionAccessoryKey,
  isCompanionAccessoryUnlocked,
  isValidPetName,
  normalizePetName,
  pickCompanionDailyWish,
  type CompanionAccessoryKey,
  type CompanionAccessoryView,
  type CompanionPersonality,
  type CompanionView,
  type CompanionWish,
} from "@/domain/companion";
import {
  PET_BUBBLE_COOLDOWN_MS,
  PET_SPECIES_META,
  canShowBubble,
  bubbleEventFor,
  isQuietHour,
  petBondXpFor,
  petMoodFor,
  pickReaction,
  type PetEvent,
  type PetSpecies,
  type PetStage,
} from "@/domain/pet";
import {
  petAsleepFor,
  sceneBucketFor,
  type SceneBucket,
} from "@/domain/pet-room";
import { getWeakLessons } from "@/server/db/adaptive";
import {
  loadCompanionGrowthScore,
  loadCompanionMemories,
  loadCompanionProgress,
} from "@/server/db/companion";
import { getReviewCandidateIds } from "@/server/db/review";

export class PetError extends Error {
  constructor(
    readonly code: "invalid" | "locked" | "cooldown" | "not_found",
    message: string,
  ) {
    super(message);
    this.name = "PetError";
  }
}

type PetRow = {
  id: string;
  name: string;
  adoptedAt: Date;
  species: PetSpecies;
  accessoryKey: string | null;
  lastBubbleAt: Date | null;
  lastReactionCode: string | null;
};

const petSelect = {
  id: true,
  name: true,
  adoptedAt: true,
  species: true,
  accessoryKey: true,
  lastBubbleAt: true,
  lastReactionCode: true,
} as const;

async function loadPet(userId: string): Promise<PetRow | null> {
  return prisma.pet.findUnique({ where: { userId }, select: petSelect });
}

const defaultPet: PetRow = {
  id: "",
  name: "",
  adoptedAt: new Date(0),
  species: "DOG",
  accessoryKey: null,
  lastBubbleAt: null,
  lastReactionCode: null,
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

async function loadQuestAndLessonToday(
  userId: string,
  now: Date,
  timeZone: string,
): Promise<{ questsToday: number; lessonsToday: number }> {
  const day = localDayStart(now, timeZone);
  const [questsToday, lessonsToday] = await Promise.all([
    prisma.quest.count({
      where: { userId, day, status: "COMPLETED" },
    }),
    prisma.lessonAttempt.count({
      where: {
        userId,
        completedAt: {
          gte: zonedDayStart(day, timeZone),
          lt: zonedDayStart(addDays(day, 1), timeZone),
        },
      },
    }),
  ]);
  return { questsToday, lessonsToday };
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

async function loadDailyWish(
  userId: string,
  now: Date,
  timeZone: string,
  lessonsToday: number,
): Promise<CompanionWish> {
  const day = localDayStart(now, timeZone);
  const [candidates, pendingQuests, weakLessons] = await Promise.all([
    getReviewCandidateIds(userId, now),
    prisma.quest.findMany({
      where: { userId, day, status: "PENDING" },
      orderBy: [{ rewardXp: "desc" }, { code: "asc" }],
      take: 3,
      select: {
        title: true,
        lesson: {
          select: {
            slug: true,
            course: { select: { slug: true } },
          },
        },
      },
    }),
    getWeakLessons(userId, now),
  ]);

  const weak = weakLessons[0] ?? null;
  return pickCompanionDailyWish({
    dueReviews: candidates.dueCount,
    pendingQuests: pendingQuests.map((quest) => ({
      title: quest.title,
      href: quest.lesson
        ? `/courses/${quest.lesson.course.slug}/lessons/${quest.lesson.slug}`
        : "/dashboard",
    })),
    weakLesson:
      weak && weak.courseSlug && weak.lessonSlug
        ? {
            title: weak.title,
            href: `/courses/${weak.courseSlug}/lessons/${weak.lessonSlug}`,
          }
        : null,
    lessonsToday,
    seed: `${userId}:${localDayKey(now, timeZone)}`,
  });
}

/**
 * The pet page's and dashboard card's companion state. Everything is derived
 * from persisted learning facts read-only, so refreshing never grants growth,
 * edits stats or writes `Pet` rows.
 */
export async function getPetView(
  userId: string,
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<CompanionView> {
  const stored = await loadPet(userId);
  const pet = stored ?? defaultPet;
  const adopted = stored !== null;

  const [progress, memories, settings] = await Promise.all([
    loadCompanionProgress(userId, now, timeZone),
    loadCompanionMemories(userId, timeZone),
    loadSettings(userId),
  ]);

  const stageProgress = companionStageProgressFor(progress.growthScore);
  const { muted, soundEnabled, quiet } = suppressionFor(now, timeZone, settings);
  const absence = companionAbsenceFor(progress.lastActiveDay, now, timeZone);
  const baseMood = petMoodFor({
    hour: localHour(now, timeZone),
    quiet,
    lessonsToday: progress.todayLessons,
    streak: progress.streak,
    active: adopted,
  });
  const mood = absence.resting ? "sleepy" : baseMood;

  const personalityKey: CompanionPersonality = companionPersonalityFor({
    activeDays: progress.stats.activeDays,
    currentStreak: progress.streak,
    completedLessons: progress.stats.lessons,
    completedQuests: progress.stats.quests,
    closedCases: progress.stats.closedCases,
    reviewSessions: progress.stats.reviews,
    distinctLessons: progress.stats.distinctLessons,
  });
  const personality = {
    key: personalityKey,
    ...COMPANION_PERSONALITY_META[personalityKey],
  };

  const equippedKey =
    isCompanionAccessoryKey(pet.accessoryKey) &&
    isCompanionAccessoryUnlocked(pet.accessoryKey, stageProgress.stage)
      ? pet.accessoryKey
      : null;

  const accessories: CompanionAccessoryView[] = COMPANION_ACCESSORIES.map(
    (item) => ({
      ...item,
      unlocked: isCompanionAccessoryUnlocked(item.key, stageProgress.stage),
      equipped: item.key === equippedKey,
    }),
  );

  const dailyWish = adopted
    ? await loadDailyWish(userId, now, timeZone, progress.todayLessons)
    : null;

  return {
    adopted,
    name: adopted ? pet.name : null,
    species: pet.species,
    stage: stageProgress.stage,
    nextStage: stageProgress.nextStage,
    growthScore: progress.growthScore,
    remaining: stageProgress.remaining,
    percent: stageProgress.percent,
    todayGrowth: progress.todayGrowth,
    dailyCap: COMPANION_GROWTH.dailyCap,
    mood,
    bondXp: petBondXpFor(stageProgress.stage),
    muted,
    soundEnabled,
    quiet,
    bubbleSuppressed: muted || quiet,
    personality,
    dailyWish,
    memories,
    accessories,
    equippedAccessory: equippedKey,
    absence,
    stats: progress.stats,
  };
}

/** Companion presence used by the sidebar pet avatar; one small indexed query. */
export type PetPresence = {
  species: PetSpecies;
  stage: PetStage;
  streak: number;
  scene: SceneBucket;
  asleep: boolean;
  timeZone: string;
};

/**
 * Companion presence for a signed-in learner. A missing `Pet` row means the
 * learner has not chosen a companion yet, so the sidebar keeps the default paw
 * icon. Uses the growth-only loader so every page load only reads the three
 * fact tables needed for the exact stage.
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

  const growthScore = await loadCompanionGrowthScore(
    user.id,
    user.timeZone,
    now,
  );

  return {
    species: pet.species,
    stage: companionStageFor(growthScore),
    streak: user.streak,
    scene: sceneBucketFor(user.timeZone, now),
    asleep: petAsleepFor(user.lastActiveDay, now, user.timeZone),
    timeZone: user.timeZone,
  };
}

export type PetBond = {
  /** Chosen companion name, used by the quiz celebration and recaps. */
  name: string;
  species: PetSpecies;
  stage: PetStage;
  /** Stage-based XP the first completed lesson of the day may pay. */
  bonus: number;
};

/**
 * Lightweight bond state used by the attempt pipeline, result shares and the
 * weekly recap. A missing `Pet` row means the learner has not adopted a
 * companion yet, so no bond XP is paid.
 */
export async function getPetBond(
  userId: string,
  now: Date = new Date(),
  timeZone?: string,
): Promise<PetBond | null> {
  const pet = await loadPet(userId);
  if (!pet) return null;

  const progress = await loadCompanionProgress(userId, now, timeZone);
  const stage = companionStageFor(progress.growthScore);
  return { name: pet.name, species: pet.species, stage, bonus: petBondXpFor(stage) };
}

/**
 * Adopts the learner's one companion. The name and species are chosen once;
 * a second call is rejected so the identity (and its first memory) stays
 * stable. Adoption itself writes no XP and gates no content.
 */
export async function adoptCompanion(
  userId: string,
  input: { name: string; species: PetSpecies },
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<CompanionView> {
  if (!isValidPetName(input.name)) {
    throw new PetError(
      "invalid",
      "نام همراه باید بین ۲ تا ۲۰ نویسه باشد و فقط حروف، عدد و فاصله داشته باشد.",
    );
  }
  const name = normalizePetName(input.name);

  try {
    await prisma.$transaction(async (tx) => {
      const existing = await tx.pet.findUnique({
        where: { userId },
        select: { id: true },
      });
      if (existing) {
        throw new PetError(
          "locked",
          "همراهت را قبلاً انتخاب کرده‌ای؛ نام و گونهٔ او بخشی از خاطره‌هایتان است.",
        );
      }

      const pet = await tx.pet.create({
        data: {
          userId,
          name,
          adoptedAt: now,
          species: input.species,
        },
        select: { id: true },
      });

      const adoptionMemory = companionAdoptionMemory({
        userId,
        name,
        speciesLabel: PET_SPECIES_META[input.species].label,
        occurredAt: now,
      });
      await tx.petMemory.createMany({
        data: [{ userId, ...adoptionMemory }],
        skipDuplicates: true,
      });

      // Touch the created id so the transaction cannot be optimized away.
      if (!pet.id) throw new Error("pet creation failed");
    });
  } catch (error) {
    if (error instanceof PetError) throw error;
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new PetError(
        "locked",
        "همراهت را قبلاً انتخاب کرده‌ای؛ نام و گونهٔ او بخشی از خاطره‌هایتان است.",
      );
    }
    throw error;
  }

  return getPetView(userId, now, timeZone);
}

/** Equips or clears an optional milestone keepsake. Never gates content. */
export async function setPetAccessory(
  userId: string,
  key: CompanionAccessoryKey | null,
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<CompanionView> {
  const pet = await loadPet(userId);
  if (!pet) {
    throw new PetError("locked", "اول همراهت را انتخاب کن تا یادگاری‌ها باز شوند.");
  }

  if (key !== null) {
    const accessory = companionAccessoryFor(key);
    if (!accessory) {
      throw new PetError("invalid", "این یادگاری شناخته نشد.");
    }
    const progress = await loadCompanionProgress(userId, now, timeZone);
    const stage = companionStageFor(progress.growthScore);
    if (!isCompanionAccessoryUnlocked(key, stage)) {
      throw new PetError(
        "locked",
        "این یادگاری هنوز باز نشده؛ با رشد همراهت آزاد می‌شود.",
      );
    }
  }

  await prisma.pet.update({
    where: { id: pet.id },
    data: { accessoryKey: key },
  });

  return getPetView(userId, now, timeZone);
}

export type PetBubble = {
  text: string;
  event: PetEvent;
};

/**
 * Returns one bubble when the 10-minute window allows it. Muted pets, quiet
 * hours, unadopted companions and the cooldown all return `null` without
 * updating state, so a reload cannot be used to bypass the limit.
 */
export async function takePetBubble(
  userId: string,
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<PetBubble | null> {
  const stored = await loadPet(userId);
  if (!stored) return null;
  const settings = await loadSettings(userId);
  const { muted, quiet } = suppressionFor(now, timeZone, settings);
  if (muted || quiet) return null;
  if (!canShowBubble(now, stored.lastBubbleAt)) return null;

  const progress = await loadCompanionProgress(userId, now, timeZone);
  const stage = companionStageFor(progress.growthScore);
  const { questsToday, lessonsToday } = await loadQuestAndLessonToday(
    userId,
    now,
    timeZone,
  );
  const event = bubbleEventFor({
    questsCompletedToday: questsToday,
    lessonsCompletedToday: lessonsToday,
  });

  const reactions = await prisma.petReaction.findMany({
    where: {
      species: stored.species,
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
    lastCode: stored.lastReactionCode,
  });

  if (!picked) return null;

  await prisma.pet.update({
    where: { id: stored.id },
    data: {
      lastBubbleAt: now,
      lastReactionCode: picked.code,
    },
  });

  return { text: picked.text, event: picked.event };
}
