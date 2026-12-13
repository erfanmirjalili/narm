import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { readJsonBody } from "@/server/http/json-body";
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

  const body = await readJsonBody(request, MAX_BODY_BYTES);
  if (!body.ok) {
    return NextResponse.json({ error: body.error }, { status: body.status });
  }

  try {
    const result = await askTutor(body.value, { userId });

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
