import { z } from "zod";
import { submittedAnswerSchema } from "./attempt";
import { REVIEW_MAX_QUESTIONS, REVIEW_MIN_QUESTIONS } from "@/domain/review";

const idField = z.string().trim().min(1).max(64);

export const reviewPayloadSchema = z
  .object({
    idempotencyKey: z
      .string()
      .trim()
      .min(8, "کلید درخواست نامعتبر است.")
      .max(100)
      .regex(/^[A-Za-z0-9_-]+$/, "کلید درخواست نامعتبر است."),
    /** The exact set that was served on the review page. */
    questionIds: z
      .array(idField)
      .min(REVIEW_MIN_QUESTIONS, "حداقل سه سؤال برای مرور لازم است.")
      .max(REVIEW_MAX_QUESTIONS, "تعداد سؤال‌های مرور بیش از حد مجاز است."),
    answers: z
      .array(submittedAnswerSchema)
      .min(REVIEW_MIN_QUESTIONS, "به پاسخ همهٔ سؤال‌ها نیاز است.")
      .max(REVIEW_MAX_QUESTIONS, "تعداد پاسخ‌ها بیش از حد مجاز است."),
  })
  .superRefine((payload, ctx) => {
    const questionIds = new Set<string>();
    for (const questionId of payload.questionIds) {
      if (questionIds.has(questionId)) {
        ctx.addIssue({
          code: "custom",
          path: ["questionIds"],
          message: "یک سؤال بیش از یک بار در مرور آمده است.",
        });
        return;
      }
      questionIds.add(questionId);
    }

    const answeredIds = new Set<string>();
    for (const answer of payload.answers) {
      if (!questionIds.has(answer.questionId)) {
        ctx.addIssue({
          code: "custom",
          path: ["answers"],
          message: "پاسخی برای سؤالی ارسال شده که در این مرور نیست.",
        });
        return;
      }
      if (answeredIds.has(answer.questionId)) {
        ctx.addIssue({
          code: "custom",
          path: ["answers"],
          message: "برای یک سؤال بیش از یک پاسخ ارسال شده است.",
        });
        return;
      }
      answeredIds.add(answer.questionId);
    }

    if (answeredIds.size !== questionIds.size) {
      ctx.addIssue({
        code: "custom",
        path: ["answers"],
        message: "برای همهٔ سؤال‌های مرور یک پاسخ لازم است.",
      });
    }
  });

export type ReviewPayload = z.infer<typeof reviewPayloadSchema>;
