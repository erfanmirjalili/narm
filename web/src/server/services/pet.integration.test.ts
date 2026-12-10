import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { addDays, localDayStart, zonedDayStart } from "@/domain/local-day";
import { PET_BUBBLE_COOLDOWN_MS, PET_CARE } from "@/domain/pet";
import {
  PetError,
  changePetSpecies,
  getPetView,
  interactWithPet,
  takePetBubble,
} from "./pet";

/**
 * S4-D against PostgreSQL: care is derived from learning facts, interactions are
 * capped and rate-limited, species lock at the teen stage, and quiet hours mute
 * bubbles without writing cooldown state. Nothing here touches XP.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const SLUG = `pet-course-${suffix}`;
const ZONE = "Asia/Tehran";
const NOW = new Date("2026-12-10T09:00:00.000Z"); // 12:30 in Tehran
const TODAY = localDayStart(NOW, ZONE);
const YESTERDAY = addDays(TODAY, -1);
const REACTION_CODES = [`test_pet_small_quest_a_${suffix}`, `test_pet_small_quest_b_${suffix}`];

const ids = {
  basic: "",
  facts: "",
  teen: "",
  muted: "",
  quiet: "",
  cascade: "",
  course: "",
  lesson: "",
};

describe.skipIf(!hasDatabase)("study pet (integration)", () => {
  beforeAll(async () => {
    if (!hasDatabase) return;

    const [course] = await Promise.all([
      prisma.course.create({
        data: {
          slug: SLUG,
          title: "دورهٔ تست پت",
          description: "throwaway",
          status: "PUBLISHED",
        },
        select: { id: true },
      }),
    ]);
    ids.course = course.id;

    const lesson = await prisma.lesson.create({
      data: {
        courseId: ids.course,
        slug: "pet-lesson",
        title: "درس تست پت",
        content: "throwaway",
        order: 0,
      },
      select: { id: true },
    });
    ids.lesson = lesson.id;

    const [basic, facts, teen, muted, quiet, cascade] = await Promise.all([
      prisma.user.create({
        data: { email: `pet-basic-${suffix}@narm.test` },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `pet-facts-${suffix}@narm.test` },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `pet-teen-${suffix}@narm.test` },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `pet-muted-${suffix}@narm.test` },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `pet-quiet-${suffix}@narm.test` },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `pet-cascade-${suffix}@narm.test` },
        select: { id: true },
      }),
    ]);
    ids.basic = basic.id;
    ids.facts = facts.id;
    ids.teen = teen.id;
    ids.muted = muted.id;
    ids.quiet = quiet.id;
    ids.cascade = cascade.id;

    await Promise.all([
      prisma.lessonAttempt.createMany({
        data: Array.from({ length: 2 }, () => ({
          userId: ids.facts,
          lessonId: ids.lesson,
          score: 3,
          maxScore: 3,
          completedAt: NOW,
        })),
      }),
      prisma.lessonAttempt.createMany({
        data: Array.from({ length: 8 }, () => ({
          userId: ids.teen,
          lessonId: ids.lesson,
          score: 3,
          maxScore: 3,
          completedAt: NOW,
        })),
      }),
      prisma.streakDay.createMany({
        data: [
          { userId: ids.facts, day: TODAY, lessonsCompleted: 1 },
          { userId: ids.facts, day: YESTERDAY, lessonsCompleted: 1 },
          { userId: ids.teen, day: TODAY, lessonsCompleted: 1 },
          { userId: ids.teen, day: YESTERDAY, lessonsCompleted: 1 },
        ],
      }),
      prisma.quest.createMany({
        data: [
          {
            userId: ids.facts,
            day: TODAY,
            code: "quest-1",
            kind: "COMPLETE_LESSON",
            title: "test",
            description: "test",
            target: 1,
            rewardXp: 10,
            status: "COMPLETED",
            completedAt: NOW,
            expiresAt: zonedDayStart(addDays(TODAY, 1), ZONE),
          },
          {
            userId: ids.teen,
            day: TODAY,
            code: "quest-1",
            kind: "COMPLETE_LESSON",
            title: "test",
            description: "test",
            target: 1,
            rewardXp: 10,
            status: "COMPLETED",
            completedAt: NOW,
            expiresAt: zonedDayStart(addDays(TODAY, 1), ZONE),
          },
          {
            userId: ids.teen,
            day: TODAY,
            code: "quest-2",
            kind: "COMPLETE_LESSON",
            title: "test",
            description: "test",
            target: 1,
            rewardXp: 10,
            status: "COMPLETED",
            completedAt: NOW,
            expiresAt: zonedDayStart(addDays(TODAY, 1), ZONE),
          },
        ],
      }),
      prisma.userSetting.create({
        data: {
          userId: ids.muted,
          petMuted: true,
          quietHoursStart: 22,
          quietHoursEnd: 8,
        },
      }),
      prisma.userSetting.create({
        data: {
          userId: ids.quiet,
          petMuted: false,
          quietHoursStart: 12,
          quietHoursEnd: 13,
        },
      }),
      prisma.petReaction.createMany({
        data: [
          {
            code: REACTION_CODES[0]!,
            species: "DOG",
            stage: "SMALL",
            event: "QUEST_COMPLETED",
            text: "تست کوئست",
            weight: 5,
          },
          {
            code: REACTION_CODES[1]!,
            species: "DOG",
            stage: "SMALL",
            event: "QUEST_COMPLETED",
            text: "تست کوئست دوم",
            weight: 5,
          },
        ],
      }),
    ]);
  });

  afterAll(async () => {
    if (!hasDatabase) return;

    await prisma.petReaction.deleteMany({
      where: { code: { in: REACTION_CODES } },
    });
    await prisma.course.deleteMany({ where: { slug: SLUG } });
    await prisma.user.deleteMany({ where: { email: { contains: suffix } } });
  });

  it("starts as a baby dog without writing a row on read", async () => {
    const view = await getPetView(ids.basic, NOW, ZONE);

    expect(view).toMatchObject({
      species: "DOG",
      careScore: 0,
      stage: "BABY",
      nextStage: "SMALL",
      remaining: 40,
      percent: 0,
      canChangeSpecies: true,
      muted: false,
      soundEnabled: true,
      quiet: false,
      bubbleSuppressed: false,
    });
    await expect(
      prisma.pet.findUnique({ where: { userId: ids.basic } }),
    ).resolves.toBeNull();
  });

  it("derives a larger stage from lessons, quests and active days", async () => {
    const view = await getPetView(ids.facts, NOW, ZONE);

    expect(view.careScore).toBe(2 * 10 + 1 * 15 + 2 * 5);
    expect(view.stage).toBe("SMALL");
    expect(view.nextStage).toBe("TEEN");
    expect(view.canChangeSpecies).toBe(true);
  });

  it("adds a capped, rate-limited care bonus without touching XP", async () => {
    const first = await interactWithPet(ids.basic, "pet", NOW, ZONE);
    expect(first.careScore).toBe(PET_CARE.interaction.pet);

    await expect(
      interactWithPet(ids.basic, "feed", new Date(NOW.getTime() + 30_000), ZONE),
    ).rejects.toMatchObject({ code: "cooldown" });

    const fed = await interactWithPet(
      ids.basic,
      "feed",
      new Date(NOW.getTime() + 61_000),
      ZONE,
    );
    expect(fed.careScore).toBe(
      PET_CARE.interaction.pet + PET_CARE.interaction.feed,
    );

    const played = await interactWithPet(
      ids.basic,
      "play",
      new Date(NOW.getTime() + 122_000),
      ZONE,
    );
    expect(played.careScore).toBe(
      PET_CARE.interaction.pet +
        PET_CARE.interaction.feed +
        PET_CARE.interaction.play,
    );

    await prisma.pet.update({
      where: { userId: ids.basic },
      data: { careBonus: PET_CARE.bonusCap - 1 },
    });
    const petted = await interactWithPet(
      ids.basic,
      "pet",
      new Date(NOW.getTime() + 4 * 60_000),
      ZONE,
    );
    expect(petted.careScore).toBe(PET_CARE.bonusCap);

    const again = await interactWithPet(
      ids.basic,
      "feed",
      new Date(NOW.getTime() + 5 * 60_000),
      ZONE,
    );
    expect(again.careScore).toBe(PET_CARE.bonusCap);

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: ids.basic },
      select: { xp: true },
    });
    expect(user.xp).toBe(0);
  });

  it("changes species while small but locks it from the teen stage", async () => {
    const changed = await changePetSpecies(ids.basic, "CAT", NOW, ZONE);
    expect(changed.species).toBe("CAT");
    await expect(getPetView(ids.basic, NOW, ZONE)).resolves.toMatchObject({
      species: "CAT",
    });

    const teen = await getPetView(ids.teen, NOW, ZONE);
    expect(teen.careScore).toBe(8 * 10 + 2 * 15 + 2 * 5);
    expect(teen.stage).toBe("TEEN");
    expect(teen.canChangeSpecies).toBe(false);

    await expect(
      changePetSpecies(ids.teen, "CRAB", NOW, ZONE),
    ).rejects.toBeInstanceOf(PetError);
    await expect(
      prisma.pet.findUnique({ where: { userId: ids.teen } }),
    ).resolves.toBeNull();
  });

  it("shows one seeded bubble per cooldown and avoids an immediate repeat", async () => {
    const first = await takePetBubble(ids.facts, NOW, ZONE);
    expect(first).not.toBeNull();
    expect(first?.event).toBe("QUEST_COMPLETED");
    expect(first?.text.length).toBeGreaterThan(0);

    const stored = await prisma.pet.findUniqueOrThrow({
      where: { userId: ids.facts },
      select: { lastBubbleAt: true, lastReactionCode: true },
    });
    expect(stored.lastBubbleAt).toEqual(NOW);
    expect(stored.lastReactionCode).not.toBeNull();

    await expect(takePetBubble(ids.facts, NOW, ZONE)).resolves.toBeNull();

    const later = new Date(NOW.getTime() + PET_BUBBLE_COOLDOWN_MS);
    const second = await takePetBubble(ids.facts, later, ZONE);
    expect(second).not.toBeNull();
    expect(second?.text).not.toBe(first?.text);
  });

  it("returns no bubble while the pet is muted or during quiet hours", async () => {
    const mutedView = await getPetView(ids.muted, NOW, ZONE);
    expect(mutedView).toMatchObject({ muted: true, quiet: false, bubbleSuppressed: true });
    await expect(takePetBubble(ids.muted, NOW, ZONE)).resolves.toBeNull();
    await expect(
      prisma.pet.findUnique({ where: { userId: ids.muted } }),
    ).resolves.toBeNull();

    const quietView = await getPetView(ids.quiet, NOW, ZONE);
    expect(quietView).toMatchObject({ muted: false, quiet: true, bubbleSuppressed: true });
    await expect(takePetBubble(ids.quiet, NOW, ZONE)).resolves.toBeNull();
    await expect(
      prisma.pet.findUnique({ where: { userId: ids.quiet } }),
    ).resolves.toBeNull();
  });

  it("deletes the pet and settings with the account", async () => {
    await interactWithPet(ids.cascade, "pet", NOW, ZONE);
    await prisma.userSetting.create({
      data: { userId: ids.cascade, petMuted: false },
    });

    await prisma.user.delete({ where: { id: ids.cascade } });

    await expect(
      prisma.pet.findUnique({ where: { userId: ids.cascade } }),
    ).resolves.toBeNull();
    await expect(
      prisma.userSetting.findUnique({ where: { userId: ids.cascade } }),
    ).resolves.toBeNull();
  });
});
