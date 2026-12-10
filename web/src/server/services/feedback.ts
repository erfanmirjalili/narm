import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { normalizeAnswer } from "@/domain/scoring";
import {
  SHORT_ANSWER_FEEDBACK_FEATURE,
  buildShortAnswerFallback,
  shortAnswerFeedbackSchema,
  storedShortAnswerFeedbackSchema,
  type ShortAnswerFeedback,
  type ShortAnswerFeedbackContext,
  type StoredShortAnswerFeedback,
} from "@/domain/ai/feedback-contract";
import {
  getShortAnswerFeedbackProvider,
  type ShortAnswerFeedbackProvider,
} from "@/server/ai/feedback-provider";
import {
  getLlmMaxAttempts,
  getLlmTimeoutMs,
} from "@/server/ai/runtime-config";

export type GenerateFeedbackOptions = {
  provider?: ShortAnswerFeedbackProvider;
  /** Provider timeout for a single attempt; tests use a tiny value. */
  timeoutMs?: number;
  /** Total attempts including the first; defaults to `LLM_MAX_ATTEMPTS` or one retry. */
  maxAttempts?: number;
};

/** Stable SHA-256 over everything that changes the expected feedback. */
export function shortAnswerFeedbackCacheKey(
  context: ShortAnswerFeedbackContext,
  provider: Pick<ShortAnswerFeedbackProvider, "name" | "model">,
): string {
  const canonical = JSON.stringify({
    feature: SHORT_ANSWER_FEEDBACK_FEATURE,
    provider: provider.name,
    model: provider.model,
    question: context.questionPrompt,
    accepted: context.correctAnswers.map(normalizeAnswer),
    answer: normalizeAnswer(context.givenAnswer),
    isCorrect: context.isCorrect,
    explanation: context.storedExplanation,
    level: context.learnerLevel,
  });

  return createHash("sha256").update(canonical).digest("hex");
}

/** Runs the provider with a short timeout and a configurable number of attempts. */
export async function callFeedbackProviderWithRetry(
  provider: ShortAnswerFeedbackProvider,
  context: ShortAnswerFeedbackContext,
  timeoutMs: number,
  maxAttempts = 2,
): Promise<unknown> {
  let lastError: unknown;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      return await Promise.race([
        provider.respond(context, controller.signal),
        new Promise((_, reject) => {
          controller.signal.addEventListener("abort", () =>
            reject(new Error("feedback provider timed out")),
          );
        }),
      ]);
    } catch (error) {
      lastError = error;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("feedback provider failed");
}

/** Returns the parsed output or `null`; invalid output is never cached. */
export function validateFeedbackOutput(raw: unknown): ShortAnswerFeedback | null {
  const parsed = shortAnswerFeedbackSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Reads a stored attempt payload defensively so corrupt JSON never crashes. */
export function parseStoredFeedback(
  value: unknown,
): StoredShortAnswerFeedback | null {
  const parsed = storedShortAnswerFeedbackSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

async function readCache(cacheKey: string): Promise<ShortAnswerFeedback | null> {
  try {
    const row = await prisma.aiResponseCache.findUnique({ where: { cacheKey } });
    if (!row) return null;

    const output = validateFeedbackOutput(row.output);
    if (output) return output;

    await prisma.aiResponseCache
      .deleteMany({ where: { cacheKey } })
      .catch(() => undefined);
    return null;
  } catch {
    // A cache outage must not block qualitative feedback.
    return null;
  }
}

async function writeCache(input: {
  cacheKey: string;
  provider: Pick<ShortAnswerFeedbackProvider, "name" | "model">;
  context: ShortAnswerFeedbackContext;
  output: ShortAnswerFeedback;
}) {
  try {
    await prisma.aiResponseCache.create({
      data: {
        cacheKey: input.cacheKey,
        feature: SHORT_ANSWER_FEEDBACK_FEATURE,
        provider: input.provider.name,
        model: input.provider.model,
        input: {
          question: input.context.questionPrompt,
          answer: normalizeAnswer(input.context.givenAnswer),
          isCorrect: input.context.isCorrect,
          learnerLevel: input.context.learnerLevel,
        },
        output: input.output,
      },
    });
  } catch {
    // A concurrent request won the unique key; the content is equivalent.
  }
}

/**
 * Produces qualitative feedback for one short-answer response.
 *
 * Order: cache → provider (timeout + one retry) → validate → cache. Any
 * failure, timeout or invalid output returns the deterministic fallback and is
 * never cached. This function itself never throws for provider/cache problems,
 * so the surrounding attempt transaction is unaffected.
 */
export async function generateShortAnswerFeedback(
  context: ShortAnswerFeedbackContext,
  options: GenerateFeedbackOptions = {},
): Promise<StoredShortAnswerFeedback> {
  let provider: ShortAnswerFeedbackProvider;
  try {
    provider = options.provider ?? getShortAnswerFeedbackProvider();
  } catch {
    return {
      ...buildShortAnswerFallback(context),
      source: "fallback",
    };
  }

  const cacheKey = shortAnswerFeedbackCacheKey(context, provider);
  const cached = await readCache(cacheKey);
  if (cached) return { ...cached, source: "ai" };

  let output: ShortAnswerFeedback | null = null;
  try {
    const raw = await callFeedbackProviderWithRetry(
      provider,
      context,
      options.timeoutMs ?? getLlmTimeoutMs(6000),
      options.maxAttempts ?? getLlmMaxAttempts(),
    );
    output = validateFeedbackOutput(raw);
  } catch {
    output = null;
  }

  if (!output) {
    return { ...buildShortAnswerFallback(context), source: "fallback" };
  }

  await writeCache({ cacheKey, provider, context, output });
  return { ...output, source: "ai" };
}
