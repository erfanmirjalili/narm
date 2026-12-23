import { z } from "zod";
import { RATING_MAX, RATING_MIN } from "@/domain/content/rating";
import { SEARCH_QUERY_MAX_LENGTH } from "@/domain/content/search";

export const REPORT_REASONS = [
  "INAPPROPRIATE",
  "MISLEADING",
  "SPAM",
  "OTHER",
] as const;
export type ReportReasonInput = (typeof REPORT_REASONS)[number];

export const REPORT_REASON_LABELS: Record<ReportReasonInput, string> = {
  INAPPROPRIATE: "محتوای نامناسب یا آزاردهنده",
  MISLEADING: "اطلاعات نادرست یا گمراه‌کننده",
  SPAM: "تبلیغات یا محتوای تکراری",
  OTHER: "موضوع دیگر",
};

export const REPORT_STATUSES = ["OPEN", "RESOLVED", "DISMISSED"] as const;
export type ReportStatusInput = (typeof REPORT_STATUSES)[number];

export const REPORT_STATUS_LABELS: Record<ReportStatusInput, string> = {
  OPEN: "در انتظار بررسی",
  RESOLVED: "رسیدگی‌شده",
  DISMISSED: "ردشده",
};

export const REPORT_TARGET_LABELS = {
  COURSE: "دوره",
  LESSON: "درس",
} as const;

export const REPORT_RESOLUTION_STATUSES = ["RESOLVED", "DISMISSED"] as const;
export const REPORT_NOTE_MAX_LENGTH = 500;

export const reportInputSchema = z
  .object({
    targetType: z.enum(["COURSE", "LESSON"], {
      message: "نوع محتوای گزارش‌شده معتبر نیست.",
    }),
    courseSlug: z
      .string()
      .trim()
      .min(1, "شناسهٔ دوره معتبر نیست.")
      .max(120, "شناسهٔ دوره بیش از حد بلند است."),
    lessonSlug: z
      .string()
      .trim()
      .max(120, "شناسهٔ درس بیش از حد بلند است.")
      .optional()
      .default(""),
    reason: z.enum(REPORT_REASONS, {
      message: "دلیل گزارش را انتخاب کن.",
    }),
    note: z
      .string()
      .trim()
      .max(
        REPORT_NOTE_MAX_LENGTH,
        "توضیح گزارش نباید بیش از ۵۰۰ نویسه باشد.",
      )
      .optional()
      .default(""),
  })
  .superRefine((value, context) => {
    if (value.targetType === "LESSON" && value.lessonSlug.length === 0) {
      context.addIssue({
        code: "custom",
        path: ["lessonSlug"],
        message: "شناسهٔ درس معتبر نیست.",
      });
    }
  });

export const reportResolutionSchema = z.object({
  reportId: z
    .string()
    .trim()
    .min(1, "شناسهٔ گزارش معتبر نیست.")
    .max(64, "شناسهٔ گزارش معتبر نیست."),
  status: z.enum(REPORT_RESOLUTION_STATUSES, {
    message: "وضعیت رسیدگی معتبر نیست.",
  }),
  note: z
    .string()
    .trim()
    .max(
      REPORT_NOTE_MAX_LENGTH,
      "توضیح رسیدگی نباید بیش از ۵۰۰ نویسه باشد.",
    )
    .optional()
    .default(""),
});

export const courseRatingInputSchema = z.object({
  courseSlug: z
    .string()
    .trim()
    .min(1, "شناسهٔ دوره معتبر نیست.")
    .max(120, "شناسهٔ دوره بیش از حد بلند است."),
  value: z.coerce
    .number({ message: "امتیاز را انتخاب کن." })
    .int("امتیاز باید عدد صحیح باشد.")
    .min(RATING_MIN, "امتیاز باید بین ۱ تا ۵ باشد.")
    .max(RATING_MAX, "امتیاز باید بین ۱ تا ۵ باشد."),
});

export const searchQuerySchema = z
  .string()
  .trim()
  .max(
    SEARCH_QUERY_MAX_LENGTH,
    "عبارت جست‌وجو نباید بیش از ۸۰ نویسه باشد.",
  );

export type ReportInput = z.infer<typeof reportInputSchema>;
export type ReportResolutionInput = z.infer<typeof reportResolutionSchema>;
export type CourseRatingInput = z.infer<typeof courseRatingInputSchema>;
