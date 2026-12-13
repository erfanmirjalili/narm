import "server-only";
import type { AiUsageStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  consumeRateLimit,
  createRateLimitStore,
  type RateLimitStore,
} from "@/domain/rate-limit";
import { addDays, localDayStart, zonedDayStart } from "@/domain/local-day";
import {
  AI_SETTING_ID,
  estimateCostUsd,
  isAiFeatureEnabled,
  isOverDailyBudget,
  normalizeAiQuotaLimits,
  readAiPrices,
  readAiQuotaLimits,
  type AiFeature,
  type AiQuotaLimits,
  type AiRuntimeSettings,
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
  | "disabled"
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
  /** Pre-fetched runtime settings; avoids a second query in services. */
  settings?: AiRuntimeSettings;
  limiter?: RateLimitStore;
};

/**
 * Effective global limits and feature flags.
 *
 * A missing `AiSetting` row means "keep using env/default values and leave both
 * features enabled", so no backfill or seed row is required. Stored numbers are
 * clamped on read in case they were edited outside the admin panel.
 */
export async function getAiRuntimeSettings(): Promise<AiRuntimeSettings> {
  const envLimits = readAiQuotaLimits(process.env);
  const row = await prisma.aiSetting.findUnique({
    where: { id: AI_SETTING_ID },
    select: {
      requestsPerMinute: true,
      dailyTokenBudget: true,
      tutorEnabled: true,
      feedbackEnabled: true,
    },
  });

  const limits = normalizeAiQuotaLimits({
    requestsPerMinute: row?.requestsPerMinute ?? envLimits.requestsPerMinute,
    dailyTokenBudget: row?.dailyTokenBudget ?? envLimits.dailyTokenBudget,
  });

  return {
    ...limits,
    enabled: {
      tutor: row?.tutorEnabled ?? true,
      short_answer_feedback: row?.feedbackEnabled ?? true,
    },
  };
}

/**
 * Checks the admin kill switch, suspension, per-minute rate and daily budget.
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
  const settings = options.settings ?? (await getAiRuntimeSettings());
  const limits = options.limits ?? settings;

  if (!isAiFeatureEnabled(settings, feature)) {
    return { allowed: false, reason: "disabled" };
  }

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
    // `localDayStart` is a UTC-midnight day marker; quota rows use real
    // instants, so convert the marker to the actual zoned day boundaries.
    const dayMarker = localDayStart(now);
    const sum = await prisma.aiUsageLog.aggregate({
      where: {
        userId,
        createdAt: {
          gte: zonedDayStart(dayMarker),
          lt: zonedDayStart(addDays(dayMarker, 1)),
        },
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
