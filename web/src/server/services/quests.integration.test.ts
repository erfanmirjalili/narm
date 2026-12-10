import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { getQuestBoard } from "@/server/db/quests";
import { addDays, localDayStart } from "@/domain/local-day";
import { submitAttempt } from "./attempts";

/**
 * Integration tests for the daily-quest loop: lazy planning, progress written
 * inside the attempt transaction, one-time XP under the daily cap and the
 * end-of-day expiry guard.
 *
 * They run against the real PostgreSQL database and create their own isolated
 * user/course rows (tagged with a unique suffix), so they never touch seeded
 * demo data. Skipped when DATABASE_URL is absent.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const ids = {
  boardUserId: "",
  plannerUserId: "",
  progressUserId: "",
  capUserId: "",
  yesterdayUserId: "",
  staleUserId: "",
  courseId: "",
  lessonId: "",
  weakLessonId: "",
  weakQuestionId: "",
  weakSecondQuestionId: "",
  questionId: "",
  correctOptionId: "",
  wrongOptionId: "",
  secondQuestionId: "",
  secondCorrectOptionId: "",
};

function bothCorrect() {
  return [
    { questionId: ids.questionId, optionId: ids.correctOptionId },
    { questionId: ids.secondQuestionId, optionId: ids.secondCorrectOptionId },
  ];
}

describe.skipIf(!hasDatabase)("quests (integration)", () => {
  beforeAll(async () => {
    const createLearner = (name: string) =>
      prisma.user.create({
        data: { email: `quest-${name}-${suffix}@narm.test`, name },
        select: { id: true },
      });

    const [board, planner, progress, cap, yesterday, stale] = await Promise.all([
      createLearner("Board"),
      createLearner("Planner"),
      createLearner("Progress"),
      createLearner("Cap"),
      createLearner("Yesterday"),
      createLearner("Stale"),
    ]);
    ids.boardUserId = board.id;
    ids.plannerUserId = planner.id;
    ids.progressUserId = progress.id;
    ids.capUserId = cap.id;
    ids.yesterdayUserId = yesterday.id;
    ids.staleUserId = stale.id;

    // The capped learner starts the day at the XP cap: their ledger already
    // holds 300 XP earned today, so every reward this suite can produce must
    // be clamped to zero.
    await prisma.user.update({
      where: { id: ids.capUserId },
      data: {
        xp: 300,
        xpEvents: {
          create: [
            { amount: 100, reason: "lesson_completed", sourceId: `cap-a-${suffix}` },
            { amount: 100, reason: "lesson_completed", sourceId: `cap-b-${suffix}` },
            { amount: 100, reason: "lesson_completed", sourceId: `cap-c-${suffix}` },
          ],
        },
      },
    });

    const course = await prisma.course.create({
      data: {
        slug: `quest-test-${suffix}`,
        title: "Quest test course",
        status: "PUBLISHED",
      },
      select: { id: true },
    });
    ids.courseId = course.id;

    const first = await prisma.question.create({
      data: {
        lesson: {
          create: {
            courseId: course.id,
            slug: "lesson-one",
            title: "Lesson one",
            content: "# One",
            order: 1,
          },
        },
        type: "SINGLE_CHOICE",
        prompt: "First question?",
        explanation: "First explanation.",
        order: 1,
        options: {
          create: [
            { text: "Correct", isCorrect: true, order: 1 },
            { text: "Wrong", isCorrect: false, order: 2 },
          ],
        },
      },
      select: {
        id: true,
        lessonId: true,
        options: { select: { id: true, isCorrect: true } },
      },
    });
    ids.questionId = first.id;
    ids.lessonId = first.lessonId;
    ids.correctOptionId = first.options.find((option) => option.isCorrect)!.id;
    ids.wrongOptionId = first.options.find((option) => !option.isCorrect)!.id;

    const second = await prisma.question.create({
      data: {
        lessonId: first.lessonId,
        type: "SINGLE_CHOICE",
        prompt: "Second question?",
        explanation: "Second explanation.",
        order: 2,
        options: {
          create: [
            { text: "Correct too", isCorrect: true, order: 1 },
            { text: "Wrong too", isCorrect: false, order: 2 },
          ],
        },
      },
      select: {
        id: true,
        options: { select: { id: true, isCorrect: true } },
      },
    });
    ids.secondQuestionId = second.id;
    ids.secondCorrectOptionId =
      second.options.find((option) => option.isCorrect)!.id;

    // A second lesson used only as weak-topic evidence for the planner.
    const weak = await prisma.question.create({
      data: {
        lesson: {
          create: {
            courseId: course.id,
            slug: "lesson-weak",
            title: "Weak lesson",
            content: "# Weak",
            order: 2,
          },
        },
        type: "SINGLE_CHOICE",
        prompt: "Weak question?",
        explanation: "Weak explanation.",
        order: 1,
        options: {
          create: [
            { text: "Correct", isCorrect: true, order: 1 },
            { text: "Wrong", isCorrect: false, order: 2 },
          ],
        },
      },
      select: { id: true, lessonId: true },
    });
    ids.weakLessonId = weak.lessonId;

    const weakSecond = await prisma.question.create({
      data: {
        lessonId: weak.lessonId,
        type: "SINGLE_CHOICE",
        prompt: "Second weak question?",
        explanation: "Second weak explanation.",
        order: 2,
        options: {
          create: [
            { text: "Correct", isCorrect: true, order: 1 },
            { text: "Wrong", isCorrect: false, order: 2 },
          ],
        },
      },
      select: { id: true },
    });
    ids.weakSecondQuestionId = weakSecond.id;
    ids.weakQuestionId = weak.id;
  });

  afterAll(async () => {
    if (!hasDatabase) return;

    // Deleting the users cascades attempts, quests, XP events and enrollments;
    // deleting the course removes lessons, questions and options.
    await prisma.user.deleteMany({
      where: { email: { contains: `quest-${suffix}` } },
    });
    await prisma.course.deleteMany({ where: { id: ids.courseId } });
    await prisma.$disconnect();
  });

  it("plans exactly three quests once per local day", async () => {
    const first = await getQuestBoard(ids.boardUserId);

    expect(first.quests).toHaveLength(3);
    expect(first.quests.map((quest) => quest.code)).toEqual([
      "focus",
      "practice",
      "variety",
    ]);
    expect(first.quests.map((quest) => quest.rewardXp)).toEqual([50, 30, 20]);
    expect(first.quests.every((quest) => quest.status === "PENDING")).toBe(true);

    const rows = await prisma.quest.count({ where: { userId: ids.boardUserId } });
    expect(rows).toBe(3);

    // Reopening the dashboard returns the same set instead of a second copy.
    const second = await getQuestBoard(ids.boardUserId);
    expect(second.quests.map((quest) => quest.title)).toEqual(
      first.quests.map((quest) => quest.title),
    );
    const afterReopen = await prisma.quest.count({
      where: { userId: ids.boardUserId },
    });
    expect(afterReopen).toBe(3);
  });

  it("builds the focus quest from real recent mistakes", async () => {
    // Two completed attempts, all answers wrong: four answers inside the
    // window, zero percent accuracy — a textbook weak topic.
    for (const attemptNumber of [1, 2]) {
      const attempt = await prisma.lessonAttempt.create({
        data: {
          userId: ids.plannerUserId,
          lessonId: ids.weakLessonId,
          idempotencyKey: `planner-history-${attemptNumber}-${suffix}`,
          score: 0,
          maxScore: 2,
          variant: 1,
          completedAt: new Date(),
          answers: {
            create: [
              { questionId: ids.weakQuestionId, isCorrect: false },
              { questionId: ids.weakSecondQuestionId, isCorrect: false },
            ],
          },
        },
        select: { id: true },
      });
      expect(attempt.id).toBeTruthy();
    }

    const board = await getQuestBoard(ids.plannerUserId);
    const focus = board.quests.find((quest) => quest.code === "focus");

    expect(focus?.kind).toBe("LESSON_CORRECT");
    expect(focus?.lessonTitle).toBe("Weak lesson");
    expect(focus?.title).toContain("Weak lesson");

    const row = await prisma.quest.findUniqueOrThrow({
      where: {
        userId_day_code: {
          userId: ids.plannerUserId,
          day: localDayStart(new Date()),
          code: "focus",
        },
      },
      select: { lessonId: true, target: true, rewardXp: true },
    });
    expect(row.lessonId).toBe(ids.weakLessonId);
    expect(row.target).toBe(5);
    expect(row.rewardXp).toBe(50);

    // Wrong-answer history also lives in AttemptAnswer, so it is real evidence.
    const history = await prisma.attemptAnswer.count({
      where: { attempt: { userId: ids.plannerUserId } },
    });
    expect(history).toBe(4);
  });

  it("advances progress in the attempt transaction and pays quest XP once", async () => {
    await getQuestBoard(ids.progressUserId);

    const before = await prisma.user.findUniqueOrThrow({
      where: { id: ids.progressUserId },
      select: { xp: true },
    });

    // Attempt 1: a finished lesson completes the practice quest (COMPLETE_
    // LESSON) and moves focus (5 correct) and variety (3 correct) forward.
    const first = await submitAttempt({
      userId: ids.progressUserId,
      lessonId: ids.lessonId,
      payload: { idempotencyKey: `quest-run-1-${suffix}`, answers: bothCorrect() },
    });

    expect(first.duplicate).toBe(false);
    expect(first.quests).toEqual([
      { code: "practice", title: expect.any(String), paidXp: 30 },
    ]);

    // Quest XP is part of the XP this attempt reports.
    expect(first.xp.awarded).toBe(first.xp.total - before.xp);

    const rows = await prisma.quest.findMany({
      where: { userId: ids.progressUserId },
      orderBy: { rewardXp: "desc" },
      select: { code: true, progress: true, status: true, paidXp: true },
    });
    expect(rows).toEqual([
      { code: "focus", progress: 2, status: "PENDING", paidXp: 0 },
      { code: "practice", progress: 1, status: "COMPLETED", paidXp: 30 },
      { code: "variety", progress: 2, status: "PENDING", paidXp: 0 },
    ]);

    // Attempt 2: two more correct answers finish variety (4 of 3) and leave
    // focus at 4 of 5. Quiz XP is zero (no improvement), so only the quest
    // reward is paid.
    const second = await submitAttempt({
      userId: ids.progressUserId,
      lessonId: ids.lessonId,
      payload: { idempotencyKey: `quest-run-2-${suffix}`, answers: bothCorrect() },
    });
    expect(second.quests).toEqual([
      { code: "variety", title: expect.any(String), paidXp: 20 },
    ]);
    expect(second.xp.awarded).toBe(20);

    // Attempt 3: focus completes with its full 50 XP reward.
    const third = await submitAttempt({
      userId: ids.progressUserId,
      lessonId: ids.lessonId,
      payload: { idempotencyKey: `quest-run-3-${suffix}`, answers: bothCorrect() },
    });
    expect(third.quests).toEqual([
      { code: "focus", title: expect.any(String), paidXp: 50 },
    ]);

    const questEvents = await prisma.xpEvent.findMany({
      where: { userId: ids.progressUserId, reason: "quest_complete" },
      orderBy: { amount: "asc" },
      select: { amount: true, sourceId: true },
    });
    expect(questEvents.map((event) => event.amount)).toEqual([20, 30, 50]);

    // A replayed submit returns the stored attempt and pays nothing new.
    const replay = await submitAttempt({
      userId: ids.progressUserId,
      lessonId: ids.lessonId,
      payload: { idempotencyKey: `quest-run-1-${suffix}`, answers: bothCorrect() },
    });
    expect(replay.duplicate).toBe(true);
    expect(replay.quests).toEqual([]);

    const eventsAfterReplay = await prisma.xpEvent.count({
      where: { userId: ids.progressUserId, reason: "quest_complete" },
    });
    expect(eventsAfterReplay).toBe(3);

    // The ledger still equals the stored XP, and the quests were paid exactly
    // once (50 + 30 + 20) on top of the attempt's quiz and daily rewards.
    const after = await prisma.user.findUniqueOrThrow({
      where: { id: ids.progressUserId },
      select: { xp: true },
    });
    const sum = await prisma.xpEvent.aggregate({
      where: { userId: ids.progressUserId },
      _sum: { amount: true },
    });
    expect(sum._sum.amount).toBe(after.xp);
    expect(after.xp).toBeGreaterThan(before.xp);
    expect(questEvents.reduce((total, event) => total + event.amount, 0)).toBe(100);
  });

  it("completes a quest with zero payout when the daily cap is exhausted", async () => {
    await getQuestBoard(ids.capUserId);

    const before = await prisma.user.findUniqueOrThrow({
      where: { id: ids.capUserId },
      select: { xp: true },
    });

    const result = await submitAttempt({
      userId: ids.capUserId,
      lessonId: ids.lessonId,
      payload: { idempotencyKey: `quest-cap-${suffix}`, answers: bothCorrect() },
    });

    // The cap already swallowed the quiz and daily XP; the quest still counts
    // as done but pays nothing.
    expect(result.xp.awarded).toBe(0);
    expect(result.quests).toEqual([
      { code: "practice", title: expect.any(String), paidXp: 0 },
    ]);

    const practice = await prisma.quest.findUniqueOrThrow({
      where: {
        userId_day_code: {
          userId: ids.capUserId,
          day: localDayStart(new Date()),
          code: "practice",
        },
      },
      select: { status: true, paidXp: true },
    });
    expect(practice.status).toBe("COMPLETED");
    expect(practice.paidXp).toBe(0);

    const questEvents = await prisma.xpEvent.count({
      where: { userId: ids.capUserId, reason: "quest_complete" },
    });
    expect(questEvents).toBe(0);

    const after = await prisma.user.findUniqueOrThrow({
      where: { id: ids.capUserId },
      select: { xp: true },
    });
    expect(after.xp).toBe(before.xp);

    const sum = await prisma.xpEvent.aggregate({
      where: { userId: ids.capUserId },
      _sum: { amount: true },
    });
    expect(sum._sum.amount).toBe(after.xp);
  });

  it("keeps yesterday's quests out of today's board and unfinishable", async () => {
    const yesterday = addDays(localDayStart(new Date()), -1);
    await prisma.quest.createMany({
      data: ["focus", "practice", "variety"].map((code, index) => ({
        userId: ids.yesterdayUserId,
        day: yesterday,
        code,
        kind: index === 0 ? ("LESSON_CORRECT" as const) : ("ANY_CORRECT" as const),
        title: `Yesterday ${code}`,
        description: "Expired quest.",
        target: 1,
        rewardXp: 50 - index * 10,
        expiresAt: localDayStart(new Date()),
      })),
    });

    // Today's board is planned fresh: the day key, not the user, scopes it.
    const board = await getQuestBoard(ids.yesterdayUserId);
    expect(board.quests).toHaveLength(3);
    expect(board.quests.every((quest) => quest.title.startsWith("Yesterday"))).toBe(
      false,
    );

    await submitAttempt({
      userId: ids.yesterdayUserId,
      lessonId: ids.lessonId,
      payload: { idempotencyKey: `quest-yesterday-${suffix}`, answers: bothCorrect() },
    });

    const stale = await prisma.quest.findMany({
      where: { userId: ids.yesterdayUserId, day: yesterday },
      select: { status: true, progress: true, paidXp: true },
    });
    expect(stale.every((quest) => quest.status === "PENDING")).toBe(true);
    expect(stale.every((quest) => quest.progress === 0)).toBe(true);
    expect(stale.every((quest) => quest.paidXp === 0)).toBe(true);
  });

  it("refuses to advance a quest whose deadline has passed", async () => {
    const today = localDayStart(new Date());
    await prisma.quest.createMany({
      data: ["focus", "practice", "variety"].map((code, index) => ({
        userId: ids.staleUserId,
        day: today,
        code,
        kind: "ANY_CORRECT" as const,
        title: `Stale ${code}`,
        description: "Deadline already passed.",
        target: 1,
        rewardXp: 50 - index * 10,
        expiresAt: new Date(Date.now() - 60_000),
      })),
    });

    const result = await submitAttempt({
      userId: ids.staleUserId,
      lessonId: ids.lessonId,
      payload: { idempotencyKey: `quest-stale-${suffix}`, answers: bothCorrect() },
    });

    // The attempt itself is recorded; only the expired quest refuses progress.
    expect(result.duplicate).toBe(false);
    expect(result.quests).toEqual([]);

    const rows = await prisma.quest.findMany({
      where: { userId: ids.staleUserId },
      select: { status: true, progress: true },
    });
    expect(rows).toHaveLength(3);
    expect(rows.every((row) => row.status === "PENDING")).toBe(true);
    expect(rows.every((row) => row.progress === 0)).toBe(true);
  });
});
