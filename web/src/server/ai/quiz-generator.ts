import "server-only";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  generatedQuizSchema,
  quizGenerationInputSchema,
  type GeneratedQuiz,
  type QuizGenerationInput,
} from "@/domain/ai/quiz-contract";
import {
  getQuizGenerationProvider,
  type QuizGenerationProvider,
} from "./provider";

export class QuizGenerationError extends Error {
  constructor(
    readonly code: "not_found" | "invalid" | "provider" | "invalid_output",
    message: string,
  ) {
    super(message);
    this.name = "QuizGenerationError";
  }
}

export type GenerateQuizResult = {
  quiz: GeneratedQuiz;
  cached: boolean;
  provider: string;
  model: string;
  cacheKey: string;
};

/** Stable SHA-256 of the canonical input; makes generation idempotent. */
export function cacheKeyFor(input: QuizGenerationInput): string {
  const canonical = JSON.stringify({
    lessonSlug: input.lessonSlug,
    lessonTitle: input.lessonTitle,
    lessonContent: input.lessonContent,
    variants: input.variants,
    questionsPerVariant: input.questionsPerVariant,
    difficulty: input.difficulty,
  });

  return createHash("sha256").update(canonical).digest("hex");
}

function validateAgainstRequest(
  quiz: GeneratedQuiz,
  input: QuizGenerationInput,
): string | null {
  if (quiz.lessonSlug !== input.lessonSlug) {
    return "Provider returned a quiz for a different lesson.";
  }
  if (quiz.variants.length !== input.variants) {
    return "Provider returned the wrong number of variants.";
  }
  for (const variant of quiz.variants) {
    if (variant.questions.length !== input.questionsPerVariant) {
      return "Provider returned the wrong number of questions per variant.";
    }
  }
  return null;
}

async function readCached(
  cacheKey: string,
): Promise<GenerateQuizResult | null> {
  const row = await prisma.aiQuizGeneration.findUnique({ where: { cacheKey } });
  if (!row) return null;

  const parsed = generatedQuizSchema.safeParse(row.output);
  if (!parsed.success) {
    // The contract changed or the row was written by an older version. Drop it
    // and regenerate instead of serving unvalidated output.
    await prisma.aiQuizGeneration
      .deleteMany({ where: { cacheKey } })
      .catch(() => undefined);
    return null;
  }

  return {
    quiz: parsed.data,
    cached: true,
    provider: row.provider,
    model: row.model,
    cacheKey,
  };
}

/**
 * Generates a quiz through the provider and caches the validated result.
 *
 * This function is for authoring workflows only. It is never called by a
 * learner-facing route; the runtime quiz flow reads the trusted seed rows.
 */
export async function generateAndCacheQuiz(
  rawInput: unknown,
  options: { provider?: QuizGenerationProvider } = {},
): Promise<GenerateQuizResult> {
  const inputParse = quizGenerationInputSchema.safeParse(rawInput);
  if (!inputParse.success) {
    throw new QuizGenerationError(
      "invalid",
      inputParse.error.issues[0]?.message ?? "Invalid quiz generation input.",
    );
  }

  const input = inputParse.data;
  const cacheKey = cacheKeyFor(input);

  const cached = await readCached(cacheKey);
  if (cached) return cached;

  const provider = options.provider ?? getQuizGenerationProvider();

  let rawOutput: unknown;
  try {
    rawOutput = await provider.generate(input);
  } catch {
    throw new QuizGenerationError(
      "provider",
      `Quiz provider "${provider.name}" failed. The request was not cached; try again.`,
    );
  }

  const outputParse = generatedQuizSchema.safeParse(rawOutput);
  if (!outputParse.success) {
    const detail = outputParse.error.issues
      .slice(0, 3)
      .map((issue) => `${issue.path.join(".") || "output"}: ${issue.message}`)
      .join("; ");
    throw new QuizGenerationError(
      "invalid_output",
      `Provider returned an invalid quiz and nothing was cached. ${detail}`,
    );
  }

  const quiz = outputParse.data;
  const mismatch = validateAgainstRequest(quiz, input);
  if (mismatch) {
    throw new QuizGenerationError(
      "invalid_output",
      `${mismatch} Nothing was cached.`,
    );
  }

  try {
    await prisma.aiQuizGeneration.create({
      data: {
        cacheKey,
        lessonSlug: input.lessonSlug,
        provider: provider.name,
        model: provider.model,
        input: input as unknown as Prisma.InputJsonValue,
        output: quiz as unknown as Prisma.InputJsonValue,
      },
    });
  } catch (error) {
    // A concurrent authoring run won the unique key; return its validated row.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const raced = await readCached(cacheKey);
      if (raced) return raced;
    }
    throw error;
  }

  return {
    quiz,
    cached: false,
    provider: provider.name,
    model: provider.model,
    cacheKey,
  };
}

/**
 * Convenience wrapper for the authoring CLI: loads a published lesson, builds
 * the explicit input, and delegates to the cache-aware generator.
 */
export async function generateQuizForLesson(
  lessonSlug: string,
  options: {
    variants?: number;
    questionsPerVariant?: number;
    provider?: QuizGenerationProvider;
  } = {},
): Promise<GenerateQuizResult> {
  const lesson = await prisma.lesson.findFirst({
    where: { slug: lessonSlug, course: { status: "PUBLISHED" } },
    orderBy: { order: "asc" },
    select: { slug: true, title: true, content: true },
  });

  if (!lesson) {
    throw new QuizGenerationError(
      "not_found",
      `Published lesson "${lessonSlug}" was not found.`,
    );
  }

  return generateAndCacheQuiz(
    {
      lessonSlug: lesson.slug,
      lessonTitle: lesson.title,
      lessonContent: lesson.content,
      variants: options.variants ?? 2,
      questionsPerVariant: options.questionsPerVariant ?? 2,
    },
    { provider: options.provider },
  );
}
