import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getPlacementView } from "@/server/db/placement";
import {
  answerPlacementQuestion,
  completePlacement,
  PlacementError,
  restartPlacement,
  skipPlacementQuestion,
  startPlacement,
} from "./placement";

/**
 * Placement integration tests use the seeded diagnostic bank and the seeded
 * course (CI runs `db:seed` before tests). Each test user is isolated and is
 * deleted afterwards.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

type BankQuestion = {
  id: string;
  options: { id: string; isCorrect: boolean }[];
};

const emails = {
  main: `placement-main-${suffix}@narm.test`,
  perfect: `placement-perfect-${suffix}@narm.test`,
  zero: `placement-zero-${suffix}@narm.test`,
};

describe.skipIf(!hasDatabase)("placement (integration)", () => {
  let bank: BankQuestion[] = [];
  let lessonIds: string[] = [];
  let userMain = "";
  let userPerfect = "";
  let userZero = "";

  beforeAll(async () => {
    bank = await prisma.placementQuestion.findMany({
      orderBy: { order: "asc" },
      select: {
        id: true,
        options: { select: { id: true, isCorrect: true } },
      },
    });

    if (bank.length === 0) {
      throw new Error("Placement bank is empty. Run `npm run db:seed` first.");
    }

    const course = await prisma.course.findFirst({
      where: { slug: "system-design-basics" },
      select: {
        lessons: { orderBy: { order: "asc" }, select: { id: true } },
      },
    });
    lessonIds = course?.lessons.map((lesson) => lesson.id) ?? [];

    const [main, perfect, zero] = await Promise.all(
      Object.values(emails).map((email) =>
        prisma.user.create({
          data: { email, name: "Placement Learner" },
          select: { id: true },
        }),
      ),
    );
    userMain = main.id;
    userPerfect = perfect.id;
    userZero = zero.id;
  });

  afterAll(async () => {
    if (!hasDatabase) return;

    await prisma.user.deleteMany({
      where: { email: { in: Object.values(emails) } },
    });
    await prisma.$disconnect();
  });

  function correctOption(question: BankQuestion): string {
    return question.options.find((option) => option.isCorrect)!.id;
  }

  function wrongOption(question: BankQuestion): string {
    return question.options.find((option) => !option.isCorrect)!.id;
  }

  async function answerAll(userId: string, correct: boolean) {
    for (const question of bank) {
      await answerPlacementQuestion({
        userId,
        questionId: question.id,
        optionId: correct ? correctOption(question) : wrongOption(question),
      });
    }
  }

  it("starts idempotently and serves the first unanswered question", async () => {
    const first = await startPlacement(userMain);
    expect(first.status).toBe("IN_PROGRESS");
    expect(first.totalQuestions).toBe(bank.length);
    expect(first.answeredCount).toBe(0);
    expect(first.currentQuestion?.id).toBe(bank[0].id);

    const second = await startPlacement(userMain);
    expect(second.status).toBe("IN_PROGRESS");
    expect(second.answeredCount).toBe(0);
    expect(second.currentQuestion?.id).toBe(bank[0].id);
  });

  it("persists answers and resumes at the next unanswered question", async () => {
    const afterFirst = await answerPlacementQuestion({
      userId: userMain,
      questionId: bank[0].id,
      optionId: correctOption(bank[0]),
    });

    expect(afterFirst.answeredCount).toBe(1);
    expect(afterFirst.currentQuestion?.id).toBe(bank[1].id);

    // A fresh read (as if the browser was closed) resumes at the same place.
    const resumed = await getPlacementView(userMain);
    expect(resumed.status).toBe("IN_PROGRESS");
    expect(resumed.answeredCount).toBe(1);
    expect(resumed.currentQuestion?.id).toBe(bank[1].id);

    // Re-answering the same question replaces the answer instead of duplicating it.
    const replaced = await answerPlacementQuestion({
      userId: userMain,
      questionId: bank[0].id,
      optionId: wrongOption(bank[0]),
    });
    expect(replaced.answeredCount).toBe(1);
    expect(replaced.currentQuestion?.id).toBe(bank[1].id);
  });

  it("rejects options that belong to another question", async () => {
    const foreignOption = correctOption(bank[2]);

    await expect(
      answerPlacementQuestion({
        userId: userMain,
        questionId: bank[1].id,
        optionId: foreignOption,
      }),
    ).rejects.toBeInstanceOf(PlacementError);
  });

  it("skipping stores an unanswered record and advances the test", async () => {
    // bank[0] is already answered from the previous test; skipping keeps it
    // counted (as unanswered) and the learner moves to the next question.
    const afterSkipAnswered = await skipPlacementQuestion({
      userId: userMain,
      questionId: bank[0].id,
    });
    expect(afterSkipAnswered.answeredCount).toBe(1);
    expect(afterSkipAnswered.currentQuestion?.id).toBe(bank[1].id);

    const afterSkipNext = await skipPlacementQuestion({
      userId: userMain,
      questionId: bank[1].id,
    });
    expect(afterSkipNext.answeredCount).toBe(2);
    expect(afterSkipNext.currentQuestion?.id).toBe(bank[2].id);
  });

  it("scores server-side, recommends the last lesson for a perfect score, and completes idempotently", async () => {
    await startPlacement(userPerfect);
    await answerAll(userPerfect, true);

    const completed = await completePlacement(userPerfect);
    expect(completed.status).toBe("COMPLETED");
    expect(completed.result?.score).toBe(bank.length);
    expect(completed.result?.maxScore).toBe(bank.length);
    expect(completed.result?.recommendedLesson?.slug).toBe(
      (await prisma.lesson.findUnique({ where: { id: lessonIds.at(-1)! }, select: { slug: true } }))!.slug,
    );

    const stored = await prisma.placementResult.findUniqueOrThrow({
      where: { userId: userPerfect },
      select: { completedAt: true },
    });

    const repeated = await completePlacement(userPerfect);
    expect(repeated.status).toBe("COMPLETED");
    expect(repeated.result?.score).toBe(bank.length);

    const after = await prisma.placementResult.findUniqueOrThrow({
      where: { userId: userPerfect },
      select: { completedAt: true },
    });
    expect(after.completedAt?.toISOString()).toBe(stored.completedAt?.toISOString());
  });

  it("recommends the first lesson for a zero score", async () => {
    await startPlacement(userZero);
    await answerAll(userZero, false);

    const completed = await completePlacement(userZero);
    expect(completed.result?.score).toBe(0);
    expect(completed.result?.recommendedLesson?.slug).toBe(
      (await prisma.lesson.findUnique({ where: { id: lessonIds[0] }, select: { slug: true } }))!.slug,
    );
  });

  it("restarts a completed test without touching XP or level", async () => {
    const before = await prisma.user.findUniqueOrThrow({
      where: { id: userZero },
      select: { xp: true, level: true },
    });

    const restarted = await restartPlacement(userZero);
    expect(restarted.status).toBe("IN_PROGRESS");
    expect(restarted.answeredCount).toBe(0);
    expect(restarted.result).toBeNull();
    expect(restarted.currentQuestion?.id).toBe(bank[0].id);

    const after = await prisma.user.findUniqueOrThrow({
      where: { id: userZero },
      select: { xp: true, level: true },
    });
    expect(after).toEqual(before);
  });
});
