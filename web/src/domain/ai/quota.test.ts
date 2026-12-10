import { describe, expect, it } from "vitest";
import {
  DEFAULT_AI_FEATURE_FLAGS,
  DEFAULT_AI_PRICES,
  DEFAULT_AI_QUOTA,
  estimateCostUsd,
  isAiFeatureEnabled,
  isOverDailyBudget,
  normalizeAiQuotaLimits,
  normalizeTokenUsage,
  parseAiSettingsForm,
  readAiPrices,
  readAiQuotaLimits,
  type AiRuntimeSettings,
} from "./quota";

describe("readAiQuotaLimits", () => {
  it("uses defaults when the env is unset", () => {
    expect(readAiQuotaLimits({})).toEqual(DEFAULT_AI_QUOTA);
  });

  it("reads valid values", () => {
    expect(
      readAiQuotaLimits({
        AI_RATE_LIMIT_PER_MINUTE: "5",
        AI_DAILY_TOKEN_BUDGET: "2500",
      }),
    ).toEqual({ requestsPerMinute: 5, dailyTokenBudget: 2500 });
  });

  it("allows an unlimited budget with zero", () => {
    expect(
      readAiQuotaLimits({ AI_DAILY_TOKEN_BUDGET: "0" }).dailyTokenBudget,
    ).toBe(0);
  });

  it("clamps unsafe values into a safe range", () => {
    expect(
      readAiQuotaLimits({
        AI_RATE_LIMIT_PER_MINUTE: "0",
        AI_DAILY_TOKEN_BUDGET: "-50",
      }),
    ).toEqual({ requestsPerMinute: 1, dailyTokenBudget: 0 });

    expect(
      readAiQuotaLimits({
        AI_RATE_LIMIT_PER_MINUTE: "9999",
        AI_DAILY_TOKEN_BUDGET: "999999999",
      }),
    ).toEqual({ requestsPerMinute: 600, dailyTokenBudget: 10_000_000 });
  });

  it("ignores invalid values", () => {
    expect(
      readAiQuotaLimits({
        AI_RATE_LIMIT_PER_MINUTE: "fast",
        AI_DAILY_TOKEN_BUDGET: "lots",
      }),
    ).toEqual(DEFAULT_AI_QUOTA);
  });
});

describe("readAiPrices", () => {
  it("defaults to zero for free models", () => {
    expect(readAiPrices({})).toEqual(DEFAULT_AI_PRICES);
  });

  it("reads non-negative prices", () => {
    expect(
      readAiPrices({
        LLM_PRICE_INPUT_PER_1M: "0.15",
        LLM_PRICE_OUTPUT_PER_1M: "0.6",
      }),
    ).toEqual({ inputPerMillion: 0.15, outputPerMillion: 0.6 });
  });

  it("ignores negative or invalid prices", () => {
    expect(
      readAiPrices({
        LLM_PRICE_INPUT_PER_1M: "-1",
        LLM_PRICE_OUTPUT_PER_1M: "free",
      }),
    ).toEqual(DEFAULT_AI_PRICES);
  });
});

describe("isOverDailyBudget", () => {
  it("treats zero as unlimited", () => {
    expect(isOverDailyBudget(1_000_000, { dailyTokenBudget: 0 })).toBe(false);
  });

  it("triggers at or above the budget", () => {
    expect(isOverDailyBudget(99, { dailyTokenBudget: 100 })).toBe(false);
    expect(isOverDailyBudget(100, { dailyTokenBudget: 100 })).toBe(true);
    expect(isOverDailyBudget(101, { dailyTokenBudget: 100 })).toBe(true);
  });
});

