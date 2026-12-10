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

export type AiFeatureFlags = Record<AiFeature, boolean>;

/** Limits plus the two global kill switches managed from the admin panel. */
export type AiRuntimeSettings = AiQuotaLimits & {
  enabled: AiFeatureFlags;
};

export const DEFAULT_AI_FEATURE_FLAGS: AiFeatureFlags = {
  tutor: true,
  short_answer_feedback: true,
};

/** Fixed primary key of the singleton `AiSetting` row. */
export const AI_SETTING_ID = "global";

export const AI_QUOTA_BOUNDS = {
  requestsPerMinute: { min: 1, max: 600 },
  dailyTokenBudget: { min: 0, max: 10_000_000 },
} as const;

const MAX_PRICE_PER_MILLION = 1_000;

function clampInteger(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(Math.trunc(value), min), max);
}

/** Clamps stored limits into the same safe range as the admin form. */
export function normalizeAiQuotaLimits(input: AiQuotaLimits): AiQuotaLimits {
  return {
    requestsPerMinute: clampInteger(
      input.requestsPerMinute,
      AI_QUOTA_BOUNDS.requestsPerMinute.min,
      AI_QUOTA_BOUNDS.requestsPerMinute.max,
    ),
    dailyTokenBudget: clampInteger(
      input.dailyTokenBudget,
      AI_QUOTA_BOUNDS.dailyTokenBudget.min,
      AI_QUOTA_BOUNDS.dailyTokenBudget.max,
    ),
  };
}

/** `true` when the admin kill switch for this feature is on. */
export function isAiFeatureEnabled(
  settings: Pick<AiRuntimeSettings, "enabled">,
  feature: AiFeature,
): boolean {
  return settings.enabled[feature];
}

export type AiSettingsFormValues = {
  requestsPerMinute: string;
  dailyTokenBudget: string;
  tutorEnabled: boolean;
  feedbackEnabled: boolean;
};

export type AiSettingsParseResult =
  | { ok: true; settings: AiRuntimeSettings }
  | { ok: false; message: string };

function parseUnsignedInteger(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

/**
 * Validates the admin form without silently clamping: a typo must produce a
 * clear error instead of an unexpected budget. The database row is still
 * clamped on read in case it was edited outside the app.
 */
export function parseAiSettingsForm(
  values: AiSettingsFormValues,
): AiSettingsParseResult {
  const requests = parseUnsignedInteger(values.requestsPerMinute);
  if (
    requests === null ||
    requests < AI_QUOTA_BOUNDS.requestsPerMinute.min ||
    requests > AI_QUOTA_BOUNDS.requestsPerMinute.max
  ) {
    return {
      ok: false,
      message: "سقف درخواست در دقیقه باید عددی بین ۱ تا ۶۰۰ باشد.",
    };
  }

  const budget = parseUnsignedInteger(values.dailyTokenBudget);
  if (
    budget === null ||
    budget < AI_QUOTA_BOUNDS.dailyTokenBudget.min ||
    budget > AI_QUOTA_BOUNDS.dailyTokenBudget.max
  ) {
    return {
      ok: false,
      message: "بودجهٔ توکن روزانه باید عددی بین ۰ تا ۱۰٬۰۰۰٬۰۰۰ باشد.",
    };
  }

  return {
    ok: true,
    settings: {
      requestsPerMinute: requests,
      dailyTokenBudget: budget,
      enabled: {
        tutor: values.tutorEnabled,
        short_answer_feedback: values.feedbackEnabled,
      },
    },
  };
}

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

  return normalizeAiQuotaLimits({
    requestsPerMinute: requests ?? DEFAULT_AI_QUOTA.requestsPerMinute,
    dailyTokenBudget: budget ?? DEFAULT_AI_QUOTA.dailyTokenBudget,
  });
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
