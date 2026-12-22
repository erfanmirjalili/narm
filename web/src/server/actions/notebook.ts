"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { requireUser } from "@/server/auth/guards";
import { field, redirectActionError } from "@/server/actions/shared";
import { NotebookError, savePersonalRule } from "@/server/services/notebook";

// Per process; writing a rule is small but still creates/updates a row.
const ruleLimiter = createRateLimitStore();
const RULE_LIMIT = { limit: 20, windowMs: 60_000 };

export async function savePersonalRuleAction(formData: FormData): Promise<void> {
  const user = await requireUser("/notebook");

  const limited = consumeRateLimit(ruleLimiter, user.id, RULE_LIMIT);
  if (!limited.allowed) {
    redirect(
      `/notebook?error=${encodeURIComponent("تعداد ذخیره‌ها زیاد است. کمی بعد دوباره تلاش کن.")}`,
    );
  }

  try {
    await savePersonalRule(
      user.id,
      field(formData, "questionId"),
      field(formData, "text"),
    );
  } catch (error) {
    redirectActionError("/notebook", NotebookError, error);
  }

  revalidatePath("/notebook");
  redirect("/notebook?ok=saved");
}
