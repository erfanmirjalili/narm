import "server-only";
import {
  buildTutorPrompt,
  type TutorContext,
  type TutorOutput,
} from "@/domain/ai/tutor-contract";
import { normalizeTokenUsage, type TokenUsage } from "@/domain/ai/quota";

/**
 * Provider boundary for the learner-facing tutor (S3-D).
 *
 * `server-only` keeps configuration and any API key off the client bundle.
 * The default is a deterministic mock; a real OpenAI-compatible adapter ships
 * but is only used when `TUTOR_PROVIDER=openai` and `LLM_API_KEY` is set. CI
 * and the default demo never leave the process.
 */
export type TutorProvider = {
  readonly name: string;
  readonly model: string;
  /** True for adapters that incur real cost; only these are metered/limited. */
  readonly metered?: boolean;
  respond(context: TutorContext, signal?: AbortSignal): Promise<unknown>;
  /** Optional metered path; the service prefers it when present (S4-A). */
  respondWithUsage?(
    context: TutorContext,
    signal?: AbortSignal,
  ): Promise<{ output: unknown; usage: TokenUsage }>;
};

export type TutorEnvironment = {
  /** Per-feature switch. Unset means the deterministic mock. */
  TUTOR_PROVIDER?: string;
  LLM_MODEL?: string;
  LLM_API_KEY?: string;
  LLM_BASE_URL?: string;
};

export const MOCK_TUTOR_NAME = "mock";
export const MOCK_TUTOR_MODEL = "mock-tutor-v1";

function genericGuideAnswer(mode: "guide"): TutorOutput {
  return {
    explanation:
      "به جای پاسخ آماده، مسیر را با هم برویم: اول کلمه‌های کلیدی سؤال را جدا کن، بعد هر گزینه را با تعریف درس تطبیق بده و گزینه‌ای را که با تعریف دقیق‌تر جور است انتخاب کن.",
    example:
      "مثال: اگر سؤال دربارهٔ مقیاس‌پذیری افقی است، اول تعریف «افزودن سرور» را از متن درس یادآوری کن، بعد به سراغ گزینه‌ها برو.",
    nextStep: "یک بار دیگر گزینه‌ها را بخوان و دلیل حذف هر گزینه را برای خودت بگو.",
    mode,
    safe: true,
  };
}

/**
 * Deterministic mock: valid output, no network, and guide mode never names an
 * answer (it has no access to one: the service strips it from the context).
 */
export function createMockTutorProvider(
  model = MOCK_TUTOR_MODEL,
): TutorProvider {
  return {
    name: MOCK_TUTOR_NAME,
    model,
    async respond(context) {
      if (context.mode === "guide") return genericGuideAnswer("guide");

      const base =
        context.storedExplanation ??
        `این سؤال به درس «${context.lessonTitle}» مربوط است.`;
      const answerPart = context.givenAnswer
        ? `پاسخ تو («${context.givenAnswer}») با تعریف درس مقایسه شد. `
        : "";

      if (context.mode === "simple") {
        return {
          explanation: `${answerPart}به زبان ساده: ${base}`,
          example:
            "مثال ساده: مفهوم سؤال را با یک سیستم روزمره، مثل یک فروشگاه اینترنتی، مقایسه کن.",
          nextStep: "پاسخ درست را در توضیح همین سؤال ببین و بعد درس بعدی را ادامه بده.",
          mode: "simple",
          safe: true,
        } satisfies TutorOutput;
      }

      return {
        explanation: `${answerPart}تحلیل عمیق: ${base} این تصمیم روی تأخیر، هزینه و پیچیدگی عملیاتی اثر می‌گذارد.`,
        example:
          "مثال واقعی: در یک سیستم پرداخت، همین انتخاب را با حجم ترافیک و نیاز به سازگاری بسنج.",
        nextStep: "مصالحهٔ این انتخاب را با یک تصمیم معماری دیگر مقایسه کن.",
        mode: "deep",
        safe: true,
      } satisfies TutorOutput;
    },
  };
}

/** Minimal OpenAI-compatible adapter. Optional, server-only, never default. */
export function createOpenAiTutorProvider(options: {
  apiKey: string;
  model?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}): TutorProvider {
  const model = options.model?.trim() || "gpt-4o-mini";
  const baseUrl = (options.baseUrl?.trim() || "https://api.openai.com/v1").replace(
    /\/+$/,
    "",
  );
  const fetchImpl = options.fetchImpl ?? fetch;

  const respondWithUsage: NonNullable<TutorProvider["respondWithUsage"]> = async (
    context,
    signal,
  ) => {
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
        messages: [{ role: "user", content: buildTutorPrompt(context) }],
      }),
      signal,
    });

    if (!response.ok) {
      throw new Error(`tutor provider returned HTTP ${response.status}`);
    }

    const payload = (await response.json()) as {
      choices?: { message?: { content?: unknown } }[];
      usage?: unknown;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (typeof content !== "string" || content.trim() === "") {
      throw new Error("tutor provider returned an empty message");
    }

    return {
      output: JSON.parse(content),
      usage: normalizeTokenUsage(payload.usage),
    };
  };

  return {
    name: "openai",
    model,
    metered: true,
    async respond(context, signal) {
      return (await respondWithUsage(context, signal)).output;
    },
    respondWithUsage,
  };
}

/**
 * Resolves the tutor provider from server-only environment variables.
 *
 * Default `mock`. `openai` requires an API key and otherwise fails loudly with
 * a clear message instead of silently calling an external service.
 */
export function getTutorProvider(
  env: TutorEnvironment = process.env as TutorEnvironment,
): TutorProvider {
  const requested = (env.TUTOR_PROVIDER ?? "mock").trim().toLowerCase();

  if (requested === "" || requested === "mock") {
    return createMockTutorProvider(env.LLM_MODEL?.trim() || MOCK_TUTOR_MODEL);
  }

  if (requested === "openai" || requested === "openai-compatible") {
    const apiKey = env.LLM_API_KEY?.trim();
    if (!apiKey) {
      throw new Error(
        "TUTOR_PROVIDER=openai requires LLM_API_KEY; set it on the server or use TUTOR_PROVIDER=mock.",
      );
    }
    return createOpenAiTutorProvider({
      apiKey,
      model: env.LLM_MODEL,
      baseUrl: env.LLM_BASE_URL,
    });
  }

  throw new Error(
    `Unsupported TUTOR_PROVIDER "${requested}". Tutor supports mock and openai.`,
  );
}