describe("normalizeTokenUsage", () => {
  it("reads an OpenAI-compatible usage object", () => {
    expect(
      normalizeTokenUsage({
        prompt_tokens: 120,
        completion_tokens: 30,
        total_tokens: 150,
      }),
    ).toEqual({ promptTokens: 120, completionTokens: 30, totalTokens: 150 });
  });

  it("derives the total when it is missing", () => {
    expect(
      normalizeTokenUsage({ prompt_tokens: 10, completion_tokens: 5 }),
    ).toEqual({ promptTokens: 10, completionTokens: 5, totalTokens: 15 });
  });

  it("ignores malformed values", () => {
    expect(normalizeTokenUsage(null)).toEqual({
      promptTokens: 0,
      completionTokens: 0,
      totalTokens: 0,
    });
    expect(
      normalizeTokenUsage({ prompt_tokens: "many", completion_tokens: -3 }),
    ).toEqual({ promptTokens: 0, completionTokens: 0, totalTokens: 0 });
  });
});

describe("estimateCostUsd", () => {
  it("returns zero for free models", () => {
    expect(
      estimateCostUsd(
        { promptTokens: 1000, completionTokens: 500, totalTokens: 1500 },
        DEFAULT_AI_PRICES,
      ),
    ).toBe(0);
  });

  it("computes and rounds a paid estimate", () => {
    expect(
      estimateCostUsd(
        { promptTokens: 1_000_000, completionTokens: 500_000, totalTokens: 1_500_000 },
        { inputPerMillion: 0.15, outputPerMillion: 0.6 },
      ),
    ).toBeCloseTo(0.45, 6);
  });
});

describe("normalizeAiQuotaLimits", () => {
  it("keeps values inside the safe range", () => {
    expect(
      normalizeAiQuotaLimits({ requestsPerMinute: 30, dailyTokenBudget: 5000 }),
    ).toEqual({ requestsPerMinute: 30, dailyTokenBudget: 5000 });
  });

  it("clamps out-of-range and fractional values", () => {
    expect(
      normalizeAiQuotaLimits({
        requestsPerMinute: 0,
        dailyTokenBudget: -10,
      }),
    ).toEqual({ requestsPerMinute: 1, dailyTokenBudget: 0 });

    expect(
      normalizeAiQuotaLimits({
        requestsPerMinute: 12.9,
        dailyTokenBudget: 20_000_000,
      }),
    ).toEqual({ requestsPerMinute: 12, dailyTokenBudget: 10_000_000 });
  });
});

describe("parseAiSettingsForm", () => {
  it("accepts valid limits and both feature flags", () => {
    expect(
      parseAiSettingsForm({
        requestsPerMinute: "7",
        dailyTokenBudget: "0",
        tutorEnabled: true,
        feedbackEnabled: false,
      }),
    ).toEqual({
      ok: true,
      settings: {
        requestsPerMinute: 7,
        dailyTokenBudget: 0,
        enabled: { tutor: true, short_answer_feedback: false },
      },
    });
  });

  it("rejects empty, fractional and out-of-range numbers", () => {
    const base = {
      requestsPerMinute: "20",
      dailyTokenBudget: "1000",
      tutorEnabled: true,
      feedbackEnabled: true,
    };

    for (const requestsPerMinute of ["", "0", "601", "12.5", "-3", "fast"]) {
      const result = parseAiSettingsForm({ ...base, requestsPerMinute });
      expect(result.ok).toBe(false);
    }

    for (const dailyTokenBudget of ["", "-1", "10000001", "12.5", "lots"]) {
      const result = parseAiSettingsForm({ ...base, dailyTokenBudget });
      expect(result.ok).toBe(false);
    }
  });
});

describe("isAiFeatureEnabled", () => {
  const settings: AiRuntimeSettings = {
    ...DEFAULT_AI_QUOTA,
    enabled: { ...DEFAULT_AI_FEATURE_FLAGS, tutor: false },
  };

  it("reads the per-feature kill switch", () => {
    expect(isAiFeatureEnabled(settings, "tutor")).toBe(false);
    expect(isAiFeatureEnabled(settings, "short_answer_feedback")).toBe(true);
  });
});
