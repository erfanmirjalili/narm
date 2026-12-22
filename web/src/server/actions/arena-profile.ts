"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { arenaResultPath } from "@/domain/arena/engine";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { requireUser } from "@/server/auth/guards";
import { field } from "@/server/actions/shared";
import {
  ArenaProfileError,
  saveArenaResult,
} from "@/server/services/arena-profile";

const saveLimiter = createRateLimitStore();
const SAVE_LIMIT = { limit: 20, windowMs: 60_000 };

/**
 * Explicit opt-in save of one Arena result. Nothing is saved automatically:
 * only this action writes a `SavedArenaResult` row for the signed-in learner.
 */
export async function saveArenaResultAction(formData: FormData): Promise<void> {
  const user = await requireUser("/arena");

  const limited = consumeRateLimit(saveLimiter, user.id, SAVE_LIMIT);
  if (!limited.allowed) {
    redirect(
      `/arena?error=${encodeURIComponent("تعداد ذخیره‌ها زیاد است. کمی بعد دوباره تلاش کن.")}`,
    );
  }

  const scenarioSlug = field(formData, "scenarioSlug").trim();
  const code = field(formData, "code").trim();

  let savedPath: string;
  try {
    const outcome = await saveArenaResult(user.id, scenarioSlug, code);
    savedPath = arenaResultPath(outcome.scenarioSlug, outcome.code);
  } catch (error) {
    const message =
      error instanceof ArenaProfileError
        ? error.message
        : "ذخیرهٔ نتیجه انجام نشد. دوباره تلاش کن.";
    redirect(`/arena?error=${encodeURIComponent(message)}`);
  }

  revalidatePath(savedPath);
  revalidatePath("/arena/profile");
  redirect(`${savedPath}?saved=1`);
}
