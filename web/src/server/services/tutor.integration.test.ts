import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import type { TutorContext, TutorOutput } from "@/domain/ai/tutor-contract";
import { askTutor, TutorError } from "./tutor";

/**
 * Integration tests for the learner-facing tutor service.
 *
 * They use the real PostgreSQL cache table and real question rows, but every
 * provider is an in-test fake; no test ever leaves the process. Each run uses
 * a unique suffix so cached rows from previous runs cannot change the result.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const providerModel = `test-model-${suffix}`;

const ids = {
  userId: "",
  courseId: "",
  unpublishedCourseId: "",
  questionId: "",
  wrongOptionId: "",
  unpublishedQuestionId: "",
};

const STORED_EXPLANATION = `stored-explanation-${suffix}`;
const CORRECT_TEXT = `Cache Aside Candidate ${suffix}`;
const WRONG_TEXT = `Write Through Candidate ${suffix}`;

function simpleOutput(): TutorOutput {
  return {
    explanation: `provider explanation ${suffix}`,
    example: `provider example ${suffix}`,
    nextStep: "next step",
    mode: "simple",
    safe: true,
  };
}

function guideOutput(explanation: string): TutorOutput {
  return {
    explanation,
    example: "compare each option with the lesson definition",
    nextStep: "re-read the options",
    mode: "guide",
    safe: true,
  };
}

describe.skipIf(!hasDatabase)("tutor service (integration)", () => {
  beforeAll(async () => {
    const user = await prisma.user.create({
      data: { email: `tutor-${suffix}@narm.test`, name: "Tutor Learner", level: 3 },
      select: { id: true },
    });
    ids.userId = user.id;

    const course = await prisma.course.create({
      data: {
        slug: `tutor-course-${suffix}`,
        title: "Tutor test course",
        status: "PUBLISHED",
      },
      select: { id: true },
    });
    ids.courseId = course.id;

    const question = await prisma.question.create({
      data: {
        lesson: {
          create: {
            courseId: course.id,
            slug: "tutor-lesson",
            title: "Tutor lesson",
            content: "# Tutor",
            order: 1,
          },
        },
        type: "SINGLE_CHOICE",
        prompt: "Which strategy writes to the cache on the first request?",
        explanation: STORED_EXPLANATION,
        order: 1,
        options: {
          create: [
            { text: CORRECT_TEXT, isCorrect: true, order: 1 },
            { text: WRONG_TEXT, isCorrect: false, order: 2 },
          ],
        },
      },
      select: {
        id: true,
        options: { orderBy: { order: "asc" }, select: { id: true, isCorrect: true } },
      },
    });
    ids.questionId = question.id;
    ids.wrongOptionId = question.options.find((option) => !option.isCorrect)!.id;

    const unpublished = await prisma.course.create({
      data: {
        slug: `tutor-hidden-${suffix}`,
        title: "Hidden course",
        status: "DRAFT",
      },
      select: { id: true },
    });
    ids.unpublishedCourseId = unpublished.id;

    const hiddenQuestion = await prisma.question.create({
      data: {
        lesson: {
          create: {
            courseId: unpublished.id,
            slug: "hidden-lesson",
            title: "Hidden lesson",
            content: "# Hidden",
            order: 1,
          },
        },
        type: "TRUE_FALSE",
        prompt: "Hidden?",
        order: 1,
        options: {
          create: [
            { text: "True", isCorrect: true, order: 1 },
            { text: "False", isCorrect: false, order: 2 },
          ],
        },
      },
      select: { id: true },
    });
    ids.unpublishedQuestionId = hiddenQuestion.id;
  });

  afterAll(async () => {
    if (!hasDatabase) return;

    await prisma.aiResponseCache.deleteMany({ where: { model: providerModel } });
    await prisma.user.deleteMany({ where: { email: `tutor-${suffix}@narm.test` } });
    await prisma.course.deleteMany({
      where: { id: { in: [ids.courseId, ids.unpublishedCourseId] } },
    });
    await prisma.$disconnect();
  });

  it("returns a validated provider answer and caches it", async () => {
    let calls = 0;
    const provider = {
      name: `cache-${suffix}`,
      model: providerModel,
      async respond() {
        calls += 1;
        return simpleOutput();
      },
    };

    const request = {
      questionId: ids.questionId,
      mode: "simple" as const,
      givenOptionId: ids.wrongOptionId,
    };

    const first = await askTutor(request, { userId: ids.userId, provider });
    expect(first.cached).toBe(false);
    expect(first.fallback).toBe(false);
    expect(first.output.explanation).toContain(suffix);
    expect(calls).toBe(1);

    const second = await askTutor(request, { userId: ids.userId, provider });
    expect(second.cached).toBe(true);
    expect(second.fallback).toBe(false);
    expect(calls).toBe(1);
  });

  it("falls back on invalid provider output and does not cache it", async () => {
    let calls = 0;
    const provider = {
      name: `invalid-${suffix}`,
      model: providerModel,
      async respond() {
        calls += 1;
        return { explanation: "missing fields" };
      },
    };

    const request = { questionId: ids.questionId, mode: "simple" as const };

    const first = await askTutor(request, { userId: ids.userId, provider });
    expect(first.fallback).toBe(true);
    expect(first.cached).toBe(false);
    expect(first.output.explanation).toContain(STORED_EXPLANATION);

    const second = await askTutor(request, { userId: ids.userId, provider });
    expect(second.fallback).toBe(true);
    expect(calls).toBe(2);
  });

  it("falls back after one retry when the provider times out", async () => {
    let calls = 0;
    const provider = {
      name: `timeout-${suffix}`,
      model: providerModel,
      async respond() {
        calls += 1;
        return new Promise(() => undefined);
      },
    };

    const result = await askTutor(
      { questionId: ids.questionId, mode: "deep" },
      { userId: ids.userId, provider, timeoutMs: 20, maxAttempts: 2 },
    );

    expect(result.fallback).toBe(true);
    expect(calls).toBe(2);
    expect(result.output.mode).toBe("deep");
    expect(result.output.explanation).toContain(STORED_EXPLANATION);
  });

  it("rejects a guide answer that names the correct option", async () => {
    let captured: TutorContext | null = null;
    const provider = {
      name: `leak-${suffix}`,
      model: providerModel,
      async respond(context: TutorContext) {
        captured = context;
        return guideOutput(
          `پاسخ درست همان ${CORRECT_TEXT} است.`,
        );
      },
    };

    const result = await askTutor(
      { questionId: ids.questionId, mode: "guide", givenOptionId: ids.wrongOptionId },
      { userId: ids.userId, provider },
    );

    expect(result.fallback).toBe(true);
    expect(result.output.explanation).not.toContain(CORRECT_TEXT);
    expect(result.output.explanation).not.toContain("پاسخ درست");

    // Structural guarantee: guide mode never even receives the answer.
    expect(captured).not.toBeNull();
    expect(captured!.correctAnswerTexts).toEqual([]);
    expect(captured!.storedExplanation).toBeNull();
  });

  it("caches a safe guide answer and serves it on repeat", async () => {
    let calls = 0;
    const provider = {
      name: `guide-${suffix}`,
      model: providerModel,
      async respond() {
        calls += 1;
        return guideOutput("اول کلمه‌های کلیدی سؤال را جدا کن و گزینه‌ها را مقایسه کن.");
      },
    };

    const request = { questionId: ids.questionId, mode: "guide" as const };

    const first = await askTutor(request, { userId: ids.userId, provider });
    expect(first.fallback).toBe(false);
    expect(first.cached).toBe(false);

    const second = await askTutor(request, { userId: ids.userId, provider });
    expect(second.cached).toBe(true);
    expect(calls).toBe(1);
  });

  it("rejects an option id that belongs to another question", async () => {
    await expect(
      askTutor(
        {
          questionId: ids.questionId,
          mode: "simple",
          givenOptionId: "not-an-option",
        },
        { userId: ids.userId },
      ),
    ).rejects.toMatchObject({ name: "TutorError", code: "invalid" });
  });

  it("hides questions from unpublished courses", async () => {
    await expect(
      askTutor(
        { questionId: ids.unpublishedQuestionId, mode: "simple" },
        { userId: ids.userId },
      ),
    ).rejects.toMatchObject({ name: "TutorError", code: "not_found" });
  });

  it("falls back when the provider configuration is invalid", async () => {
    const previousProvider = process.env.TUTOR_PROVIDER;
    const previousKey = process.env.LLM_API_KEY;
    process.env.TUTOR_PROVIDER = "openai";
    delete process.env.LLM_API_KEY;

    try {
      const result = await askTutor(
        { questionId: ids.questionId, mode: "simple" },
        { userId: ids.userId },
      );

      expect(result.fallback).toBe(true);
      expect(result.cached).toBe(false);
      expect(result.output.explanation).toContain(STORED_EXPLANATION);
    } finally {
      if (previousProvider === undefined) delete process.env.TUTOR_PROVIDER;
      else process.env.TUTOR_PROVIDER = previousProvider;

      if (previousKey === undefined) delete process.env.LLM_API_KEY;
      else process.env.LLM_API_KEY = previousKey;
    }
  });

  it("records token usage for a metered provider", async () => {
    const provider = {
      name: `metered-${suffix}`,
      model: providerModel,
      metered: true,
      async respond() {
        throw new Error("respond must not be used when respondWithUsage exists");
      },
      async respondWithUsage() {
        return {
          output: simpleOutput(),
          usage: { promptTokens: 120, completionTokens: 40, totalTokens: 160 },
        };
      },
    };

    const result = await askTutor(
      { questionId: ids.questionId, mode: "simple" },
      { userId: ids.userId, provider },
    );

    expect(result.fallback).toBe(false);
    expect(result.cached).toBe(false);

    const row = await prisma.aiUsageLog.findFirst({
      where: { userId: ids.userId, provider: `metered-${suffix}` },
    });
    expect(row).not.toBeNull();
    expect(row?.status).toBe("OK");
    expect(row?.totalTokens).toBe(160);
    expect(row?.attempts).toBe(1);
  });

  it("returns the deterministic fallback when the daily budget is spent", async () => {
    const previous = process.env.AI_DAILY_TOKEN_BUDGET;
    process.env.AI_DAILY_TOKEN_BUDGET = "1";

    let calls = 0;
    const provider = {
      name: `budget-${suffix}`,
      model: providerModel,
      metered: true,
      async respond() {
        calls += 1;
        return simpleOutput();
      },
    };

    try {
      const result = await askTutor(
        { questionId: ids.questionId, mode: "deep" },
        { userId: ids.userId, provider },
      );

      expect(result.fallback).toBe(true);
      expect(result.quota).toBe("budget_exceeded");
      expect(result.output.explanation).toContain(STORED_EXPLANATION);
      expect(calls).toBe(0);
    } finally {
      if (previous === undefined) delete process.env.AI_DAILY_TOKEN_BUDGET;
      else process.env.AI_DAILY_TOKEN_BUDGET = previous;
    }
  });

  it("refuses metered AI for a suspended account", async () => {
    await prisma.user.update({
      where: { id: ids.userId },
      data: { aiBlockedAt: new Date(), aiBlockReason: "test suspension" },
    });

    try {
      await expect(
        askTutor(
          { questionId: ids.questionId, mode: "simple" },
          {
            userId: ids.userId,
            provider: {
              name: `suspended-${suffix}`,
              model: providerModel,
              metered: true,
              async respond() {
                return simpleOutput();
              },
            },
          },
        ),
      ).rejects.toMatchObject({ name: "TutorError", code: "throttled" });
    } finally {
      await prisma.user.update({
        where: { id: ids.userId },
        data: { aiBlockedAt: null, aiBlockReason: null },
      });
    }
  });

  it("returns the deterministic fallback when an admin disables Tutor", async () => {
    let calls = 0;
    const provider = {
      name: `disabled-${suffix}`,
      model: providerModel,
      async respond() {
        calls += 1;
        return simpleOutput();
      },
    };

    const result = await askTutor(
      { questionId: ids.questionId, mode: "deep" },
      {
        userId: ids.userId,
        provider,
        settings: {
          requestsPerMinute: 20,
          dailyTokenBudget: 100_000,
          enabled: { tutor: false, short_answer_feedback: true },
        },
      },
    );

    expect(result.fallback).toBe(true);
    expect(result.disabled).toBe(true);
    expect(result.cached).toBe(false);
    expect(result.output.explanation).toContain(STORED_EXPLANATION);
    expect(calls).toBe(0);
  });

  it("rejects a malformed request before touching the database", async () => {
    const error = await askTutor(
      { questionId: ids.questionId, mode: "cheat" },
      { userId: ids.userId },
    ).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(TutorError);
    expect((error as TutorError).code).toBe("invalid");
  });
});
