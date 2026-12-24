import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { addDays, localDayStart, zonedDayStart } from "@/domain/local-day";
import { PET_BUBBLE_COOLDOWN_MS } from "@/domain/pet";
import { companionLessonMemory } from "@/domain/companion";
import { recordCompanionMemories } from "./companion-memories";
import {
  PetError,
  adoptCompanion,
  getPetBond,
  getPetPresence,
  getPetView,
  setPetAccessory,
  takePetBubble,
} from "./pet";

/**
 * Companion-that-remembers redesign against PostgreSQL: one-shot adoption,
 * daily-capped growth from real learning facts, shared memories, study-driven
 * personality/daily wish, stage-unlocked keepsakes, gentle absence, quiet/mute
 * bubble suppression and cascade cleanup. Nothing here writes XP on read or
 * lets interactions create growth.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const SLUG = `pet-course-${suffix}`;
const ZONE = "Asia/Tehran";
const NOW = new Date("2026-12-10T09:00:00.000Z"); // 12:30 in Tehran
const TODAY = localDayStart(NOW, ZONE);
const YESTERDAY = addDays(TODAY, -1);
const TWO_DAYS_AGO = addDays(TODAY, -2);
const REACTION_CODES = [
  `test_pet_small_quest_a_${suffix}`,
  `test_pet_small_quest_b_${suffix}`,
];

const ids = {
  basic: "",
  facts: "",
  teen: "",
  caseDay: "",
  muted: "",
  quiet: "",
  away: "",
  cascade: "",
  course: "",
  lesson: "",
  question: "",
};

describe.skipIf(!hasDatabase)("companion that remembers (integration)", () => {
  beforeAll(async () => {
    if (!hasDatabase) return;

    const course = await prisma.course.create({
      data: {
        slug: SLUG,
        title: "درس آزمایشی همراه",
        description: "throwaway",
        status: "PUBLISHED",
      },
      select: { id: true },
    });
    ids.course = course.id;

    const lesson = await prisma.lesson.create({
      data: {
        courseId: ids.course,
        slug: "companion-lesson",
        title: "درس آزمایشی",
        content: "throwaway",
        order: 0,
      },
      select: { id: true },
    });
    ids.lesson = lesson.id;

    const question = await prisma.question.create({
      data: {
        lessonId: ids.lesson,
        prompt: "question for closed companion cases",
      },
      select: { id: true },
    });
    ids.question = question.id;

    const [basic, facts, teen, caseDay, muted, quiet, away, cascade] =
      await Promise.all([
      prisma.user.create({
        data: { email: `pet-basic-${suffix}@narm.test`, timeZone: ZONE },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `pet-facts-${suffix}@narm.test`, timeZone: ZONE },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `pet-teen-${suffix}@narm.test`, timeZone: ZONE },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `pet-caseday-${suffix}@narm.test`, timeZone: ZONE },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `pet-muted-${suffix}@narm.test`, timeZone: ZONE },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `pet-quiet-${suffix}@narm.test`, timeZone: ZONE },
        select: { id: true },
      }),
      prisma.user.create({
        data: {
          email: `pet-away-${suffix}@narm.test`,
          timeZone: ZONE,
          lastActiveDay: addDays(TODAY, -4),
        },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `pet-cascade-${suffix}@narm.test`, timeZone: ZONE },
        select: { id: true },
      }),
    ]);
    ids.basic = basic.id;
    ids.facts = facts.id;
    ids.teen = teen.id;
    ids.caseDay = caseDay.id;
    ids.muted = muted.id;
    ids.quiet = quiet.id;
    ids.away = away.id;
    ids.cascade = cascade.id;

    // Facts learner: 30 capped growth today + 14 yesterday = 44 -> SMALL.
    // A large legacy careBonus is ignored.
    await prisma.pet.create({
      data: {
        userId: ids.facts,
        name: "مهر",
        species: "DOG",
        careBonus: 60,
        adoptedAt: NOW,
      },
    });
    // Teen learner: three perfect growth days (30 each) = 90 -> TEEN.
    await prisma.pet.create({
      data: { userId: ids.teen, name: "دریا", species: "CAT", adoptedAt: NOW },
    });
    await prisma.pet.create({
      data: { userId: ids.caseDay, name: "شب", species: "CAT", adoptedAt: NOW },
    });
    await prisma.pet.create({
      data: { userId: ids.muted, name: "آرام", species: "CAT", adoptedAt: NOW },
    });
    await prisma.pet.create({
      data: { userId: ids.quiet, name: "سایه", species: "CAT", adoptedAt: NOW },
    });
    await prisma.pet.create({
      data: { userId: ids.away, name: "خفته", species: "CAT", adoptedAt: NOW },
    });

    const expiresAt = zonedDayStart(addDays(TODAY, 1), ZONE);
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
        data: Array.from({ length: 3 }, () => ({
          userId: ids.teen,
          lessonId: ids.lesson,
          score: 3,
          maxScore: 3,
          completedAt: NOW,
        })),
      }),
      prisma.streakDay.createMany({
        data: [
          {
            userId: ids.facts,
            day: TODAY,
            lessonsCompleted: 2,
            totalAnswers: 2,
            correctAnswers: 2,
          },
          {
            userId: ids.facts,
            day: YESTERDAY,
            lessonsCompleted: 1,
            totalAnswers: 2,
            correctAnswers: 2,
          },
          ...[TODAY, YESTERDAY, TWO_DAYS_AGO].map((day) => ({
            userId: ids.teen,
            day,
            lessonsCompleted: 2,
            totalAnswers: 2,
            correctAnswers: 2,
          })),
        ],
      }),
      prisma.caseFile.createMany({
        data: [
          {
            userId: ids.caseDay,
            lessonId: ids.lesson,
            questionId: ids.question,
            status: "CLOSED",
            // 23:30 Tehran on Dec 9 = 20:00 UTC.
            closedAt: new Date("2026-12-09T20:00:00.000Z"),
          },
          {
            userId: ids.caseDay,
            lessonId: ids.lesson,
            questionId: ids.question,
            status: "CLOSED",
            // 00:30 Tehran on Dec 10 = 21:00 UTC on Dec 9.
            closedAt: new Date("2026-12-09T21:00:00.000Z"),
          },
          {
            userId: ids.caseDay,
            lessonId: ids.lesson,
            questionId: ids.question,
            status: "CLOSED",
            // 01:00 Tehran on Dec 10 = 21:30 UTC on Dec 9.
            closedAt: new Date("2026-12-09T21:30:00.000Z"),
          },
        ],
      }),
      prisma.quest.createMany({
        data: [
          {
            userId: ids.facts,
            day: TODAY,
            code: "quest-1",
            kind: "COMPLETE_LESSON" as const,
            title: "کوئست آزمایشی",
            description: "test",
            target: 1,
            rewardXp: 10,
            status: "COMPLETED" as const,
            completedAt: NOW,
            expiresAt,
          },
          ...[TODAY, YESTERDAY, TWO_DAYS_AGO].map((day) => ({
            userId: ids.teen,
            day,
            code: "quest-1",
            kind: "COMPLETE_LESSON" as const,
            title: "کوئست آزمایشی",
            description: "test",
            target: 1,
            rewardXp: 10,
            status: "COMPLETED" as const,
            completedAt: NOW,
            expiresAt,
          })),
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
            text: "کوئستت تمام شد!",
            weight: 5,
          },
          {
            code: REACTION_CODES[1]!,
            species: "DOG",
            stage: "SMALL",
            event: "QUEST_COMPLETED",
            text: "کوئستت تمام شد، آفرین.",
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

  it("keeps an unadopted learner read-only and adopts once with a memory", async () => {
    const before = await getPetView(ids.basic, NOW, ZONE);
    expect(before).toMatchObject({
      adopted: false,
      name: null,
      species: "DOG",
      stage: "BABY",
      growthScore: 0,
      dailyWish: null,
      memories: [],
      muted: false,
      soundEnabled: true,
      quiet: false,
      bubbleSuppressed: false,
    });
    expect(before.absence.daysAway).toBe(0);
    await expect(
      prisma.pet.findUnique({ where: { userId: ids.basic } }),
    ).resolves.toBeNull();
    await expect(getPetBond(ids.basic, NOW)).resolves.toBeNull();
    await expect(
      getPetPresence(
        { id: ids.basic, streak: 0, timeZone: ZONE, lastActiveDay: null },
        NOW,
      ),
    ).resolves.toBeNull();

    await expect(
      adoptCompanion(ids.basic, { name: "!", species: "CAT" }, NOW, ZONE),
    ).rejects.toMatchObject({ code: "invalid" });
    await expect(
      prisma.pet.findUnique({ where: { userId: ids.basic } }),
    ).resolves.toBeNull();

    const adopted = await adoptCompanion(
      ids.basic,
      { name: "  نارنج  ", species: "CAT" },
      NOW,
      ZONE,
    );
    expect(adopted).toMatchObject({
      adopted: true,
      name: "نارنج",
      species: "CAT",
      stage: "BABY",
      personality: { key: "steady" },
      absence: { daysAway: 0, resting: false },
    });
    expect(adopted.dailyWish?.kind).toBe("lesson");
    expect(adopted.memories).toHaveLength(1);
    expect(adopted.memories[0]).toMatchObject({ kind: "ADOPTION" });
    expect(adopted.memories[0]?.title).toContain("نارنج");

    await expect(
      adoptCompanion(ids.basic, { name: "دیگری", species: "DOG" }, NOW, ZONE),
    ).rejects.toBeInstanceOf(PetError);
    const stored = await prisma.pet.findUniqueOrThrow({
      where: { userId: ids.basic },
      select: { name: true, species: true },
    });
    expect(stored).toEqual({ name: "نارنج", species: "CAT" });
    await expect(prisma.petMemory.count({ where: { userId: ids.basic } })).resolves.toBe(1);

    const bond = await getPetBond(ids.basic, NOW);
    expect(bond).toEqual({ name: "نارنج", species: "CAT", stage: "BABY", bonus: 0 });

    const presence = await getPetPresence(
      { id: ids.basic, streak: 0, timeZone: ZONE, lastActiveDay: null },
      NOW,
    );
    expect(presence).toEqual({
      species: "CAT",
      stage: "BABY",
      streak: 0,
      scene: "day",
      asleep: false,
      timeZone: ZONE,
    });
  });

  it("derives daily-capped growth from persisted facts without writing on read", async () => {
    const view = await getPetView(ids.facts, NOW, ZONE);

    expect(view).toMatchObject({
      adopted: true,
      name: "مهر",
      species: "DOG",
    });
    expect(view.growthScore).toBe(44);
    expect(view.todayGrowth).toBe(30);
    expect(view.dailyCap).toBe(30);
    expect(view.stage).toBe("SMALL");
    expect(view.nextStage).toBe("TEEN");
    expect(view.percent).toBeGreaterThan(0);
    expect(view.stats).toMatchObject({
      activeDays: 2,
      lessons: 2,
      quests: 1,
    });
    expect(view.dailyWish?.kind).toBe("rest");
    expect(view.bondXp).toBe(1);

    const bond = await getPetBond(ids.facts, NOW);
    expect(bond).toEqual({ name: "مهر", species: "DOG", stage: "SMALL", bonus: 1 });

    const presence = await getPetPresence(
      { id: ids.facts, streak: 0, timeZone: ZONE, lastActiveDay: null },
      NOW,
    );
    expect(presence).toMatchObject({ species: "DOG", stage: "SMALL" });

    const petBefore = await prisma.pet.findUniqueOrThrow({
      where: { userId: ids.facts },
      select: { updatedAt: true, name: true, accessoryKey: true },
    });
    const memoriesBefore = await prisma.petMemory.count({
      where: { userId: ids.facts },
    });

    await getPetView(ids.facts, NOW, ZONE);
    await getPetView(ids.facts, NOW, ZONE);

    const petAfter = await prisma.pet.findUniqueOrThrow({
      where: { userId: ids.facts },
      select: { updatedAt: true, name: true, accessoryKey: true },
    });
    expect(petAfter).toEqual(petBefore);
    await expect(
      prisma.petMemory.count({ where: { userId: ids.facts } }),
    ).resolves.toBe(memoriesBefore);
  });

  it("aggregates closed cases by the learner's local day in SQL", async () => {
    const tehran = await getPetView(ids.caseDay, NOW, ZONE);
    expect(tehran).toMatchObject({
      stage: "SMALL",
      growthScore: 44,
      todayGrowth: 28,
      stats: { activeDays: 2, closedCases: 3 },
    });

    // The same instants all fall on Dec 9 in UTC: one capped day (24 + 4 = 28).
    const utc = await getPetView(ids.caseDay, NOW, "UTC");
    expect(utc).toMatchObject({
      stage: "BABY",
      growthScore: 28,
      todayGrowth: 0,
      stats: { activeDays: 1, closedCases: 3 },
    });
  });

  it("unlocks optional keepsakes by stage and never gates XP or growth", async () => {
    const facts = await getPetView(ids.facts, NOW, ZONE);
    expect(
      facts.accessories.map((item) => [item.key, item.unlocked, item.equipped]),
    ).toEqual([
      ["bookmark", true, false],
      ["scarf", false, false],
      ["lamp", false, false],
    ]);

    await expect(
      setPetAccessory(ids.basic, "bookmark", NOW, ZONE),
    ).rejects.toMatchObject({ code: "locked" });
    await expect(
      prisma.pet.findUniqueOrThrow({
        where: { userId: ids.basic },
        select: { accessoryKey: true },
      }),
    ).resolves.toEqual({ accessoryKey: null });

    const userXpBefore = await prisma.user.findUniqueOrThrow({
      where: { id: ids.facts },
      select: { xp: true },
    });
    const equipped = await setPetAccessory(ids.facts, "bookmark", NOW, ZONE);
    expect(equipped.equippedAccessory).toBe("bookmark");
    expect(equipped.growthScore).toBe(facts.growthScore);
    expect(
      equipped.accessories.find((item) => item.key === "bookmark")?.equipped,
    ).toBe(true);

    const reloaded = await getPetView(ids.facts, NOW, ZONE);
    expect(reloaded.equippedAccessory).toBe("bookmark");

    const cleared = await setPetAccessory(ids.facts, null, NOW, ZONE);
    expect(cleared.equippedAccessory).toBeNull();

    const teen = await getPetView(ids.teen, NOW, ZONE);
    expect(teen).toMatchObject({
      stage: "TEEN",
      growthScore: 90,
      todayGrowth: 30,
    });
    await expect(
      getPetPresence(
        { id: ids.teen, streak: 0, timeZone: ZONE, lastActiveDay: null },
        NOW,
      ),
    ).resolves.toMatchObject({ species: "CAT", stage: "TEEN" });
    expect(teen.accessories.map((item) => [item.key, item.unlocked])).toEqual([
      ["bookmark", true],
      ["scarf", true],
      ["lamp", false],
    ]);
    await expect(
      setPetAccessory(ids.teen, "lamp", NOW, ZONE),
    ).rejects.toMatchObject({ code: "locked" });
    const scarfed = await setPetAccessory(ids.teen, "scarf", NOW, ZONE);
    expect(scarfed.equippedAccessory).toBe("scarf");

    const userXpAfter = await prisma.user.findUniqueOrThrow({
      where: { id: ids.facts },
      select: { xp: true },
    });
    expect(userXpAfter.xp).toBe(userXpBefore.xp);
  });

  it("records shared memories idempotently and shows newest first", async () => {
    const at = NOW;
    const draft = companionLessonMemory({
      userId: ids.facts,
      attemptId: `mem-${suffix}`,
      lessonTitle: "کسرها",
      score: 2,
      maxScore: 3,
      occurredAt: at,
    });
    await Promise.all([
      recordCompanionMemories(prisma, ids.facts, [draft]),
      recordCompanionMemories(prisma, ids.facts, [draft]),
    ]);
    await recordCompanionMemories(prisma, ids.facts, [
      {
        ...draft,
        eventKey: `quest-mem-${suffix}`,
        kind: "QUEST",
        title: "کوئست به یاد ماندنی",
        occurredAt: new Date(at.getTime() + 60_000),
      },
    ]);

    const rows = await prisma.petMemory.findMany({
      where: { userId: ids.facts },
      orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    });
    expect(rows).toHaveLength(2);
    expect(rows[0]?.title).toBe("کوئست به یاد ماندنی");

    const view = await getPetView(ids.facts, NOW, ZONE);
    expect(view.memories.map((memory) => memory.kind)).toEqual([
      "QUEST",
      "LESSON",
    ]);
    expect(view.memories.every((memory) => memory.dateLabel.length > 0)).toBe(
      true,
    );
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

  it("suppresses bubbles when muted or during quiet hours without writing state", async () => {
    const mutedView = await getPetView(ids.muted, NOW, ZONE);
    expect(mutedView).toMatchObject({
      adopted: true,
      muted: true,
      quiet: false,
      bubbleSuppressed: true,
    });
    await expect(takePetBubble(ids.muted, NOW, ZONE)).resolves.toBeNull();
    await expect(
      prisma.pet.findUniqueOrThrow({
        where: { userId: ids.muted },
        select: { lastBubbleAt: true },
      }),
    ).resolves.toEqual({ lastBubbleAt: null });

    const quietView = await getPetView(ids.quiet, NOW, ZONE);
    expect(quietView).toMatchObject({
      adopted: true,
      muted: false,
      quiet: true,
      bubbleSuppressed: true,
    });
    await expect(takePetBubble(ids.quiet, NOW, ZONE)).resolves.toBeNull();
    await expect(
      prisma.pet.findUniqueOrThrow({
        where: { userId: ids.quiet },
        select: { lastBubbleAt: true },
      }),
    ).resolves.toEqual({ lastBubbleAt: null });
  });

  it("greets warmly after quiet days and lets the companion nap", async () => {
    const view = await getPetView(ids.away, NOW, ZONE);
    expect(view.absence.daysAway).toBe(4);
    expect(view.absence.resting).toBe(true);
    expect(view.absence.note).toContain("استراحت");
    expect(view.mood).toBe("sleepy");
    expect(view.growthScore).toBe(0);

    const presence = await getPetPresence(
      {
        id: ids.away,
        streak: 0,
        timeZone: ZONE,
        lastActiveDay: addDays(TODAY, -4),
      },
      NOW,
    );
    expect(presence).toMatchObject({ asleep: true, species: "CAT" });
  });

  it("deletes the companion and its memories with the account", async () => {
    await adoptCompanion(
      ids.cascade,
      { name: "رفتنی", species: "DOG" },
      NOW,
      ZONE,
    );
    await prisma.userSetting.create({
      data: { userId: ids.cascade, petMuted: false },
    });
    await expect(
      prisma.petMemory.count({ where: { userId: ids.cascade } }),
    ).resolves.toBe(1);

    await prisma.user.delete({ where: { id: ids.cascade } });

    await expect(
      prisma.pet.findUnique({ where: { userId: ids.cascade } }),
    ).resolves.toBeNull();
    await expect(
      prisma.petMemory.count({ where: { userId: ids.cascade } }),
    ).resolves.toBe(0);
    await expect(
      prisma.userSetting.findUnique({ where: { userId: ids.cascade } }),
    ).resolves.toBeNull();
  });
});
