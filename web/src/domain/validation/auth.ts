import { z } from "zod";
import { isPasswordResetToken } from "@/domain/auth/password-reset";

const emailField = z
  .string()
  .trim()
  .max(254, "ایمیل بیش از حد بلند است.")
  .email("ایمیل معتبر نیست.")
  .transform((value) => value.toLowerCase());

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "نام باید حداقل ۲ حرف باشد.")
    .max(60, "نام بیش از حد بلند است."),
  email: emailField,
  password: z
    .string()
    .min(8, "رمز عبور باید حداقل ۸ کاراکتر باشد.")
    .max(72, "رمز عبور نباید بیش از ۷۲ کاراکتر باشد."),
});

export const loginSchema = z.object({
  email: emailField,
  password: z.string().min(1, "رمز عبور را وارد کن.").max(72),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: emailField,
});

export const resetPasswordSchema = z
  .object({
    token: z
      .string()
      .trim()
      .refine(isPasswordResetToken, "این لینک بازیابی معتبر نیست."),
    password: z
      .string()
      .min(8, "رمز عبور جدید باید حداقل ۸ کاراکتر باشد.")
      .max(72, "رمز عبور جدید نباید بیش از ۷۲ کاراکتر باشد."),
    confirmPassword: z
      .string()
      .min(1, "تکرار رمز جدید را وارد کن.")
      .max(72, "تکرار رمز عبور نباید بیش از ۷۲ کاراکتر باشد."),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "تکرار رمز جدید با رمز یکسان نیست.",
  });

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
