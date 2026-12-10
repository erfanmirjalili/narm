import "dotenv/config";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import type { ShortAnswerFeedbackContext } from "@/domain/ai/feedback-contract";
import type { ShortAnswerFeedbackProvider } from "@/server/ai/feedback-provider";
import {
  generateShortAnswerFeedback,
  shortAnswerFeedbackCacheKey,
} from "./feedback";

/**
 * Integration tests for S3-G feedback. The database is real (AiResponseCache)
 * but every provider is a local fake, so no test ever leaves the process.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const context: ShortAnswerFeedbackContext = {
  questionPrompt: `TTL question ${suffix}`,
  correctAnswers: ["TTL", "Time To Live"],
  givenAnswer: "TTL",
  isCorrect: true,
  storedExplanation: "TTL determines cache entry lifetime.",
  learnerLevel: 2,
};

function providerWith(
  name: string,
  respond: ShortAnswerFeedbackProvider["respond"],
): ShortAnswerFeedbackProvider {
  return { name, model: `feedback-test-${suffix}`, respond };
}

describe.skipIf(!hasDatabase)("short-answer feedback service (integration)", () => {
  afterAll(async () => {
    if (!hasDatabase) return;
    await prisma.aiResponseCache.deleteMany({
      where: { model: `feedback-test-${suffix}` },
    });
    await prisma.$disconnect();
  });

  it("returns valid provider output and reuses the cache on a second call", async () => {
    let calls = 0;
    const provider = providerWith("cached", async () => {
      calls += 1;
      return { comment: "پاسخ درست است.", nextStep: "یک مثال بزن." };
    });

    const first = await generateShortAnswerFeedback(context, { provider });
    const second = await generateShortAnswerFeedback(context, { provider });

    expect(first).toEqual({
      comment: "پاسخ درست است.",
      nextStep: "یک مثال بزن.",
      source: "ai",
    });
    expect(second).toEqual(first);
    expect(calls).toBe(1);

    const row = await prisma.aiResponseCache.findUnique({
      where: {
        cacheKey: shortAnswerFeedbackCacheKey(context, provider),
      },
    });
    expect(row?.feature).toBe("short_answer_feedback");
  });

  it("falls back on invalid output and never caches it", async () => {
    let calls = 0;
    const provider = providerWith("invalid", async () => {
      calls += 1;
      return { comment: "", nextStep: "next", score: 100 };
    });

    const result = await generateShortAnswerFeedback(context, { provider });

    expect(result.source).toBe("fallback");
    expect(result.comment).toContain("TTL determines cache entry lifetime.");
    expect(calls).toBe(1); // invalid JSON is not retried; it goes straight to fallback
    expect(
      await prisma.aiResponseCache.count({
        where: { cacheKey: shortAnswerFeedbackCacheKey(context, provider) },
      }),
    ).toBe(0);
  });

  it("falls back when the provider throws and never caches the failure", async () => {
    const provider = providerWith("throws", async () => {
      throw new Error("provider down");
    });

    const result = await generateShortAnswerFeedback(
      { ...context, isCorrect: false, givenAnswer: "LRU" },
      { provider },
    );

    expect(result.source).toBe("fallback");
    expect(result.comment).toContain("TTL");
    expect(
      await prisma.aiResponseCache.count({
        where: { cacheKey: shortAnswerFeedbackCacheKey(context, provider) },
      }),
    ).toBe(0);
  });

  it("times out, falls back and keeps the attempt path non-throwing", async () => {
    const provider = providerWith(
      "timeout",
      () => new Promise(() => undefined),
    );

    const result = await generateShortAnswerFeedback(context, {
      provider,
      timeoutMs: 10,
    });

    expect(result.source).toBe("fallback");
    expect(result.nextStep.length).toBeGreaterThan(0);
  });

  it("ignores and replaces a corrupt cached row", async () => {
    const provider = providerWith("corrupt", async () => ({
      comment: "fresh output",
      nextStep: "fresh next step",
    }));
    const cacheKey = shortAnswerFeedbackCacheKey(context, provider);

    await prisma.aiResponseCache.create({
      data: {
        cacheKey,
        feature: "short_answer_feedback",
        provider: provider.name,
        model: provider.model,
        input: { question: context.questionPrompt },
        output: { unexpected: true },
      },
    });

    const result = await generateShortAnswerFeedback(context, { provider });
    expect(result).toMatchObject({
      comment: "fresh output",
      source: "ai",
    });

    const row = await prisma.aiResponseCache.findUniqueOrThrow({
      where: { cacheKey },
    });
    expect(row.output).toEqual({
      comment: "fresh output",
      nextStep: "fresh next step",
    });
  });

  it("falls back without calling the provider when feedback is disabled", async () => {
    let calls = 0;
    const provider = providerWith("disabled", async () => {
      calls += 1;
      return { comment: "should not be used", nextStep: "should not be used" };
    });

    const result = await generateShortAnswerFeedback(context, {
      provider,
      settings: {
        requestsPerMinute: 20,
        dailyTokenBudget: 100_000,
        enabled: { tutor: true, short_answer_feedback: false },
      },
    });

    expect(result.source).toBe("fallback");
    expect(result.comment).not.toBe("should not be used");
    expect(calls).toBe(0);
  });

  it("falls back instead of calling a metered provider for a suspended user", async () => {
    const user = await prisma.user.create({
      data: {
        email: `feedback-suspended-${suffix}@narm.test`,
        aiBlockedAt: new Date(),
        aiBlockReason: "test suspension",
      },
      select: { id: true },
    });

    let calls = 0;
    const provider = {
      ...providerWith("metered-suspended", async () => {
        calls += 1;
        return { comment: "should not be used", nextStep: "should not be used" };
      }),
      metered: true,
    };

    try {
      const result = await generateShortAnswerFeedback(context, {
        provider,
        userId: user.id,
      });

      expect(result.source).toBe("fallback");
      expect(result.comment).not.toBe("should not be used");
      expect(calls).toBe(0);
    } finally {
      await prisma.user.delete({ where: { id: user.id } });
    }
  });

  it("uses the deterministic tone for correct and incorrect answers", async () => {
    const wrongContext: ShortAnswerFeedbackContext = {
      ...context,
      isCorrect: false,
      givenAnswer: "LRU",
      questionPrompt: `wrong question ${suffix}`,
    };
    const provider = providerWith("tone", async (input) => ({
      comment: input.isCorrect ? "correct tone" : "incorrect tone",
      nextStep: "next",
    }));

    const correct = await generateShortAnswerFeedback(context, { provider });
    const wrong = await generateShortAnswerFeedback(wrongContext, { provider });

    expect(correct.comment).toBe("correct tone");
    expect(wrong.comment).toBe("incorrect tone");
  });
});
