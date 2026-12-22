"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { requireUser } from "@/server/auth/guards";
import { field, redirectActionError } from "@/server/actions/shared";
import {
  StudyPactError,
  acceptStudyPact,
  setStudyPact,
} from "@/server/services/study-pact";

const pactLimiter = createRateLimitStore();
const PACT_LIMIT = { limit: 20, windowMs: 60_000 };

export async function setStudyPactAction(formData: FormData): Promise<void> {
  const user = await requireUser("/friends");

  const limited = consumeRateLimit(pactLimiter, user.id, PACT_LIMIT);
  if (!limited.allowed) {
    redirect(
      `/friends?error=${encodeURIComponent("تعداد تغییرها زیاد است. کمی بعد دوباره تلاش کن.")}`,
    );
  }

  let outcome: "created" | "updated" | "unchanged";
  try {
    const result = await setStudyPact(
      user.id,
      field(formData, "friendId"),
      Number(field(formData, "target").trim()),
      new Date(),
      user.timeZone,
    );
    outcome = result.outcome;
  } catch (error) {
    redirectActionError("/friends", StudyPactError, error);
  }

  revalidatePath("/friends");
  redirect(`/friends?ok=pact-${outcome}`);
}

export async function acceptStudyPactAction(formData: FormData): Promise<void> {
  const user = await requireUser("/friends");

  const limited = consumeRateLimit(pactLimiter, user.id, PACT_LIMIT);
  if (!limited.allowed) {
    redirect(
      `/friends?error=${encodeURIComponent("تعداد تغییرها زیاد است. کمی بعد دوباره تلاش کن.")}`,
    );
  }

  let duplicate: boolean;
  try {
    const result = await acceptStudyPact(
      user.id,
      field(formData, "pactId"),
      new Date(),
      user.timeZone,
    );
    duplicate = result.duplicate;
  } catch (error) {
    redirectActionError("/friends", StudyPactError, error);
  }

  revalidatePath("/friends");
  redirect(`/friends?ok=${duplicate ? "pact-already-accepted" : "pact-accepted"}`);
}
