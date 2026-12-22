import { z } from "zod";

const idField = z.string().trim().min(1).max(64);

export const submittedAnswerSchema = z
  .object({
    questionId: idField,
    optionId: idField.nullish(),
    textAnswer: z.string().trim().max(2000).nullish(),
    /** Optional self-rated confidence; never affects scoring or XP. */
    confidence: z.number().int().min(1).max(3).nullish(),
  })
  .refine(
    (answer) =>
      (answer.optionId !== null && answer.optionId !== undefined) ||
      (answer.textAnswer !== null &&
        answer.textAnswer !== undefined &&
        answer.textAnswer.length > 0),
    { message: "برای هر سؤال یک پاسخ لازم است." },
  );

export const attemptPayloadSchema = z
  .object({
    idempotencyKey: z
      .string()
      .trim()
      .min(8, "کلید درخواست نامعتبر است.")
      .max(100)
      .regex(/^[A-Za-z0-9_-]+$/, "کلید درخواست نامعتبر است."),
    /** Quiz variant the learner saw. Omitted by older clients and defaults to 1. */
    variant: z.number().int().min(1).max(20).optional(),
    answers: z
      .array(submittedAnswerSchema)
      .min(1, "حداقل به یک پاسخ نیاز است.")
      .max(100, "تعداد پاسخ‌ها بیش از حد مجاز است."),
  })
  .superRefine((payload, ctx) => {
    const seen = new Set<string>();
    for (const answer of payload.answers) {
      if (seen.has(answer.questionId)) {
        ctx.addIssue({
          code: "custom",
          path: ["answers"],
          message: "برای یک سؤال بیش از یک پاسخ ارسال شده است.",
        });
        return;
      }
      seen.add(answer.questionId);
    }
  });

export type AttemptPayload = z.infer<typeof attemptPayloadSchema>;

/** One-question-at-a-time feedback check; never persists an attempt. */
export const checkAnswerPayloadSchema = z
  .object({
    questionId: idField,
    optionId: idField.nullish(),
    textAnswer: z.string().trim().max(2000).nullish(),
    variant: z.number().int().min(1).max(20).optional(),
  })
  .refine(
    (answer) =>
      (answer.optionId !== null && answer.optionId !== undefined) ||
      (answer.textAnswer !== null &&
        answer.textAnswer !== undefined &&
        answer.textAnswer.length > 0),
    { message: "برای بررسی پاسخ، یک گزینه یا متن پاسخ لازم است." },
  );

export type CheckAnswerPayload = z.infer<typeof checkAnswerPayloadSchema>;
