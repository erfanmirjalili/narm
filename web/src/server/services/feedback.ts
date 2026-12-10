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
import { invokeProvider } from "@/server/ai/invoke";
import {
  checkAiQuota,
  getAiRuntimeSettings,
  recordAiUsage,
} from "@/server/ai/usage";
import type { AiRuntimeSettings } from "@/domain/ai/quota";

export type GenerateFeedbackOptions = {
  provider?: ShortAnswerFeedbackProvider;
  /** Needed only for metered providers, so quota can be checked per learner. */
  userId?: string;
  /** Pre-fetched/overridden runtime settings; tests use this to stay hermetic. */
  settings?: AiRuntimeSettings;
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
  const invocation = await invokeProvider({
    call: (signal) => provider.respond(context, signal),
    meteredCall: provider.respondWithUsage
      ? (signal) => provider.respondWithUsage!(context, signal)
      : undefined,
    timeoutMs,
    maxAttempts,
  });

  if (!invocation.ok) {
    throw invocation.error instanceof Error
      ? invocation.error
      : new Error("feedback provider failed");
  }

  return invocation.output;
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

  // Admin kill switch: applies to mocks too and suppresses cached AI text.
  // A settings/DB outage fails open; feedback still degrades to fallback.
  let settings: AiRuntimeSettings | null = null;
  try {
    settings = options.settings ?? (await getAiRuntimeSettings());
  } catch {
    settings = null;
  }

  if (settings && !settings.enabled.short_answer_feedback) {
    return { ...buildShortAnswerFallback(context), source: "fallback" };
  }

  const cached = await readCache(cacheKey);
  if (cached) return { ...cached, source: "ai" };

  const metered = provider.metered === true && Boolean(options.userId);

  if (metered && options.userId) {
    try {
      const quota = await checkAiQuota(options.userId, "short_answer_feedback", {
        settings: settings ?? undefined,
      });
      if (!quota.allowed) {
        return { ...buildShortAnswerFallback(context), source: "fallback" };
      }
    } catch {
      // Fail open: quota accounting must never block the attempt result.
    }
  }

  const invocation = await invokeProvider({
    call: (signal) => provider.respond(context, signal),
    meteredCall: provider.respondWithUsage
      ? (signal) => provider.respondWithUsage!(context, signal)
      : undefined,
    timeoutMs: options.timeoutMs ?? getLlmTimeoutMs(6000),
    maxAttempts: options.maxAttempts ?? getLlmMaxAttempts(),
  });

  const output = invocation.ok ? validateFeedbackOutput(invocation.output) : null;

  if (metered && options.userId) {
    await recordAiUsage({
      userId: options.userId,
      feature: "short_answer_feedback",
      provider: provider.name,
      model: provider.model,
      status: invocation.ok ? (output ? "OK" : "INVALID") : "ERROR",
      usage: invocation.usage,
      latencyMs: invocation.latencyMs,
      attempts: invocation.attempts,
    });
  }

  if (!output) {
    return { ...buildShortAnswerFallback(context), source: "fallback" };
  }

  await writeCache({ cacheKey, provider, context, output });
  return { ...output, source: "ai" };
}
