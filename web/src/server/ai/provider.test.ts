import { describe, expect, it } from "vitest";
import { generatedQuizSchema } from "@/domain/ai/quiz-contract";
import {
  createMockQuizProvider,
  getQuizGenerationProvider,
  MOCK_MODEL_NAME,
  MOCK_PROVIDER_NAME,
} from "./provider";
import { getTutorProvider, MOCK_TUTOR_NAME } from "./tutor-provider";
import {
  getShortAnswerFeedbackProvider,
  MOCK_FEEDBACK_NAME,
} from "./feedback-provider";

const input = {
  lessonSlug: "caching",
  lessonTitle: "کش (Caching)",
  lessonContent: "کش یک نسخهٔ سریع از داده را نزدیک نگه می‌دارد و بار دیتابیس را کم می‌کند.",
  variants: 2,
  questionsPerVariant: 2,
  difficulty: "intermediate" as const,
};

describe("getQuizGenerationProvider", () => {
  it("defaults to the mock provider without an API key", () => {
    const provider = getQuizGenerationProvider({});

    expect(provider.name).toBe(MOCK_PROVIDER_NAME);
    expect(provider.model).toBe(MOCK_MODEL_NAME);
  });

  it("accepts an explicit mock provider and model", () => {
    const provider = getQuizGenerationProvider({
      LLM_PROVIDER: "mock",
      LLM_MODEL: "mock-custom",
    });

    expect(provider.name).toBe(MOCK_PROVIDER_NAME);
    expect(provider.model).toBe("mock-custom");
  });

  it("fails loudly for an unsupported provider", () => {
    expect(() => getQuizGenerationProvider({ LLM_PROVIDER: "openai" })).toThrow(
      /Unsupported LLM_PROVIDER/,
    );
  });
});

describe("mock provider output", () => {
  it("is valid and equivalent across variants", async () => {
    const provider = createMockQuizProvider();
    const raw = await provider.generate(input);
    const parsed = generatedQuizSchema.safeParse(raw);

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    expect(parsed.data.lessonSlug).toBe(input.lessonSlug);
    expect(parsed.data.variants).toHaveLength(input.variants);
    for (const variant of parsed.data.variants) {
      expect(variant.questions).toHaveLength(input.questionsPerVariant);
      expect(variant.questions.map((question) => question.type)).toEqual([
        "SINGLE_CHOICE",
        "TRUE_FALSE",
      ]);
    }
  });

  it("is deterministic for the same input", async () => {
    const provider = createMockQuizProvider();
    const first = await provider.generate(input);
    const second = await provider.generate(input);

    expect(second).toEqual(first);
  });
});

describe("per-feature provider switches", () => {
  it("keeps the tutor on mock unless TUTOR_PROVIDER opts in", () => {
    const provider = getTutorProvider({
      LLM_API_KEY: "test-key",
    });

    expect(provider.name).toBe(MOCK_TUTOR_NAME);
  });

  it("enables the tutor adapter when TUTOR_PROVIDER is set", () => {
    const provider = getTutorProvider({
      TUTOR_PROVIDER: "openai",
      LLM_API_KEY: "test-key",
    });

    expect(provider.name).toBe("openai");
  });

  it("fails loudly when the tutor adapter has no key", () => {
    expect(() => getTutorProvider({ TUTOR_PROVIDER: "openai" })).toThrow(
      /LLM_API_KEY/,
    );
  });

  it("keeps feedback on mock unless FEEDBACK_PROVIDER opts in", () => {
    const provider = getShortAnswerFeedbackProvider({
      LLM_API_KEY: "test-key",
    });

    expect(provider.name).toBe(MOCK_FEEDBACK_NAME);
  });

  it("enables the feedback adapter when FEEDBACK_PROVIDER is set", () => {
    const provider = getShortAnswerFeedbackProvider({
      FEEDBACK_PROVIDER: "openai",
      LLM_API_KEY: "test-key",
    });

    expect(provider.name).toBe("openai");
  });
});
