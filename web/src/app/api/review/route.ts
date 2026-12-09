import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { reviewPayloadSchema } from "@/domain/validation/review";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { ReviewError, submitReview } from "@/server/services/review";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 32 * 1024;
const REVIEW_LIMIT = { limit: 30, windowMs: 60_000 };

// Per process; see docs/architecture.md for the multi-instance limitation.
const reviewLimiter = createRateLimitStore();

export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json(
      { error: "برای مرور باید وارد شوی." },
      { status: 401 },
    );
  }

  const limited = consumeRateLimit(reviewLimiter, userId, REVIEW_LIMIT);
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

  const parsed = reviewPayloadSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "درخواست مرور معتبر نیست.",
      },
      { status: 400 },
    );
  }

  try {
    const result = await submitReview({ userId, payload: parsed.data });

    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof ReviewError) {
      const status =
        error.code === "not_found" ? 404 : error.code === "forbidden" ? 403 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }

    console.error("[review] unexpected failure", error);
    return NextResponse.json(
      { error: "مرور با خطا مواجه شد. دوباره تلاش کن." },
      { status: 500 },
    );
  }
}
