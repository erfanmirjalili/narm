/**
 * AI quota and cost rules (S4-A) — pure, no database or environment mutation.
 *
 * The server layer (`src/server/ai/usage.ts`) combines these helpers with the
 * database and the in-memory rate limiter; keeping the arithmetic here makes
 * the budget boundaries easy to test.
 */

export const AI_FEATURES = ["tutor", "short_answer_feedback"] as const;
export type AiFeature = (typeof AI_FEATURES)[number];

export type TokenUsage = {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
};

export type AiQuotaLimits = {
  /** Accepted metered requests per user per minute. */
  requestsPerMinute: number;
  /** Daily token budget per user; `0` disables the budget. */
  dailyTokenBudget: number;
};

export type AiPrices = {
  inputPerMillion: number;
  outputPerMillion: number;
};

export const DEFAULT_AI_QUOTA: AiQuotaLimits = {
  requestsPerMinute: 20,
  dailyTokenBudget: 100_000,
};

export const DEFAULT_AI_PRICES: AiPrices = {
  inputPerMillion: 0,
  outputPerMillion: 0,
};

const MAX_REQUESTS_PER_MINUTE = 600;
const MAX_DAILY_TOKEN_BUDGET = 10_000_000;
const MAX_PRICE_PER_MILLION = 1_000;

function readInteger(value: string | undefined): number | null {
  if (value === undefined || value.trim() === "") return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function readPrice(value: string | undefined): number | null {
  if (value === undefined || value.trim() === "") return null;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

/** Reads limits from server env, clamping unsafe values to a sane range. */
export function readAiQuotaLimits(
  env: Record<string, string | undefined> = {},
): AiQuotaLimits {
  const requests = readInteger(env.AI_RATE_LIMIT_PER_MINUTE);
  const budget = readInteger(env.AI_DAILY_TOKEN_BUDGET);

  return {
    requestsPerMinute: Math.min(
      Math.max(requests ?? DEFAULT_AI_QUOTA.requestsPerMinute, 1),
      MAX_REQUESTS_PER_MINUTE,
    ),
    dailyTokenBudget: Math.min(
      Math.max(budget ?? DEFAULT_AI_QUOTA.dailyTokenBudget, 0),
      MAX_DAILY_TOKEN_BUDGET,
    ),
  };
}

/** Reads optional USD prices; the default zero matches free-tier models. */
export function readAiPrices(
  env: Record<string, string | undefined> = {},
): AiPrices {
  const input = readPrice(env.LLM_PRICE_INPUT_PER_1M);
  const output = readPrice(env.LLM_PRICE_OUTPUT_PER_1M);

  return {
    inputPerMillion: Math.min(input ?? DEFAULT_AI_PRICES.inputPerMillion, MAX_PRICE_PER_MILLION),
    outputPerMillion: Math.min(output ?? DEFAULT_AI_PRICES.outputPerMillion, MAX_PRICE_PER_MILLION),
  };
}

/** `true` when today's metered tokens already reached the configured budget. */
export function isOverDailyBudget(
  tokensUsedToday: number,
  limits: Pick<AiQuotaLimits, "dailyTokenBudget">,
): boolean {
  if (limits.dailyTokenBudget <= 0) return false;
  return tokensUsedToday >= limits.dailyTokenBudget;
}

/** Normalises an OpenAI-compatible `usage` object without trusting its shape. */
export function normalizeTokenUsage(raw: unknown): TokenUsage {
  const source =
    typeof raw === "object" && raw !== null
      ? (raw as Record<string, unknown>)
      : {};

  const read = (key: string): number => {
    const value = source[key];
    return typeof value === "number" && Number.isFinite(value) && value > 0
      ? Math.trunc(value)
      : 0;
  };

  const promptTokens = read("prompt_tokens");
  const completionTokens = read("completion_tokens");
  const explicitTotal = read("total_tokens");

  return {
    promptTokens,
    completionTokens,
    totalTokens: explicitTotal || promptTokens + completionTokens,
  };
}

/** Estimated USD cost, rounded to six decimals to fit `Decimal(12, 6)`. */
export function estimateCostUsd(usage: TokenUsage, prices: AiPrices): number {
  const cost =
    (usage.promptTokens / 1_000_000) * prices.inputPerMillion +
    (usage.completionTokens / 1_000_000) * prices.outputPerMillion;

  if (!Number.isFinite(cost) || cost <= 0) return 0;
  return Math.round(cost * 1_000_000) / 1_000_000;
}
