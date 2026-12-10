import "server-only";
import type { AiUsageStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  consumeRateLimit,
  createRateLimitStore,
  type RateLimitStore,
} from "@/domain/rate-limit";
import { addDays, localDayStart } from "@/domain/local-day";
import {
  estimateCostUsd,
  isOverDailyBudget,
  readAiPrices,
  readAiQuotaLimits,
  type AiFeature,
  type AiQuotaLimits,
  type TokenUsage,
} from "@/domain/ai/quota";

/**
 * Runtime side of the AI usage ledger (S4-A).
 *
 * Only metered (real, paid) providers call this module. Mock providers have no
 * cost and are deliberately not logged, so tests and the default demo never
 * write usage rows or hit the daily budget.
 */

const quotaLimiter: RateLimitStore = createRateLimitStore();

export type AiQuotaDenialReason =
  | "suspended"
  | "rate_limited"
  | "budget_exceeded";

export type AiQuotaDecision =
  | { allowed: true }
  | {
      allowed: false;
      reason: AiQuotaDenialReason;
      retryAfterMs?: number;
    };

export type AiQuotaOptions = {
  now?: Date;
  limits?: AiQuotaLimits;
  limiter?: RateLimitStore;
};

/**
 * Checks admin suspension, per-minute request rate and the daily token budget.
 *
 * A cached answer is served before this check, so it never consumes quota.
 * Callers treat infrastructure errors as "allowed" so a quota outage cannot
 * take down the learning flow.
 */
export async function checkAiQuota(
  userId: string,
  feature: AiFeature,
  options: AiQuotaOptions = {},
): Promise<AiQuotaDecision> {
  const now = options.now ?? new Date();
  const limits = options.limits ?? readAiQuotaLimits(process.env);

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { aiBlockedAt: true },
  });

  if (!user) return { allowed: false, reason: "suspended" };
  if (user.aiBlockedAt) return { allowed: false, reason: "suspended" };

  const limited = consumeRateLimit(
    options.limiter ?? quotaLimiter,
    `${feature}:${userId}`,
    { limit: limits.requestsPerMinute, windowMs: 60_000 },
    now.getTime(),
  );

  if (!limited.allowed) {
    return {
      allowed: false,
      reason: "rate_limited",
      retryAfterMs: limited.retryAfterMs,
    };
  }

  if (limits.dailyTokenBudget > 0) {
    const dayStart = localDayStart(now);
    const sum = await prisma.aiUsageLog.aggregate({
      where: {
        userId,
        createdAt: { gte: dayStart, lt: addDays(dayStart, 1) },
      },
      _sum: { totalTokens: true },
    });

    if (isOverDailyBudget(sum._sum.totalTokens ?? 0, limits)) {
      return { allowed: false, reason: "budget_exceeded" };
    }
  }

  return { allowed: true };
}

export type RecordAiUsageInput = {
  userId: string;
  feature: AiFeature;
  provider: string;
  model: string;
  status: AiUsageStatus;
  usage?: TokenUsage | null;
  latencyMs: number;
  attempts: number;
};

/**
 * Writes one ledger row. Failures are swallowed: usage accounting must never
 * turn a successful learner answer into an error.
 */
export async function recordAiUsage(input: RecordAiUsageInput): Promise<void> {
  const usage = input.usage ?? {
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
  };

  try {
    await prisma.aiUsageLog.create({
      data: {
        userId: input.userId,
        feature: input.feature,
        provider: input.provider,
        model: input.model,
        status: input.status,
        promptTokens: usage.promptTokens,
        completionTokens: usage.completionTokens,
        totalTokens: usage.totalTokens,
        latencyMs: Math.max(0, Math.trunc(input.latencyMs)),
        attempts: Math.max(1, Math.trunc(input.attempts)),
        costUsd: estimateCostUsd(usage, readAiPrices(process.env)),
      },
    });
  } catch (error) {
    console.warn(
      "[ai-usage] failed to record usage",
      error instanceof Error ? error.message : "unknown error",
    );
  }
}
