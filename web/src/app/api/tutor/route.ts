import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { askTutor, TutorError } from "@/server/services/tutor";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16 * 1024;
const TUTOR_LIMIT = { limit: 20, windowMs: 60_000 };

// Per process; see docs/architecture.md for the multi-instance limitation.
const tutorLimiter = createRateLimitStore();

export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json(
      { error: "برای پرسیدن از Tutor باید وارد شوی." },
      { status: 401 },
    );
  }

  const limited = consumeRateLimit(tutorLimiter, userId, TUTOR_LIMIT);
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
    return NextResponse.json({ error: "بدنهٔ درخواست معتبر نیست." }, { status: 400 });
  }

  try {
    const result = await askTutor(json, { userId });

    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof TutorError) {
      const status =
        error.code === "not_found"
          ? 404
          : error.code === "forbidden"
            ? 403
            : error.code === "throttled"
              ? 429
              : 400;
      return NextResponse.json({ error: error.message }, { status });
    }

    // Even an unexpected failure must not break the lesson page: the client
    // shows the message and the learner can keep studying.
    console.error("[tutor] unexpected failure", error);
    return NextResponse.json(
      { error: "Tutor در دسترس نیست. توضیح ذخیره‌شدهٔ سؤال را ببین و بعداً دوباره تلاش کن." },
      { status: 500 },
    );
  }
}
