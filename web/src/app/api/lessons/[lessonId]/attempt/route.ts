import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { attemptPayloadSchema } from "@/domain/validation/attempt";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { AttemptError, submitAttempt } from "@/server/services/attempts";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 64 * 1024;
const ATTEMPT_LIMIT = { limit: 30, windowMs: 60_000 };

// Per process; see docs/architecture.md for the multi-instance limitation.
const attemptLimiter = createRateLimitStore();

type RouteContext = { params: Promise<{ lessonId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json(
      { error: "برای ثبت پاسخ باید وارد شوی." },
      { status: 401 },
    );
  }

  const { lessonId } = await context.params;
  if (!lessonId || lessonId.length > 64) {
    return NextResponse.json({ error: "درس نامعتبر است." }, { status: 400 });
  }

  const limited = consumeRateLimit(attemptLimiter, userId, ATTEMPT_LIMIT);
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

  const rawBody = await request.text();
  if (rawBody.length > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "حجم درخواست بیش از حد مجاز است." },
      { status: 413 },
    );
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      { error: "بدنهٔ درخواست معتبر نیست." },
      { status: 400 },
    );
  }

  const parsed = attemptPayloadSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "پاسخ‌های ارسالی معتبر نیستند.",
      },
      { status: 400 },
    );
  }

  try {
    const result = await submitAttempt({
      userId,
      lessonId,
      payload: parsed.data,
    });

    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof AttemptError) {
      const status =
        error.code === "not_found" ? 404 : error.code === "forbidden" ? 403 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }

    console.error("[attempt] unexpected failure", error);
    return NextResponse.json(
      { error: "ثبت پاسخ با خطا مواجه شد. دوباره تلاش کن." },
      { status: 500 },
    );
  }
}
