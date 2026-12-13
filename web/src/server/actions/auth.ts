"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { signIn, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { loginSchema, registerSchema } from "@/domain/validation/auth";
import { checkThrottle } from "@/domain/throttle";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { hashPassword } from "@/server/auth/password";
import {
  clientAddress,
  loginThrottle,
  loginThrottleKey,
} from "@/server/auth/login-throttle";
import { safeReturnTo } from "@/server/auth/redirects";

export type AuthFormState = {
  error?: string;
};

const GENERIC_LOGIN_ERROR = "ایمیل یا رمز عبور اشتباه است.";

// Per process; see docs/architecture.md for the multi-instance limitation.
// 30 per 10 minutes leaves room for the e2e suite (same loopback address)
// while still stopping automated bulk signup.
const registerLimiter = createRateLimitStore();
const REGISTER_LIMIT = { limit: 30, windowMs: 10 * 60 * 1000 };

function firstIssueMessage(error: { issues: { message: string }[] }): string {
  return error.issues[0]?.message ?? "ورودی نامعتبر است.";
}

export async function registerAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: firstIssueMessage(parsed.error) };
  }

  const confirmPassword = formData.get("confirmPassword");
  if (typeof confirmPassword !== "string" || confirmPassword !== parsed.data.password) {
    return { error: "تکرار رمز عبور با رمز یکسان نیست." };
  }

  // Hashing is intentionally expensive (bcrypt cost 12), so cap signup
  // attempts before touching it.
  const ip = await clientAddress();
  const limited = consumeRateLimit(registerLimiter, `register:${ip}`, REGISTER_LIMIT);
  if (!limited.allowed) {
    return {
      error: "تعداد ثبت‌نام‌ها از این اتصال زیاد است. کمی بعد دوباره تلاش کن.",
    };
  }

  try {
    const passwordHash = await hashPassword(parsed.data.password);

    await prisma.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash,
        role: "LEARNER",
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: "این ایمیل قبلاً ثبت شده است." };
    }
    throw error;
  }

  const next = safeReturnTo(
    typeof formData.get("next") === "string"
      ? (formData.get("next") as string)
      : null,
  );

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: next,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      redirect("/login?registered=1");
    }
    throw error;
  }

  return {};
}

export async function loginAction(
  _previousState: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: firstIssueMessage(parsed.error) };
  }

  const throttleKey = await loginThrottleKey(parsed.data.email);
  const throttle = checkThrottle(loginThrottle, throttleKey);
  if (throttle.blocked) {
    const minutes = Math.max(1, Math.ceil(throttle.retryAfterMs / 60_000));
    return {
      error: `تلاش‌های ناموفق زیاد بود. حدود ${minutes} دقیقه دیگر دوباره تلاش کن.`,
    };
  }

  const next = safeReturnTo(
    typeof formData.get("next") === "string"
      ? (formData.get("next") as string)
      : null,
  );

  try {
    await signIn("credentials", {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: next,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: GENERIC_LOGIN_ERROR };
    }
    throw error;
  }

  return {};
}

export async function logoutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}
