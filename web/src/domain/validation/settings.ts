import { z } from "zod";
import { isQuietHour } from "@/domain/notifications/study-reminder";
import { AVATAR_KEYS, SUPPORTED_TIME_ZONES } from "@/domain/settings/options";

/**
 * Profile/settings input (S4-C). Every value comes from the form as a string,
 * so numbers are coerced and booleans are converted by the action before this
 * schema runs.
 */
export const settingsSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "نام باید حداقل ۲ حرف باشد.")
      .max(40, "نام نباید بیش از ۴۰ حرف باشد."),
    avatar: z.enum(AVATAR_KEYS),
    timeZone: z.enum(SUPPORTED_TIME_ZONES),
    soundEnabled: z.boolean(),
    petMuted: z.boolean(),
    quietHoursStart: z.coerce
      .number()
      .int("ساعت شروع باید عدد صحیح باشد.")
      .min(0, "ساعت باید بین ۰ تا ۲۳ باشد.")
      .max(23, "ساعت باید بین ۰ تا ۲۳ باشد."),
    quietHoursEnd: z.coerce
      .number()
      .int("ساعت پایان باید عدد صحیح باشد.")
      .min(0, "ساعت باید بین ۰ تا ۲۳ باشد.")
      .max(23, "ساعت باید بین ۰ تا ۲۳ باشد."),
    studyReminderEnabled: z.boolean(),
    studyReminderHour: z.coerce
      .number()
      .int("ساعت یادآور باید عدد صحیح باشد.")
      .min(0, "ساعت یادآور باید بین ۰ تا ۲۳ باشد.")
      .max(23, "ساعت یادآور باید بین ۰ تا ۲۳ باشد."),
  })
  .refine((value) => value.quietHoursStart !== value.quietHoursEnd, {
    path: ["quietHoursEnd"],
    message: "ساعت شروع و پایان ساعات آرام نباید یکی باشد.",
  })
  .refine(
    (value) =>
      !value.studyReminderEnabled ||
      !isQuietHour(
        value.studyReminderHour,
        value.quietHoursStart,
        value.quietHoursEnd,
      ),
    {
      path: ["studyReminderHour"],
      message:
        "ساعت یادآور نباید در ساعات آرام باشد؛ ساعت دیگری انتخاب کن یا بازهٔ ساعات آرام را تغییر بده.",
    },
  );

export type SettingsInput = z.infer<typeof settingsSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, "رمز فعلی را وارد کن.")
      .max(72, "رمز عبور نباید بیش از ۷۲ کاراکتر باشد."),
    newPassword: z
      .string()
      .min(8, "رمز عبور جدید باید حداقل ۸ کاراکتر باشد.")
      .max(72, "رمز عبور جدید نباید بیش از ۷۲ کاراکتر باشد."),
    confirmPassword: z
      .string()
      .min(1, "تکرار رمز جدید را وارد کن.")
      .max(72, "تکرار رمز عبور نباید بیش از ۷۲ کاراکتر باشد."),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "تکرار رمز جدید با رمز یکسان نیست.",
  })
  .refine((value) => value.newPassword !== value.currentPassword, {
    path: ["newPassword"],
    message: "رمز جدید نباید با رمز فعلی یکی باشد.",
  });

export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
