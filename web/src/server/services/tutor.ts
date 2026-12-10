import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import {
  buildFallback,
  leaksAnswer,
  tutorOutputSchema,
  tutorRequestSchema,
  type TutorContext,
  type TutorOutput,
  type TutorRequest,
} from "@/domain/ai/tutor-contract";
import { getTutorProvider, type TutorProvider } from "@/server/ai/tutor-provider";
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

export class TutorError extends Error {
  constructor(
    readonly code: "not_found" | "invalid" | "forbidden" | "throttled",
    message: string,
  ) {
    super(message);
    this.name = "TutorError";
  }
}

export type TutorAnswer = {
  output: TutorOutput;
  provider: string;
  model: string;
  /** True when this exact response came from `AiResponseCache`. */
  cached: boolean;
  /** True when the provider failed or the output was rejected as unsafe. */
  fallback: boolean;
  /** Set when the deterministic fallback replaced a quota refusal (S4-A). */
  quota?: "rate_limited" | "budget_exceeded";
  /** Set when an admin switched Tutor off from the AI settings panel. */
  disabled?: boolean;
};

type LoadedQuestion = {
  id: string;
  prompt: string;
  explanation: string | null;
  options: { id: string; text: string; isCorrect: boolean }[];
  lessonTitle: string;
};

async function loadQuestion(questionId: string): Promise<LoadedQuestion> {
  const question = await prisma.question.findFirst({
    where: { id: questionId, lesson: { course: { status: "PUBLISHED" } } },
    select: {
      id: true,
      prompt: true,
      explanation: true,
      options: {
        orderBy: { order: "asc" },
        select: { id: true, text: true, isCorrect: true },
      },
      lesson: { select: { title: true } },
    },
  });

  if (!question) {
    throw new TutorError("not_found", "این سؤال پیدا نشد.");
  }

  return {
    id: question.id,
    prompt: question.prompt,
    explanation: question.explanation,
    options: question.options,
    lessonTitle: question.lesson.title,
  };
}

/**
 * Builds the model context from trusted database rows. The learner only
 * supplies ids and their own answer; the correct answer is stripped out
 * entirely in guide mode so a misbehaving provider cannot leak it.
 */
export function buildContext(input: {
  request: TutorRequest;
  question: LoadedQuestion;
  learnerLevel: number;
}): TutorContext {
  const { request, question, learnerLevel } = input;

  const optionIds = new Set(question.options.map((option) => option.id));
  const givenOption = request.givenOptionId
    ? question.options.find((option) => option.id === request.givenOptionId)
    : undefined;

  if (request.givenOptionId && !optionIds.has(request.givenOptionId)) {
    throw new TutorError("invalid", "گزینهٔ انتخاب‌شده به این سؤال تعلق ندارد.");
  }

  const correctAnswers =
    request.mode === "guide"
      ? []
      : question.options
          .filter((option) => option.isCorrect)
          .map((option) => option.text);

  return {
    mode: request.mode,
    lessonTitle: question.lessonTitle,
    questionPrompt: question.prompt,
    storedExplanation: request.mode === "guide" ? null : question.explanation,
    options: question.options.map(({ id, text }) => ({ id, text })),
    correctAnswerTexts: correctAnswers,
    givenAnswer: givenOption?.text ?? request.givenText?.trim() ?? null,
    learnerLevel,
  };
}

/** Stable SHA-256 over everything that changes the expected response. */
export function tutorCacheKey(
  context: TutorContext,
  provider: Pick<TutorProvider, "name" | "model">,
): string {
  const canonical = JSON.stringify({
    feature: "tutor",
    mode: context.mode,
    provider: provider.name,
    model: provider.model,
    lesson: context.lessonTitle,
    question: context.questionPrompt,
    explanation: context.storedExplanation,
    options: context.options.map((option) => option.text),
    givenAnswer: context.givenAnswer,
    level: context.learnerLevel,
  });

  return createHash("sha256").update(canonical).digest("hex");
}

/**
 * Runs the provider with a short timeout and a configurable number of attempts
 * (default: one retry). Errors are surfaced to the caller so the caller can
 * decide between fallback and cache.
 *
 * Kept as a thin wrapper over the shared metered invoker for callers that only
 * need the parsed output.
 */
export async function callProviderWithRetry(
  provider: TutorProvider,
  context: TutorContext,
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
      : new Error("tutor provider failed");
  }

  return invocation.output;
}

/** Parses provider output and enforces the guide-mode non-disclosure rule. */
export function validateTutorOutput(
  raw: unknown,
  context: TutorContext,
): TutorOutput | null {
  const parsed = tutorOutputSchema.safeParse(raw);
  if (!parsed.success) return null;
  if (parsed.data.mode !== context.mode) return null;

  if (context.mode === "guide" && leaksAnswer(parsed.data, context.correctAnswerTexts)) {
    return null;
  }

  return { ...parsed.data, safe: true };
}

async function readCache(
  cacheKey: string,
  context: TutorContext,
): Promise<TutorOutput | null> {
  const row = await prisma.aiResponseCache.findUnique({ where: { cacheKey } });
  if (!row) return null;

  const output = validateTutorOutput(row.output, context);
  if (!output) {
    await prisma.aiResponseCache.deleteMany({ where: { cacheKey } }).catch(() => undefined);
    return null;
  }

  return output;
}

