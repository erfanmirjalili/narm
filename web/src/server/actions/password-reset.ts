"use server";

import { redirect } from "next/navigation";
import {
  PASSWORD_RESET_RATE_LIMIT_ERROR,
  PASSWORD_RESET_REQUEST_SUCCESS,
} from "@/domain/auth/password-reset";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
} from "@/domain/validation/auth";
import { field } from "@/server/actions/shared";
import { clientAddress } from "@/server/auth/login-throttle";
import { requestBaseUrl } from "@/server/http/base-url";
import {
  PasswordResetError,
  requestPasswordReset,
  resetPasswordWithToken,
} from "@/server/services/password-reset";

export type ForgotPasswordState = {
  error?: string;
  success?: string;
};

export type ResetPasswordState = {
  error?: string;
};

// Per process, matching the login/register limiters. See docs/architecture.md
// for the multi-instance Redis follow-up.
const requestLimiter = createRateLimitStore();
const REQUEST_EMAIL_LIMIT = { limit: 5, windowMs: 15 * 60 * 1000 };
const REQUEST_IP_LIMIT = { limit: 20, windowMs: 15 * 60 * 1000 };
const resetLimiter = createRateLimitStore();
const RESET_IP_LIMIT = { limit: 20, windowMs: 15 * 60 * 1000 };

function firstIssueMessage(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? "ورودی نامعتبر است.";
}

/**
 * Always answers with the same success copy for well-formed emails so it
 * cannot be used to discover accounts. Delivery failures are logged server-side
 * and still produce the generic response.
 */
export async function requestPasswordResetAction(
  _previousState: ForgotPasswordState,
  formData: FormData,
): Promise<ForgotPasswordState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: field(formData, "email"),
  });
  if (!parsed.success) {
    return { error: firstIssueMessage(parsed.error) };
  }

  const ip = await clientAddress();
  const emailLimited = consumeRateLimit(
    requestLimiter,
    `forgot:email:${parsed.data.email}`,
    REQUEST_EMAIL_LIMIT,
  );
  const ipLimited = consumeRateLimit(
    requestLimiter,
    `forgot:ip:${ip}`,
    REQUEST_IP_LIMIT,
  );
  if (!emailLimited.allowed || !ipLimited.allowed) {
    return { error: PASSWORD_RESET_RATE_LIMIT_ERROR };
  }

  try {
    const baseUrl = await requestBaseUrl();
    await requestPasswordReset({ email: parsed.data.email, baseUrl });
  } catch (error) {
    // Never surface delivery/configuration details to the visitor.
    console.error("[password-reset] request failed", error);
  }

  return { success: PASSWORD_RESET_REQUEST_SUCCESS };
}

export async function resetPasswordAction(
  _previousState: ResetPasswordState,
  formData: FormData,
): Promise<ResetPasswordState> {
  const parsed = resetPasswordSchema.safeParse({
    token: field(formData, "token"),
    password: field(formData, "password"),
    confirmPassword: field(formData, "confirmPassword"),
  });
  if (!parsed.success) {
    return { error: firstIssueMessage(parsed.error) };
  }

  const ip = await clientAddress();
  const limited = consumeRateLimit(resetLimiter, `reset:ip:${ip}`, RESET_IP_LIMIT);
  if (!limited.allowed) {
    return { error: PASSWORD_RESET_RATE_LIMIT_ERROR };
  }

  try {
    await resetPasswordWithToken({
      token: parsed.data.token,
      newPassword: parsed.data.password,
    });
  } catch (error) {
    if (error instanceof PasswordResetError) {
      return { error: error.message };
    }
    console.error("[password-reset] reset failed", error);
    return { error: "تغییر رمز انجام نشد. کمی بعد دوباره تلاش کن." };
  }

  redirect("/login?reset=1");
}
