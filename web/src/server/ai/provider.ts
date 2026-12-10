import "server-only";
import type {
  GeneratedQuiz,
  QuizGenerationInput,
} from "@/domain/ai/quiz-contract";

/**
 * Provider boundary for the authoring-time quiz generator.
 *
 * `server-only` is intentional: provider configuration (including any future
 * API key) must never be imported by a client component. The default provider
 * is a deterministic mock, so tests and local authoring run without a key.
 */
export type QuizGenerationProvider = {
  readonly name: string;
  readonly model: string;
  generate(input: QuizGenerationInput): Promise<unknown>;
};

export type AiEnvironment = {
  LLM_PROVIDER?: string;
  LLM_MODEL?: string;
  /** Reserved for a real provider; never sent to the browser. */
  LLM_API_KEY?: string;
};

export const MOCK_PROVIDER_NAME = "mock";
export const MOCK_MODEL_NAME = "mock-quiz-v1";

function questionTypeAt(index: number): "SINGLE_CHOICE" | "TRUE_FALSE" {
  return index % 2 === 1 ? "TRUE_FALSE" : "SINGLE_CHOICE";
}

function buildVariant(input: QuizGenerationInput, variant: number) {
  const questions = Array.from(
    { length: input.questionsPerVariant },
    (_, index) => {
      const type = questionTypeAt(index);
      const order = index + 1;
      const mockNote = "این خروجی توسط provider شبیه‌سازی‌شده (Mock) تولید شده است.";

      if (type === "TRUE_FALSE") {
        return {
          type,
          prompt: `سؤال ${order} (نسخهٔ ${variant}): درس «${input.lessonTitle}» بخشی از مبانی طراحی سیستم است.`,
          explanation: `${mockNote} این سؤال برای تمرین قرارداد خروجی است.`,
          order,
          options: [
            { text: "درست", isCorrect: true, order: 1 },
            { text: "نادرست", isCorrect: false, order: 2 },
          ],
        };
      }

      return {
        type,
        prompt: `سؤال ${order} (نسخهٔ ${variant}): کدام گزینه دربارهٔ «${input.lessonTitle}» درست است؟`,
        explanation: `${mockNote} این سؤال برای تمرین قرارداد خروجی است.`,
        order,
        options: [
          {
            text: `«${input.lessonTitle}» یکی از مفاهیم طراحی سیستم است.`,
            isCorrect: true,
            order: 1,
          },
          {
            text: "این درس هیچ ارتباطی با طراحی سیستم ندارد.",
            isCorrect: false,
            order: 2,
          },
          {
            text: "همهٔ درخواست‌ها باید همیشه به یک سرور برسند.",
            isCorrect: false,
            order: 3,
          },
          {
            text: "دیتابیس هرگز نباید ایندکس داشته باشد.",
            isCorrect: false,
            order: 4,
          },
        ],
      };
    },
  );

  return { variant, questions };
}

/**
 * Deterministic mock: valid, clearly labelled output with no network call.
 * Two variants differ only in wording and keep the same question/type mix.
 */
export function createMockQuizProvider(
  model = MOCK_MODEL_NAME,
): QuizGenerationProvider {
  return {
    name: MOCK_PROVIDER_NAME,
    model,
    async generate(input) {
      const quiz: GeneratedQuiz = {
        lessonSlug: input.lessonSlug,
        variants: Array.from({ length: input.variants }, (_, index) =>
          buildVariant(input, index + 1),
        ),
      };

      return quiz;
    },
  };
}

/**
 * Resolves the provider from server-only environment variables.
 *
 * Default: `mock`. Any other value is rejected loudly in Sprint 2 because no
 * real provider adapter ships yet; this prevents a half-configured deployment
 * from silently calling an external service.
 */
export function getQuizGenerationProvider(
  env: AiEnvironment = process.env as AiEnvironment,
): QuizGenerationProvider {
  const requested = (env.LLM_PROVIDER ?? MOCK_PROVIDER_NAME).trim().toLowerCase();

  if (requested === "" || requested === MOCK_PROVIDER_NAME) {
    return createMockQuizProvider(env.LLM_MODEL?.trim() || MOCK_MODEL_NAME);
  }

  throw new Error(
    `Unsupported LLM_PROVIDER "${requested}". Sprint 2 only ships the mock provider; set LLM_PROVIDER=mock.`,
  );
}
