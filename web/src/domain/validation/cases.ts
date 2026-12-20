import { z } from "zod";

const idField = z.string().trim().min(1).max(64);
const requestKeyField = z
  .string()
  .trim()
  .min(8, "کلید درخواست نامعتبر است.")
  .max(100)
  .regex(/^[A-Za-z0-9_-]+$/, "کلید درخواست نامعتبر است.");

export const createCaseSchema = z.object({
  questionId: idField,
});

export const caseStageSchema = z.enum(["CAUSE", "CORRECTION", "VERIFICATION"]);

export const submitCaseStepSchema = z
  .object({
    stage: caseStageSchema,
    requestId: requestKeyField,
    selectedKey: z.string().trim().min(1).max(8).optional(),
    optionId: idField.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.stage === "CAUSE") {
      if (!value.selectedKey) {
        ctx.addIssue({
          code: "custom",
          path: ["selectedKey"],
          message: "برای مرحلهٔ علت یک گزینه لازم است.",
        });
      }
      if (value.optionId) {
        ctx.addIssue({
          code: "custom",
          path: ["optionId"],
          message: "در مرحلهٔ علت فقط کلید گزینه پذیرفته می‌شود.",
        });
      }
      return;
    }

    if (!value.optionId) {
      ctx.addIssue({
        code: "custom",
        path: ["optionId"],
        message: "برای این مرحله انتخاب یک گزینه لازم است.",
      });
    }
    if (value.selectedKey) {
      ctx.addIssue({
        code: "custom",
        path: ["selectedKey"],
        message: "در این مرحله فقط شناسهٔ گزینه پذیرفته می‌شود.",
      });
    }
  });

export type CreateCasePayload = z.infer<typeof createCaseSchema>;
export type SubmitCaseStepPayload = z.infer<typeof submitCaseStepSchema>;
