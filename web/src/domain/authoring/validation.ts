import { z } from "zod";
import { normalizeAnswer } from "@/domain/scoring";
import { hasBlankMarker, parseKeyConcepts, QUESTION_TYPES } from "@/domain/question-types";

export { QUESTION_TYPES };

/** Lower-case, hyphen-separated slugs; safe for URLs and unique keys. */
export const slugSchema = z
  .string()
  .trim()
  .min(3, "شناسهٔ کوتاه حداقل ۳ نویسه است.")
  .max(64, "شناسهٔ کوتاه حداکثر ۶۴ نویسه است.")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "شناسهٔ کوتاه فقط حروف کوچک انگلیسی، رقم و خط تیرهٔ میانی می‌پذیرد.",
  );

export const courseInputSchema = z.object({
  title: z.string().trim().min(3, "عنوان دوره حداقل ۳ نویسه است.").max(120),
  slug: slugSchema,
  description: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
});

export type CourseInput = z.infer<typeof courseInputSchema>;

export const courseUpdateSchema = courseInputSchema
  .omit({ slug: true })
  .extend({
    description: z
      .string()
      .trim()
      .max(500)
      .optional()
      .transform((value) => (value && value.length > 0 ? value : null)),
  });

export type CourseUpdateInput = z.infer<typeof courseUpdateSchema>;

export const lessonInputSchema = z.object({
  title: z.string().trim().min(3, "عنوان درس حداقل ۳ نویسه است.").max(120),
  slug: slugSchema,
  content: z.string().trim().min(10, "متن درس حداقل ۱۰ نویسه است.").max(20_000),
  xpReward: z.coerce.number().int().min(0).max(50).default(10),
});

export type LessonInput = z.infer<typeof lessonInputSchema>;

const optionInputSchema = z.object({
  text: z.string().trim().min(1, "متن گزینه خالی است.").max(300),
});

export const questionInputSchema = z
  .object({
    type: z.enum(QUESTION_TYPES),
    prompt: z.string().trim().min(5, "متن سؤال حداقل ۵ نویسه است.").max(500),
    explanation: z
      .string()
      .trim()
      .max(1000)
      .optional()
      .transform((value) => (value && value.length > 0 ? value : null)),
    options: z.array(optionInputSchema).max(6).default([]),
    correctIndex: z.coerce.number().int().min(0).max(5).optional(),
    acceptedAnswers: z.array(z.string().trim().min(1).max(100)).max(10).default([]),
    /** `label|synonym|synonym` entries for concept-based short-answer grading. */
    keyConcepts: z.array(z.string().trim().min(1).max(300)).max(10).default([]),
  })
  .superRefine((value, ctx) => {
    if (value.type === "FILL_BLANK") {
      if (!hasBlankMarker(value.prompt)) {
        ctx.addIssue({
          code: "custom",
          path: ["prompt"],
          message: "در متن سؤال جای خالی حداقل سه زیرخط (___) بگذار.",
        });
      }
      if (value.acceptedAnswers.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["acceptedAnswers"],
          message: "برای سؤال جای خالی حداقل یک پاسخ پذیرفته‌شده لازم است.",
        });
      }
      return;
    }

    if (value.type === "SHORT_TEXT") {
      if (value.acceptedAnswers.length === 0 && value.keyConcepts.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["acceptedAnswers"],
          message:
            "برای توضیح کوتاه یا پاسخ‌های پذیرفته‌شده یا مفاهیم کلیدی لازم است.",
        });
      }
      if (value.keyConcepts.length > 0) {
        const parsed = parseKeyConcepts(value.keyConcepts);
        if (
          parsed.length !== value.keyConcepts.length ||
          parsed.some((concept) =>
            concept.synonyms.every(
              (synonym) => normalizeAnswer(synonym).length < 2,
            ),
          )
        ) {
          ctx.addIssue({
            code: "custom",
            path: ["keyConcepts"],
            message: "هر مفهوم کلیدی باید دست‌کم یک معادل دوحرفی یا بیشتر داشته باشد.",
          });
        }
      }
      return;
    }

    if (value.options.length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "هر سؤال باید حداقل دو گزینه داشته باشد.",
      });
    }

    if (
      value.correctIndex === undefined ||
      value.correctIndex >= value.options.length
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["correctIndex"],
        message: "گزینهٔ درست را انتخاب کن.",
      });
    }

    if (value.type === "TRUE_FALSE" && value.options.length !== 2) {
      ctx.addIssue({
        code: "custom",
        path: ["options"],
        message: "سؤال درست/نادرست باید دقیقاً دو گزینه داشته باشد.",
      });
    }
  });

export type QuestionInput = z.infer<typeof questionInputSchema>;

export type NormalisedQuestion = {
  type: QuestionInput["type"];
  prompt: string;
  explanation: string | null;
  acceptedAnswers: string[];
  keyConcepts: string[];
  options: { text: string; isCorrect: boolean; order: number }[];
};

/** Turns validated input into the row shape used by the authoring service. */
export function normaliseQuestion(input: QuestionInput): NormalisedQuestion {
  if (input.type === "FILL_BLANK" || input.type === "SHORT_TEXT") {
    return {
      type: input.type,
      prompt: input.prompt,
      explanation: input.explanation,
      acceptedAnswers: input.acceptedAnswers,
      keyConcepts: input.keyConcepts,
      options: [],
    };
  }

  return {
    type: input.type,
    prompt: input.prompt,
    explanation: input.explanation,
    acceptedAnswers: [],
    keyConcepts: [],
    options: input.options.map((option, index) => ({
      text: option.text,
      isCorrect: index === input.correctIndex,
      order: index + 1,
    })),
  };
}

/** A generated question proposal shown to the teacher before it is saved. */
export const aiDraftQuestionSchema = z
  .object({
    type: z.enum(["SINGLE_CHOICE", "TRUE_FALSE"]),
    prompt: z.string().trim().min(5).max(500),
    explanation: z.string().trim().max(1000).default(""),
    options: z
      .array(
        z.object({
          text: z.string().trim().min(1).max(300),
          isCorrect: z.boolean(),
        }),
      )
      .min(2)
      .max(4),
  })
  .refine(
    (question) => question.options.filter((option) => option.isCorrect).length === 1,
    { message: "پیش‌نویس باید دقیقاً یک گزینهٔ درست داشته باشد.", path: ["options"] },
  )
  .refine(
    (question) => question.type !== "TRUE_FALSE" || question.options.length === 2,
    { message: "پیش‌نویس درست/نادرست باید دو گزینه داشته باشد.", path: ["options"] },
  );

export type AiDraftQuestion = z.infer<typeof aiDraftQuestionSchema>;

export const aiDraftQuestionsSchema = z
  .array(aiDraftQuestionSchema)
  .min(1, "هیچ سؤالی برای ذخیره تولید نشد.")
  .max(10);

export const reviewNoteSchema = z
  .string()
  .trim()
  .min(3, "یادداشت بازبینی حداقل ۳ نویسه است.")
  .max(500, "یادداشت بازبینی حداکثر ۵۰۰ نویسه است.");

export const moderationDecisionSchema = z.object({
  courseId: z.string().trim().min(1).max(64),
  note: z.string().trim().max(500).optional(),
});
