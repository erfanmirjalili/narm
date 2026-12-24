"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getArenaScenario } from "@/domain/arena/catalog";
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
 * Explicit opt-in save of one PUBLIC Arena result. Learner scenarios are
 * saved automatically when played and are not accepted here.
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
    const scenario = getArenaScenario(scenarioSlug);
    if (!scenario || scenario.access !== "PUBLIC") {
      throw new ArenaProfileError(
        "invalid",
        "ذخیرهٔ دستی فقط برای سناریوهای عمومی آرنا است.",
      );
    }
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
