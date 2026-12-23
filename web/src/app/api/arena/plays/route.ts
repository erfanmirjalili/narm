import { NextResponse } from "next/server";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { recordArenaPlaySchema } from "@/domain/validation/arena";
import { isFeatureEnabled } from "@/lib/features";
import { clientAddress } from "@/server/auth/login-throttle";
import { readJsonBody } from "@/server/http/json-body";
import {
  ArenaAggregateError,
  arenaFingerprint,
  recordArenaPlay,
} from "@/server/services/arena-aggregate";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 1024;
const LIMIT = { limit: 30, windowMs: 10 * 60 * 1000 };
const limiter = createRateLimitStore();

/**
 * Anonymous weekly Arena score report. No account is required, nothing is
 * linked to a learner, and the engine re-validates the result code before
 * writing an aggregate row. Duplicate reports from the same browser are
 * ignored through a hashed fingerprint and a unique database constraint.
 */
export async function POST(request: Request) {
  if (!isFeatureEnabled("arena")) {
    return NextResponse.json(
      { error: "آرنا در دسترس نیست." },
      { status: 404, headers: { "Cache-Control": "no-store" } },
    );
  }

  const ip = await clientAddress();
  const limited = consumeRateLimit(limiter, `arena-play:${ip}`, LIMIT);
  if (!limited.allowed) {
    return NextResponse.json(
      { error: "تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کن." },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.ceil(limited.retryAfterMs / 1000)),
        },
      },
    );
  }

  const body = await readJsonBody(request, MAX_BODY_BYTES);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  const parsed = recordArenaPlaySchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "نتیجهٔ ارسالی معتبر نیست." },
      { status: 400 },
    );
  }

  try {
    const result = await recordArenaPlay({
      scenarioSlug: parsed.data.scenarioSlug,
      code: parsed.data.code,
      fingerprint: arenaFingerprint(
        `${ip}|${request.headers.get("user-agent") ?? ""}`,
      ),
    });
    return NextResponse.json(
      { ok: true, weekKey: result.weekKey, recorded: result.recorded },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof ArenaAggregateError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("[arena-aggregate] record failure", error);
    return NextResponse.json(
      { error: "ثبت نتیجه با خطا مواجه شد." },
      { status: 500 },
    );
  }
}
