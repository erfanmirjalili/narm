import { NextResponse } from "next/server";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { saveArenaAttemptSchema } from "@/domain/validation/arena";
import { getArenaScenario } from "@/domain/arena/catalog";
import { isFeatureEnabled } from "@/lib/features";
import { getCurrentUser } from "@/server/auth/guards";
import { readJsonBody } from "@/server/http/json-body";
import { getArenaScenarioAccess } from "@/server/services/arena-access";
import {
  ArenaProfileError,
  saveArenaResult,
} from "@/server/services/arena-profile";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 1024;
const LIMIT = { limit: 30, windowMs: 10 * 60 * 1000 };
const limiter = createRateLimitStore();

/**
 * Auto-save of a completed learner Arena scenario. The account comes from the
 * session, the scenario must be a learner scenario, its required lessons must
 * be completed server-side, and the engine re-validates the result code before
 * writing a `SavedArenaResult` row. Never touches XP, streaks, pets or quests.
 */
export async function POST(request: Request) {
  if (!isFeatureEnabled("arena")) {
    return NextResponse.json(
      { error: "آرنا در دسترس نیست." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "برای ذخیرهٔ نتیجه وارد حساب کاربری شو." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  const limited = consumeRateLimit(limiter, `arena-attempt:${user.id}`, LIMIT);
  if (!limited.allowed) {
    return NextResponse.json(
      { error: "تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کن." },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil(limited.retryAfterMs / 1000)),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const body = await readJsonBody(request, MAX_BODY_BYTES);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  const parsed = saveArenaAttemptSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "نتیجهٔ ارسالی معتبر نیست." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  const scenario = getArenaScenario(parsed.data.scenarioSlug);
  if (!scenario) {
    return NextResponse.json(
      { error: "سناریو یا کد نتیجهٔ آرنا معتبر نیست." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (scenario.access !== "LEARNER") {
    return NextResponse.json(
      { error: "ذخیرهٔ خودکار فقط برای سناریوهای یادگیرنده است." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const access = await getArenaScenarioAccess(user.id, scenario);
    if (!access.unlocked) {
      return NextResponse.json(
        {
          error: "برای ثبت نتیجه ابتدا درس‌های پیش‌نیاز این سناریو را کامل کن.",
          remainingLessons: access.remainingLessons.length,
        },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }

    const outcome = await saveArenaResult(
      user.id,
      scenario.slug,
      parsed.data.code,
    );
    return NextResponse.json(
      {
        ok: true,
        saved: outcome.saved,
        duplicate: outcome.duplicate,
        scenarioSlug: outcome.scenarioSlug,
        code: outcome.code,
        score: outcome.score,
        profileKey: outcome.profileKey,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof ArenaProfileError) {
      return NextResponse.json(
        { error: error.message },
        { status: 400, headers: { "Cache-Control": "no-store" } },
      );
    }
    console.error("[arena-attempts] save failure", error);
    return NextResponse.json(
      { error: "ذخیرهٔ نتیجه با خطا مواجه شد." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
