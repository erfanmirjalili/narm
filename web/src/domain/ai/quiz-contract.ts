import { z } from "zod";

/**
 * Explicit contract for the authoring-time quiz generator.
 *
 * The provider receives a small, validated lesson snapshot and must return a
 * quiz whose variants are equivalent (same number of questions and same type
 * mix). Everything is validated again on the server before it is cached, so a
 * malformed or hallucinated response can never reach the database.
 */

export const AI_QUIZ_MAX_VARIANTS = 4;
export const AI_QUIZ_MIN_QUESTIONS = 1;
export const AI_QUIZ_MAX_QUESTIONS = 10;

export const quizGenerationInputSchema = z.object({
  lessonSlug: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9-]+$/, "lessonSlug must contain lowercase letters, digits and dashes."),
  lessonTitle: z.string().trim().min(1).max(200),
  lessonContent: z.string().trim().min(20).max(20_000),
  variants: z.number().int().min(1).max(AI_QUIZ_MAX_VARIANTS).default(2),
  questionsPerVariant: z
    .number()
    .int()
    .min(AI_QUIZ_MIN_QUESTIONS)
    .max(AI_QUIZ_MAX_QUESTIONS)
    .default(2),
  difficulty: z
    .enum(["warmup", "intermediate", "advanced"])
    .default("intermediate"),
});

export type QuizGenerationInput = z.infer<typeof quizGenerationInputSchema>;

export const generatedOptionSchema = z.object({
  text: z.string().trim().min(1).max(500),
  isCorrect: z.boolean(),
  order: z.number().int().min(1).max(20),
});

export const generatedQuestionSchema = z
  .object({
    type: z.enum(["SINGLE_CHOICE", "TRUE_FALSE"]),
    prompt: z.string().trim().min(5).max(500),
    explanation: z.string().trim().min(10).max(1000),
    order: z.number().int().min(1).max(50),
    options: z.array(generatedOptionSchema).min(2).max(6),
  })
  .superRefine((question, ctx) => {
    const correct = question.options.filter((option) => option.isCorrect);
    if (correct.length !== 1) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "Each generated question must have exactly one correct option.",
      });
    }

    if (question.type === "TRUE_FALSE" && question.options.length !== 2) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "TRUE_FALSE questions must have exactly two options.",
      });
    }

    const orders = question.options.map((option) => option.order).sort((a, b) => a - b);
    const sequential = orders.every((order, index) => order === index + 1);
    if (!sequential) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "Option orders must be unique and start at 1.",
      });
    }
  });

export const generatedQuizVariantSchema = z
  .object({
    variant: z.number().int().min(1).max(AI_QUIZ_MAX_VARIANTS),
    questions: z
      .array(generatedQuestionSchema)
      .min(AI_QUIZ_MIN_QUESTIONS)
      .max(AI_QUIZ_MAX_QUESTIONS),
  })
  .superRefine((variant, ctx) => {
    const orders = variant.questions
      .map((question) => question.order)
      .sort((a, b) => a - b);
    const sequential = orders.every((order, index) => order === index + 1);
    if (!sequential) {
      ctx.addIssue({
        code: "custom",
        path: ["questions"],
        message: "Question orders must be unique and start at 1.",
      });
    }
  });

function typeCounts(
  questions: { type: "SINGLE_CHOICE" | "TRUE_FALSE" }[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const question of questions) {
    counts[question.type] = (counts[question.type] ?? 0) + 1;
  }
  return Object.fromEntries(
    Object.entries(counts).sort(([a], [b]) => a.localeCompare(b)),
  );
}

export const generatedQuizSchema = z
  .object({
    lessonSlug: z.string().trim().min(1).max(80),
    variants: z
      .array(generatedQuizVariantSchema)
      .min(1)
      .max(AI_QUIZ_MAX_VARIANTS),
  })
  .superRefine((quiz, ctx) => {
    const numbers = quiz.variants
      .map((variant) => variant.variant)
      .sort((a, b) => a - b);
    const sequential = numbers.every((number, index) => number === index + 1);
    if (!sequential) {
      ctx.addIssue({
        code: "custom",
        path: ["variants"],
        message: "Variant numbers must be unique and start at 1.",
      });
    }

    const reference = quiz.variants[0];
    for (const variant of quiz.variants.slice(1)) {
      if (variant.questions.length !== reference.questions.length) {
        ctx.addIssue({
          code: "custom",
          path: ["variants"],
          message: "Every variant must have the same number of questions.",
        });
      }

      const referenceCounts = typeCounts(reference.questions);
      const counts = typeCounts(variant.questions);
      if (JSON.stringify(counts) !== JSON.stringify(referenceCounts)) {
        ctx.addIssue({
          code: "custom",
          path: ["variants"],
          message: "Every variant must have the same question-type mix.",
        });
      }
    }
  });

export type GeneratedQuiz = z.infer<typeof generatedQuizSchema>;
export type GeneratedQuestion = z.infer<typeof generatedQuestionSchema>;
