import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { checkAnswerPayloadSchema } from "@/domain/validation/attempt";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { readJsonBody } from "@/server/http/json-body";
import {
  AttemptError,
  checkQuestionAnswer,
} from "@/server/services/attempts";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 16 * 1024;
// One check per question (plus retries); 180/min leaves room for the e2e
// suite while still stopping scripted enumeration.
const CHECK_LIMIT = { limit: 180, windowMs: 60_000 };

const checkLimiter = createRateLimitStore();

type RouteContext = { params: Promise<{ lessonId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json(
      { error: "برای بررسی پاسخ باید وارد شوی." },
      { status: 401 },
    );
  }

  const { lessonId } = await context.params;
  if (!lessonId || lessonId.length > 64) {
    return NextResponse.json({ error: "درس نامعتبر است." }, { status: 400 });
  }

  const limited = consumeRateLimit(checkLimiter, userId, CHECK_LIMIT);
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

  const parsed = checkAnswerPayloadSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "پاسخ ارسالی برای بررسی معتبر نیست.",
      },
      { status: 400 },
    );
  }

  try {
    const result = await checkQuestionAnswer({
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
    console.error("[attempt-check] unexpected failure", error);
    return NextResponse.json(
      { error: "بررسی پاسخ با خطا مواجه شد. دوباره تلاش کن." },
      { status: 500 },
    );
  }
}
