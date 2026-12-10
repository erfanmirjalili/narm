import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import type { ShortAnswerFeedbackProvider } from "@/server/ai/feedback-provider";
import { submitAttempt } from "./attempts";

/**
 * S3-G end-to-end at the service boundary: a short-answer attempt is scored and
 * committed first, then feedback is attached. Provider failure must leave the
 * deterministic score and XP untouched and still persist a fallback comment.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const ids = {
  userId: "",
  courseId: "",
  lessonId: "",
  questionId: "",
};

function providerWith(
  name: string,
  respond: ShortAnswerFeedbackProvider["respond"],
): ShortAnswerFeedbackProvider {
  return { name, model: `attempt-feedback-${suffix}`, respond };
}

describe.skipIf(!hasDatabase)("short-answer feedback in attempts", () => {
  beforeAll(async () => {
    const user = await prisma.user.create({
      data: { email: `feedback-attempt-${suffix}@narm.test`, name: "Feedback Learner" },
      select: { id: true },
    });
    ids.userId = user.id;

    const course = await prisma.course.create({
      data: {
        slug: `feedback-course-${suffix}`,
        title: "Feedback test course",
        status: "PUBLISHED",
        lessons: {
          create: {
            slug: "feedback-lesson",
            title: "Feedback lesson",
            content: "# Feedback",
            order: 1,
            questions: {
              create: {
                type: "SHORT_TEXT",
                prompt: "What parameter controls cache entry lifetime?",
                explanation: "TTL controls how long a cache entry stays valid.",
                order: 1,
                acceptedAnswers: ["TTL", "Time To Live"],
              },
            },
          },
        },
      },
      select: { id: true },
    });
    ids.courseId = course.id;

    const lesson = await prisma.lesson.findFirstOrThrow({
      where: { courseId: course.id },
      select: { id: true, questions: { select: { id: true } } },
    });
    ids.lessonId = lesson.id;
    ids.questionId = lesson.questions[0].id;
  });

  afterAll(async () => {
    if (!hasDatabase) return;
    await prisma.aiResponseCache.deleteMany({
      where: { model: `attempt-feedback-${suffix}` },
    });
    await prisma.course.deleteMany({ where: { id: ids.courseId } });
    await prisma.user.deleteMany({ where: { id: ids.userId } });
    await prisma.$disconnect();
  });

  it("stores AI feedback without changing the deterministic score or XP", async () => {
    const provider = providerWith("working", async () => ({
      comment: "آفرین، TTL پاسخ درست است.",
      nextStep: "یک مثال از انقضای کش بزن.",
    }));

    const result = await submitAttempt({
      userId: ids.userId,
      lessonId: ids.lessonId,
      payload: {
        idempotencyKey: `feedback-ok-${suffix}`,
        answers: [{ questionId: ids.questionId, textAnswer: "ttl" }],
      },
      feedbackProvider: provider,
    });

    expect(result.score).toBe(1);
    expect(result.maxScore).toBe(1);
    expect(result.answers[0].isCorrect).toBe(true);
    expect(result.answers[0].feedback).toEqual({
      comment: "آفرین، TTL پاسخ درست است.",
      nextStep: "یک مثال از انقضای کش بزن.",
      source: "ai",
    });

    const row = await prisma.attemptAnswer.findFirstOrThrow({
      where: { questionId: ids.questionId, attempt: { userId: ids.userId } },
      select: { feedback: true },
    });
    expect(row.feedback).toEqual(result.answers[0].feedback);

    // The deterministic XP ladder still paid something for this attempt.
    expect(result.xp.awarded).toBeGreaterThan(0);
    expect(result.xp.total).toBeGreaterThan(0);
  });

  it("falls back when the provider fails and still commits the attempt", async () => {
    const provider = providerWith("broken", async () => {
      throw new Error("provider unavailable");
    });

    const result = await submitAttempt({
      userId: ids.userId,
      lessonId: ids.lessonId,
      payload: {
        idempotencyKey: `feedback-fail-${suffix}`,
        answers: [{ questionId: ids.questionId, textAnswer: "LRU" }],
      },
      feedbackProvider: provider,
    });

    expect(result.duplicate).toBe(false);
    expect(result.score).toBe(0);
    expect(result.maxScore).toBe(1);
    expect(result.answers[0].isCorrect).toBe(false);
    expect(result.answers[0].feedback?.source).toBe("fallback");
    expect(result.answers[0].feedback?.comment).toContain("TTL");

    const attempt = await prisma.lessonAttempt.findUniqueOrThrow({
      where: {
        userId_idempotencyKey: {
          userId: ids.userId,
          idempotencyKey: `feedback-fail-${suffix}`,
        },
      },
      select: { completedAt: true, score: true },
    });
    expect(attempt.completedAt).not.toBeNull();
    expect(attempt.score).toBe(0);
  });

  it("returns the stored feedback on an idempotent replay", async () => {
    const provider = providerWith("replay", async () => {
      throw new Error("must not be called on replay");
    });

    const replay = await submitAttempt({
      userId: ids.userId,
      lessonId: ids.lessonId,
      payload: {
        idempotencyKey: `feedback-ok-${suffix}`,
        answers: [{ questionId: ids.questionId, textAnswer: "ttl" }],
      },
      feedbackProvider: provider,
    });

    expect(replay.duplicate).toBe(true);
    expect(replay.answers[0].feedback).toEqual({
      comment: "آفرین، TTL پاسخ درست است.",
      nextStep: "یک مثال از انقضای کش بزن.",
      source: "ai",
    });
  });
});
