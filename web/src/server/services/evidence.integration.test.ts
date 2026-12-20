import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { attemptPayloadSchema } from "@/domain/validation/attempt";
import { reviewPayloadSchema } from "@/domain/validation/review";
import { recordEvidence } from "./evidence";
import { submitAttempt } from "./attempts";
import { submitReview } from "./review";

const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const now = new Date("2026-12-19T10:00:00.000Z");

describe.skipIf(!hasDatabase)("learning evidence (integration)", () => {
  let userId = "";
  let courseId = "";
  let lessonId = "";
  const questions: { id: string; correctId: string; wrongId: string }[] = [];

  beforeAll(async () => {
    const user = await prisma.user.create({
      data: { email: `evidence-${suffix}@narm.test`, name: "Evidence Learner" },
      select: { id: true },
    });
    userId = user.id;

    const course = await prisma.course.create({
      data: {
        slug: `evidence-test-${suffix}`,
        title: "Evidence test course",
        status: "PUBLISHED",
      },
      select: { id: true },
    });
    courseId = course.id;

    const lesson = await prisma.lesson.create({
      data: {
        courseId: course.id,
        slug: "evidence-lesson",
        title: "Evidence lesson",
        content: "# Evidence",
        order: 1,
      },
      select: { id: true },
    });
    lessonId = lesson.id;

    for (let index = 1; index <= 3; index += 1) {
      const question = await prisma.question.create({
        data: {
          lessonId: lessonId,
          variant: 1,
          type: "SINGLE_CHOICE",
          prompt: `Evidence question ${index}?`,
          explanation: `Evidence explanation ${index}.`,
          order: index,
          options: {
            create: [
              { text: "Correct", isCorrect: true, order: 1 },
              { text: "Wrong", isCorrect: false, order: 2 },
            ],
          },
        },
        select: {
          id: true,
          options: { select: { id: true, isCorrect: true } },
        },
      });
      questions.push({
        id: question.id,
        correctId: question.options.find((option) => option.isCorrect)!.id,
        wrongId: question.options.find((option) => !option.isCorrect)!.id,
      });
    }

    // Wrong answers in the review window make all three review-eligible.
    await prisma.lessonAttempt.create({
      data: {
        userId,
        lessonId,
        score: 0,
        maxScore: questions.length,
        completedAt: now,
        createdAt: now,
        answers: {
          create: questions.map((question) => ({
            questionId: question.id,
            optionId: question.wrongId,
            isCorrect: false,
          })),
        },
      },
    });
  });

  afterAll(async () => {
    if (!hasDatabase) return;
    await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.course.deleteMany({ where: { id: courseId } });
    await prisma.$disconnect();
  });

  it("deduplicates evidence by event key", async () => {
    const key = `test:${suffix}:once`;
    const first = await prisma.$transaction((tx) =>
      recordEvidence(tx, [
        {
          userId,
          lessonId,
          questionId: questions[0]!.id,
          kind: "DIAGNOSE",
          source: "CASE_CAUSE",
          sourceId: `src-${suffix}`,
          eventKey: key,
          isCorrect: false,
          helpLevel: "NONE",
          occurredAt: now,
        },
      ]),
    );
    expect(first).toBe(1);

    const second = await prisma.$transaction((tx) =>
      recordEvidence(tx, [
        {
          userId,
          lessonId,
          questionId: questions[0]!.id,
          kind: "DIAGNOSE",
          source: "CASE_CAUSE",
          sourceId: `src-${suffix}`,
          eventKey: key,
          isCorrect: false,
          helpLevel: "NONE",
          occurredAt: now,
        },
      ]),
    );
    expect(second).toBe(0);

    const rows = await prisma.learningEvidence.findMany({
      where: { userId, eventKey: key },
    });
    expect(rows).toHaveLength(1);
  });

  it("records QUIZ_ATTEMPT evidence tied to the persisted attempt", async () => {
    const payload = attemptPayloadSchema.parse({
      idempotencyKey: `evidence-attempt-${suffix}`,
      answers: [
        { questionId: questions[0]!.id, optionId: questions[0]!.correctId },
        { questionId: questions[1]!.id, optionId: questions[1]!.wrongId },
        { questionId: questions[2]!.id, optionId: questions[2]!.correctId },
      ],
    });

    const first = await submitAttempt({ userId, lessonId, payload, now });
    expect(first.duplicate).toBe(false);

    const rows = await prisma.learningEvidence.findMany({
      where: { userId, source: "QUIZ_ATTEMPT", sourceId: first.attemptId },
      orderBy: { questionId: "asc" },
    });
    expect(rows).toHaveLength(3);
    expect(rows.map((row) => row.eventKey).sort()).toEqual(
      [
        ...payload.answers.map(
          (answer) => `quiz:${first.attemptId}:${answer.questionId}`,
        ),
      ].sort(),
    );
    const rowByQuestion = new Map(rows.map((row) => [row.questionId, row]));
    expect(rowByQuestion.get(questions[0]!.id)?.isCorrect).toBe(true);
    expect(rowByQuestion.get(questions[1]!.id)?.isCorrect).toBe(false);
    expect(rowByQuestion.get(questions[2]!.id)?.isCorrect).toBe(true);
    expect(rows.every((row) => row.lessonId === lessonId)).toBe(true);
    expect(rows.every((row) => row.kind === "APPLY")).toBe(true);
    expect(rows.every((row) => row.helpLevel === "NONE")).toBe(true);

    const replay = await submitAttempt({ userId, lessonId, payload, now });
    expect(replay.duplicate).toBe(true);
    const afterReplay = await prisma.learningEvidence.count({
      where: { userId, source: "QUIZ_ATTEMPT", sourceId: first.attemptId },
    });
    expect(afterReplay).toBe(3);

    // A genuinely new attempt with a new idempotency key records new evidence.
    const secondPayload = attemptPayloadSchema.parse({
      idempotencyKey: `evidence-attempt-2-${suffix}`,
      answers: [
        { questionId: questions[0]!.id, optionId: questions[0]!.wrongId },
        { questionId: questions[1]!.id, optionId: questions[1]!.wrongId },
        { questionId: questions[2]!.id, optionId: questions[2]!.wrongId },
      ],
    });
    const second = await submitAttempt({
      userId,
      lessonId,
      payload: secondPayload,
      now,
    });
    expect(second.attemptId).not.toBe(first.attemptId);
    const secondRows = await prisma.learningEvidence.findMany({
      where: { userId, source: "QUIZ_ATTEMPT", sourceId: second.attemptId },
    });
    expect(secondRows).toHaveLength(3);
    expect(secondRows.map((row) => row.eventKey).sort()).toEqual(
      secondPayload.answers
        .map((answer) => `quiz:${second.attemptId}:${answer.questionId}`)
        .sort(),
    );
    expect(secondRows.every((row) => row.isCorrect === false)).toBe(true);
  });

  it("records REVIEW evidence tied to the persisted review session", async () => {
    const payload = reviewPayloadSchema.parse({
      idempotencyKey: `evidence-review-${suffix}`,
      questionIds: questions.map((question) => question.id),
      answers: questions.map((question) => ({
        questionId: question.id,
        optionId: question.correctId,
      })),
    });

    const first = await submitReview({ userId, payload, now });
    expect(first.duplicate).toBe(false);

    const session = await prisma.reviewSession.findUnique({
      where: {
        userId_idempotencyKey: {
          userId,
          idempotencyKey: payload.idempotencyKey,
        },
      },
      select: { id: true },
    });
    expect(session).not.toBeNull();
    const rows = await prisma.learningEvidence.findMany({
      where: { userId, source: "REVIEW", sourceId: session!.id },
      orderBy: { questionId: "asc" },
    });
    expect(rows).toHaveLength(3);
    expect(rows.map((row) => row.eventKey).sort()).toEqual(
      questions
        .map((question) => `review:${session!.id}:${question.id}`)
        .sort(),
    );
    expect(rows.every((row) => row.kind === "APPLY" && row.isCorrect)).toBe(true);
    expect(rows.every((row) => row.lessonId === lessonId)).toBe(true);

    const replay = await submitReview({ userId, payload, now });
    expect(replay.duplicate).toBe(true);
    expect(
      await prisma.learningEvidence.count({
        where: { userId, source: "REVIEW", sourceId: session!.id },
      }),
    ).toBe(3);

    const secondPayload = reviewPayloadSchema.parse({
      idempotencyKey: `evidence-review-2-${suffix}`,
      questionIds: questions.map((question) => question.id),
      answers: questions.map((question) => ({
        questionId: question.id,
        optionId: question.wrongId,
      })),
    });
    await submitReview({ userId, payload: secondPayload, now });
    const secondSession = await prisma.reviewSession.findUnique({
      where: {
        userId_idempotencyKey: {
          userId,
          idempotencyKey: secondPayload.idempotencyKey,
        },
      },
      select: { id: true },
    });
    const secondRows = await prisma.learningEvidence.findMany({
      where: { userId, source: "REVIEW", sourceId: secondSession!.id },
    });
    expect(secondRows).toHaveLength(3);
    expect(secondRows.every((row) => !row.isCorrect)).toBe(true);
  });
});
