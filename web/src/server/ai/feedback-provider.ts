import "server-only";
import {
  buildShortAnswerFeedbackPrompt,
  type ShortAnswerFeedback,
  type ShortAnswerFeedbackContext,
} from "@/domain/ai/feedback-contract";

/**
 * Provider boundary for short-answer feedback (S3-G).
 *
 * `server-only` keeps keys off the client. The default mock is deterministic;
 * an OpenAI-compatible adapter is opt-in and never used in CI or the default
 * demo. The service treats every provider failure as non-fatal.
 */
export type ShortAnswerFeedbackProvider = {
  readonly name: string;
  readonly model: string;
  respond(
    context: ShortAnswerFeedbackContext,
    signal?: AbortSignal,
  ): Promise<unknown>;
};

export type FeedbackEnvironment = {
  /** Per-feature switch. Unset means the deterministic mock. */
  FEEDBACK_PROVIDER?: string;
  LLM_MODEL?: string;
  LLM_API_KEY?: string;
  LLM_BASE_URL?: string;
};

export const MOCK_FEEDBACK_NAME = "mock";
export const MOCK_FEEDBACK_MODEL = "mock-feedback-v1";

export function createMockShortAnswerFeedbackProvider(
  model = MOCK_FEEDBACK_MODEL,
): ShortAnswerFeedbackProvider {
  return {
    name: MOCK_FEEDBACK_NAME,
    model,
    async respond(context) {
      const expected = context.correctAnswers[0]?.trim();
      const explanation = context.storedExplanation?.trim();
      const detail =
        explanation ??
        "این بازخورد توسط provider شبیه‌سازی‌شده تولید شده و نمره‌دهی را تغییر نمی‌دهد.";

      const output: ShortAnswerFeedback = context.isCorrect
        ? {
            comment: `پاسخ درست است. ${detail}`,
            nextStep:
              "یک مثال واقعی از همین مفهوم بزن تا یادگیری‌ات تثبیت شود.",
          }
        : {
            comment: `${expected ? `پاسخ مورد انتظار «${expected}» است. ` : ""}${detail}`,
            nextStep:
              "تعریف درس را دوباره بخوان و پاسخ درست را با کلمه‌های خودت بنویس.",
          };

      return output;
    },
  };
}

/** Minimal OpenAI-compatible adapter. Optional, server-only, never default. */
export function createOpenAiShortAnswerFeedbackProvider(options: {
  apiKey: string;
  model?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}): ShortAnswerFeedbackProvider {
  const model = options.model?.trim() || "gpt-4o-mini";
  const baseUrl = (options.baseUrl?.trim() || "https://api.openai.com/v1").replace(
    /\/+$/,
    "",
  );
  const fetchImpl = options.fetchImpl ?? fetch;

  return {
    name: "openai",
    model,
    async respond(context, signal) {
      const response = await fetchImpl(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${options.apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          max_tokens: 1200,
          response_format: { type: "json_object" },
          messages: [
            { role: "user", content: buildShortAnswerFeedbackPrompt(context) },
          ],
        }),
        signal,
      });

      if (!response.ok) {
        throw new Error(`feedback provider returned HTTP ${response.status}`);
      }

      const payload = (await response.json()) as {
        choices?: { message?: { content?: unknown } }[];
      };
      const content = payload.choices?.[0]?.message?.content;
      if (typeof content !== "string" || content.trim() === "") {
        throw new Error("feedback provider returned an empty message");
      }

      return JSON.parse(content);
    },
  };
}

/** Resolves the provider from server-only environment variables. */
export function getShortAnswerFeedbackProvider(
  env: FeedbackEnvironment = process.env as FeedbackEnvironment,
): ShortAnswerFeedbackProvider {
  const requested = (env.FEEDBACK_PROVIDER ?? "mock").trim().toLowerCase();

  if (requested === "" || requested === "mock") {
    return createMockShortAnswerFeedbackProvider(
      env.LLM_MODEL?.trim() || MOCK_FEEDBACK_MODEL,
    );
  }

  if (requested === "openai" || requested === "openai-compatible") {
    const apiKey = env.LLM_API_KEY?.trim();
    if (!apiKey) {
      throw new Error(
        "FEEDBACK_PROVIDER=openai requires LLM_API_KEY; set it on the server or use FEEDBACK_PROVIDER=mock.",
      );
    }
    return createOpenAiShortAnswerFeedbackProvider({
      apiKey,
      model: env.LLM_MODEL,
      baseUrl: env.LLM_BASE_URL,
    });
  }

  throw new Error(
    `Unsupported FEEDBACK_PROVIDER "${requested}". Short-answer feedback supports mock and openai.`,
  );
}
