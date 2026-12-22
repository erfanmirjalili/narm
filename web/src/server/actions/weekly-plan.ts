"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { requireUser } from "@/server/auth/guards";
import { field } from "@/server/actions/shared";
import {
  WeeklyPlanError,
  setWeeklyPlan,
} from "@/server/services/weekly-plan";

const planLimiter = createRateLimitStore();
const PLAN_LIMIT = { limit: 20, windowMs: 60_000 };

const RETURN_PATHS = new Set(["/dashboard", "/recap"]);

function safeReturnPath(raw: string): string {
  return RETURN_PATHS.has(raw) ? raw : "/dashboard";
}

function redirectWithError(path: string, message: string): never {
  redirect(`${path}?error=${encodeURIComponent(message)}#weekly-plan`);
}

export async function setWeeklyPlanAction(formData: FormData): Promise<void> {
  const user = await requireUser("/dashboard");
  const path = safeReturnPath(field(formData, "returnTo"));

  const limited = consumeRateLimit(planLimiter, user.id, PLAN_LIMIT);
  if (!limited.allowed) {
    redirectWithError(path, "تعداد تغییرها زیاد است. کمی بعد دوباره تلاش کن.");
  }

  const rawTarget = field(formData, "target").trim();
  const target = Number(rawTarget);

  try {
    await setWeeklyPlan(user.id, target, new Date(), user.timeZone);
  } catch (error) {
    if (error instanceof WeeklyPlanError) redirectWithError(path, error.message);
    redirectWithError(path, "ثبت هدف هفته انجام نشد. دوباره تلاش کن.");
  }

  revalidatePath("/dashboard");
  revalidatePath("/recap");
  redirect(`${path}?ok=plan#weekly-plan`);
}