async function writeCache(input: {
  cacheKey: string;
  provider: Pick<TutorProvider, "name" | "model">;
  context: TutorContext;
  output: TutorOutput;
}) {
  try {
    await prisma.aiResponseCache.create({
      data: {
        cacheKey: input.cacheKey,
        feature: "tutor",
        provider: input.provider.name,
        model: input.provider.model,
        input: {
          mode: input.context.mode,
          lessonTitle: input.context.lessonTitle,
          questionPrompt: input.context.questionPrompt,
          givenAnswer: input.context.givenAnswer,
          learnerLevel: input.context.learnerLevel,
        },
        output: input.output,
      },
    });
  } catch {
    // A concurrent request won the unique key. The cached row is equivalent,
    // so the response is still correct; never fail the learner for this.
  }
}

export type AskTutorOptions = {
  userId: string;
  provider?: TutorProvider;
  /** Pre-fetched/overridden runtime settings; tests use this to stay hermetic. */
  settings?: AiRuntimeSettings;
  /** Provider timeout for a single attempt; tests use a tiny value. */
  timeoutMs?: number;
  /** Total attempts including the first; defaults to `LLM_MAX_ATTEMPTS` or one retry. */
  maxAttempts?: number;
};

/**
 * Answers one tutor request.
 *
 * Order: validate → load trusted context → cache → provider (timeout + one
 * retry) → validate/safety-check → cache. Any provider failure, invalid output
 * or unsafe guide answer returns the deterministic fallback and is never
 * cached, so a later request can still recover.
 */
export async function askTutor(
  rawInput: unknown,
  options: AskTutorOptions,
): Promise<TutorAnswer> {
  const parsed = tutorRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new TutorError(
      "invalid",
      parsed.error.issues[0]?.message ?? "درخواست Tutor معتبر نیست.",
    );
  }

  const [question, learner] = await Promise.all([
    loadQuestion(parsed.data.questionId),
    prisma.user.findUnique({
      where: { id: options.userId },
      select: { level: true },
    }),
  ]);

  if (!learner) {
    throw new TutorError("not_found", "کاربر پیدا نشد.");
  }

  const context = buildContext({
    request: parsed.data,
    question,
    learnerLevel: learner.level,
  });

  let provider: TutorProvider;
  try {
    provider = options.provider ?? getTutorProvider();
  } catch {
    // A misconfigured provider (for example LLM_PROVIDER=openai without a
    // key) must degrade to the deterministic fallback instead of failing the
    // learner's request.
    return {
      output: buildFallback(context.mode, question.explanation),
      provider: "unavailable",
      model: "fallback",
      cached: false,
      fallback: true,
    };
  }

  const cacheKey = tutorCacheKey(context, provider);

  // The admin kill switch applies to every provider, including mocks, and also
  // suppresses cached AI text while the feature is off. A settings/DB outage
  // fails open so an admin read cannot break the lesson.
  let settings: AiRuntimeSettings | null = null;
  try {
    settings = options.settings ?? (await getAiRuntimeSettings());
  } catch {
    settings = null;
  }

  if (settings && !settings.enabled.tutor) {
    return {
      output: buildFallback(context.mode, question.explanation),
      provider: provider.name,
      model: provider.model,
      cached: false,
      fallback: true,
      disabled: true,
    };
  }

  const cached = await readCache(cacheKey, context);
  if (cached) {
    return {
      output: cached,
      provider: provider.name,
      model: provider.model,
      cached: true,
      fallback: false,
    };
  }

  const metered = provider.metered === true;

  // Quota is checked only for real providers, and only after a cache miss, so
  // repeat questions and suspended accounts can still read a cached answer.
  if (metered) {
    try {
      const quota = await checkAiQuota(options.userId, "tutor", {
        settings: settings ?? undefined,
      });
      if (!quota.allowed) {
        if (quota.reason === "suspended") {
          throw new TutorError(
            "throttled",
            "دسترسی AI این حساب موقتاً محدود شده است. با مدیر تماس بگیر.",
          );
        }

        return {
          output: buildFallback(context.mode, question.explanation),
          provider: provider.name,
          model: provider.model,
          cached: false,
          fallback: true,
          ...(quota.reason === "disabled"
            ? { disabled: true }
            : { quota: quota.reason }),
        };
      }
    } catch (error) {
      // A quota/DB outage must not block the learner; fail open and let the
      // provider attempt proceed.
      if (error instanceof TutorError) throw error;
    }
  }

  const invocation = await invokeProvider({
    call: (signal) => provider.respond(context, signal),
    meteredCall: provider.respondWithUsage
      ? (signal) => provider.respondWithUsage!(context, signal)
      : undefined,
    timeoutMs: options.timeoutMs ?? getLlmTimeoutMs(8000),
    maxAttempts: options.maxAttempts ?? getLlmMaxAttempts(),
  });

  const output = invocation.ok
    ? validateTutorOutput(invocation.output, context)
    : null;

  if (metered) {
    await recordAiUsage({
      userId: options.userId,
      feature: "tutor",
      provider: provider.name,
      model: provider.model,
      status: invocation.ok ? (output ? "OK" : "INVALID") : "ERROR",
      usage: invocation.usage,
      latencyMs: invocation.latencyMs,
      attempts: invocation.attempts,
    });
  }

  if (!output) {
    return {
      output: buildFallback(context.mode, question.explanation),
      provider: provider.name,
      model: provider.model,
      cached: false,
      fallback: true,
    };
  }

  await writeCache({ cacheKey, provider, context, output });

  return {
    output,
    provider: provider.name,
    model: provider.model,
    cached: false,
    fallback: false,
  };
}

/** Prompt preview is used by tests and by the safety documentation. */
export { buildTutorPrompt } from "@/domain/ai/tutor-contract";
