import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  PetMistakeError,
  answerDailyPetMistake,
  getOrCreateDailyPetMistake,
} from "./pet-mistakes";

const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const now = new Date("2026-12-19T10:00:00.000Z");
const nextLocalDay = new Date("2026-12-19T20:30:00.000Z");

describe.skipIf(!hasDatabase)("pet mistakes (integration)", () => {
  let courseId = "";
  let userFrozenId = "";
  let userAnswerId = "";
  let weakLessonId = "";
  let answerLessonId = "";
  const mistakeIds: string[] = [];
  let frozenMistakeIds: string[] = [];
  let answerMistake = { id: "", correctOptionId: "", wrongOptionId: "" };

  async function createMistake(input: {
    id: string;
    lessonId: string;
    order: number;
    claim: string;
  }) {
    mistakeIds.push(input.id);
    const correctId = `${input.id}__o1`;
    const wrongId = `${input.id}__o2`;
    await prisma.petMistake.create({
      data: {
        id: input.id,
        lessonId: input.lessonId,
        claim: input.claim,
        prompt: `${input.claim}؟`,
        explanation: "توضیح کوتاه اشتباه رایج.",
        takeaway: "برداشت کلیدی.",
        order: input.order,
        active: true,
        options: {
          create: [
            { id: correctId, text: "گزینهٔ درست", isCorrect: true, order: 1 },
            { id: wrongId, text: "گزینهٔ نادرست", isCorrect: false, order: 2 },
          ],
        },
      },
    });
    return { id: input.id, correctOptionId: correctId, wrongOptionId: wrongId };
  }

  async function addWeakAttempt(
    userId: string,
    lessonId: string,
    questionId: string,
    optionId: string,
  ) {
    await prisma.lessonAttempt.create({
      data: {
        userId,
        lessonId,
        score: 0,
        maxScore: 3,
        completedAt: now,
        createdAt: now,
        answers: {
          create: Array.from({ length: 3 }, () => ({
            questionId,
            optionId,
            isCorrect: false,
          })),
        },
      },
    });
  }

  beforeAll(async () => {
    const course = await prisma.course.create({
      data: {
        slug: `pet-mistake-test-${suffix}`,
        title: "Pet mistake test course",
        status: "PUBLISHED",
      },
      select: { id: true },
    });
    courseId = course.id;

    const [lessonA, lessonB] = await Promise.all([
      prisma.lesson.create({
        data: {
          courseId,
          slug: "pet-lesson-a",
          title: "Pet lesson A",
          content: "# A",
          order: 1,
        },
        select: { id: true },
      }),
      prisma.lesson.create({
        data: {
          courseId,
          slug: "pet-lesson-b",
          title: "Pet lesson B",
          content: "# B",
          order: 2,
        },
        select: { id: true },
      }),
    ]);
    weakLessonId = lessonA.id;
    answerLessonId = lessonB.id;

    const questionInclude = {
      options: {
        create: [
          { text: "Correct", isCorrect: true, order: 1 },
          { text: "Wrong", isCorrect: false, order: 2 },
        ],
      },
    };
    const [questionA, questionB] = await Promise.all([
      prisma.question.create({
        data: {
          lessonId: weakLessonId,
          type: "SINGLE_CHOICE",
          prompt: "Pet question A?",
          order: 1,
          options: questionInclude.options,
        },
        select: { id: true, options: { select: { id: true, isCorrect: true } } },
      }),
      prisma.question.create({
        data: {
          lessonId: answerLessonId,
          type: "SINGLE_CHOICE",
          prompt: "Pet question B?",
          order: 1,
          options: questionInclude.options,
        },
        select: { id: true, options: { select: { id: true, isCorrect: true } } },
      }),
    ]);

    const [userFrozen, userAnswer] = await Promise.all([
      prisma.user.create({
        data: {
          email: `pet-frozen-${suffix}@narm.test`,
          name: "Frozen Learner",
          timeZone: "Asia/Tehran",
        },
        select: { id: true },
      }),
      prisma.user.create({
        data: {
          email: `pet-answer-${suffix}@narm.test`,
          name: "Answer Learner",
          timeZone: "Asia/Tehran",
        },
        select: { id: true },
      }),
    ]);
    userFrozenId = userFrozen.id;
    userAnswerId = userAnswer.id;

    await addWeakAttempt(
      userFrozenId,
      weakLessonId,
      questionA.id,
      questionA.options.find((option) => !option.isCorrect)!.id,
    );
    await addWeakAttempt(
      userAnswerId,
      answerLessonId,
      questionB.id,
      questionB.options.find((option) => !option.isCorrect)!.id,
    );

    const m1 = await createMistake({
      id: `pet-test-frozen-1-${suffix}`,
      lessonId: weakLessonId,
      order: 1,
      claim: "باور اشتباه آزمایشی اول",
    });
    const m2 = await createMistake({
      id: `pet-test-frozen-2-${suffix}`,
      lessonId: weakLessonId,
      order: 2,
      claim: "باور اشتباه آزمایشی دوم",
    });
    frozenMistakeIds = [m1.id, m2.id];
    answerMistake = await createMistake({
      id: `pet-test-answer-${suffix}`,
      lessonId: answerLessonId,
      order: 3,
      claim: "باور اشتباه آزمایشی پاسخ",
    });

    await prisma.pet.create({
      data: { userId: userAnswerId, species: "DOG", careBonus: 10 },
    });
  });

  afterAll(async () => {
    if (!hasDatabase) return;
    await prisma.user.deleteMany({
      where: { id: { in: [userFrozenId, userAnswerId] } },
    });
    await prisma.petMistake.deleteMany({ where: { id: { in: mistakeIds } } });
    await prisma.course.deleteMany({ where: { id: courseId } });
    await prisma.$disconnect();
  });

  it("freezes the first daily assignment across calls and refetches", async () => {
    const first = await getOrCreateDailyPetMistake(userFrozenId, now);
    expect(first).not.toBeNull();
    expect(frozenMistakeIds).toContain(first!.mistakeId);
    expect(first!.dayKey).toBe("2026-12-19");
    expect(first!.answered).toBe(false);
    expect(first!.options).toHaveLength(2);

    // Mid-day changes (deactivating the candidates) must not change today's pick.
    await prisma.petMistake.updateMany({
      where: { id: { in: frozenMistakeIds } },
      data: { active: false },
    });
    const again = await getOrCreateDailyPetMistake(userFrozenId, now);
    expect(again?.mistakeId).toBe(first!.mistakeId);
    await prisma.petMistake.updateMany({
      where: { id: { in: frozenMistakeIds } },
      data: { active: true },
    });
  });

  it("creates exactly one frozen row under concurrent first requests", async () => {
    const results = await Promise.all(
      Array.from({ length: 6 }, () =>
        getOrCreateDailyPetMistake(userFrozenId, nextLocalDay),
      ),
    );
    const ids = new Set(results.map((view) => view?.mistakeId));
    expect(ids.size).toBe(1);
    expect(results.every((view) => view?.dayKey === "2026-12-20")).toBe(true);
    const rows = await prisma.petMistakeDay.count({
      where: {
        userId: userFrozenId,
        day: new Date("2026-12-20T00:00:00.000Z"),
      },
    });
    expect(rows).toBe(1);
  });

  it("rejects while FEATURE_PET_MISTAKES is disabled", async () => {
    const previous = process.env.FEATURE_PET_MISTAKES;
    process.env.FEATURE_PET_MISTAKES = "false";
    try {
      await expect(
        getOrCreateDailyPetMistake(userFrozenId, now),
      ).rejects.toMatchObject({ code: "disabled" });
      await expect(
        answerDailyPetMistake({
          userId: userAnswerId,
          mistakeId: answerMistake.id,
          optionId: answerMistake.correctOptionId,
          now,
        }),
      ).rejects.toBeInstanceOf(PetMistakeError);
    } finally {
      if (previous === undefined) delete process.env.FEATURE_PET_MISTAKES;
      else process.env.FEATURE_PET_MISTAKES = previous;
    }
  });

  it("accepts exactly one answer under concurrency and touches no XP, pet or streak", async () => {
    const beforeUser = await prisma.user.findUniqueOrThrow({
      where: { id: userAnswerId },
      select: {
        xp: true,
        level: true,
        currentStreak: true,
        longestStreak: true,
        lastActiveDay: true,
      },
    });
    const beforePet = await prisma.pet.findUniqueOrThrow({
      where: { userId: userAnswerId },
    });
    const beforeCounts = {
      xpEvents: await prisma.xpEvent.count({ where: { userId: userAnswerId } }),
      streakDays: await prisma.streakDay.count({
        where: { userId: userAnswerId },
      }),
      questProgress: await prisma.quest.count({
        where: { userId: userAnswerId },
      }),
    };

    const current = await getOrCreateDailyPetMistake(userAnswerId, now);
    expect(current?.mistakeId).toBe(answerMistake.id);
    expect(current?.answered).toBe(false);

    const attempts = await Promise.allSettled(
      Array.from({ length: 4 }, () =>
        answerDailyPetMistake({
          userId: userAnswerId,
          mistakeId: answerMistake.id,
          optionId: answerMistake.correctOptionId,
          now,
        }),
      ),
    );
    const fulfilled = attempts.filter(
      (result): result is PromiseFulfilledResult<Awaited<ReturnType<typeof answerDailyPetMistake>>> =>
        result.status === "fulfilled",
    );
    const rejected = attempts.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(3);
    for (const failure of rejected) {
      expect(failure.reason).toBeInstanceOf(PetMistakeError);
      expect((failure.reason as PetMistakeError).code).toBe("conflict");
    }

    const won = fulfilled[0]!.value;
    expect(won.answered).toBe(true);
    expect(won.selectedOptionId).toBe(answerMistake.correctOptionId);
    expect(won.isCorrect).toBe(true);
    expect(won.selectedText).toBe("گزینهٔ درست");
    expect(won.correctText).toBe("گزینهٔ درست");
    expect(won.explanation).toBe("توضیح کوتاه اشتباه رایج.");
    expect(won.takeaway).toBe("برداشت کلیدی.");

    // A later attempt with a different option still cannot overwrite the answer.
    await expect(
      answerDailyPetMistake({
        userId: userAnswerId,
        mistakeId: answerMistake.id,
        optionId: answerMistake.wrongOptionId,
        now,
      }),
    ).rejects.toMatchObject({ code: "conflict" });

    const afterView = await getOrCreateDailyPetMistake(userAnswerId, now);
    expect(afterView?.answered).toBe(true);
    expect(afterView?.isCorrect).toBe(true);
    expect(afterView?.options).toHaveLength(2);

    const evidence = await prisma.learningEvidence.findMany({
      where: { userId: userAnswerId, source: "PET_MISTAKE" },
    });
    expect(evidence).toHaveLength(1);
    expect(evidence[0]).toMatchObject({
      lessonId: answerLessonId,
      questionId: null,
      kind: "DIAGNOSE",
      isCorrect: true,
      helpLevel: "NONE",
      eventKey: `pet:${userAnswerId}:2026-12-19`,
    });

    const afterUser = await prisma.user.findUniqueOrThrow({
      where: { id: userAnswerId },
      select: {
        xp: true,
        level: true,
        currentStreak: true,
        longestStreak: true,
        lastActiveDay: true,
      },
    });
    const afterPet = await prisma.pet.findUniqueOrThrow({
      where: { userId: userAnswerId },
    });
    expect(afterUser).toEqual(beforeUser);
    expect(afterPet).toEqual(beforePet);
    expect(
      await prisma.xpEvent.count({ where: { userId: userAnswerId } }),
    ).toBe(beforeCounts.xpEvents);
    expect(
      await prisma.streakDay.count({ where: { userId: userAnswerId } }),
    ).toBe(beforeCounts.streakDays);
    expect(
      await prisma.quest.count({ where: { userId: userAnswerId } }),
    ).toBe(beforeCounts.questProgress);
  });

  it("opens a fresh single answer on the next local day", async () => {
    const nextView = await getOrCreateDailyPetMistake(userAnswerId, nextLocalDay);
    expect(nextView?.dayKey).toBe("2026-12-20");
    expect(nextView?.answered).toBe(false);
    const nextMistakeId = nextView!.mistakeId;
    const nextMistake = await prisma.petMistake.findUniqueOrThrow({
      where: { id: nextMistakeId },
      include: { options: true },
    });
    const wrongOption = nextMistake.options.find((option) => !option.isCorrect);
    const correctOption = nextMistake.options.find((option) => option.isCorrect);
    if (!wrongOption || !correctOption) {
      throw new Error("next pet mistake needs both a wrong and a correct option");
    }
    const wrongOptionId = wrongOption.id;

    const answered = await answerDailyPetMistake({
      userId: userAnswerId,
      mistakeId: nextMistakeId,
      optionId: wrongOptionId,
      now: nextLocalDay,
    });
    expect(answered.answered).toBe(true);
    expect(answered.isCorrect).toBe(false);
    expect(answered.selectedOptionId).toBe(wrongOptionId);
    expect(answered.selectedText).toBe(wrongOption.text);
    expect(answered.correctText).toBe(correctOption.text);

    const evidence = await prisma.learningEvidence.findMany({
      where: { userId: userAnswerId, source: "PET_MISTAKE" },
      orderBy: { eventKey: "asc" },
    });
    expect(evidence).toHaveLength(2);
    expect(evidence.map((row) => row.eventKey)).toEqual([
      `pet:${userAnswerId}:2026-12-19`,
      `pet:${userAnswerId}:2026-12-20`,
    ]);
    expect(evidence.map((row) => row.isCorrect)).toEqual([true, false]);
  });
});
