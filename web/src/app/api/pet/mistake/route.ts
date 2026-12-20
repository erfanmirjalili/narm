import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { submitPetMistakeSchema } from "@/domain/validation/pet-mistakes";
import { readJsonBody } from "@/server/http/json-body";
import {
  PetMistakeError,
  answerDailyPetMistake,
} from "@/server/services/pet-mistakes";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 2 * 1024;
const LIMIT = { limit: 20, windowMs: 60_000 };
const limiter = createRateLimitStore();

export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json(
      { error: "برای پاسخ به اشتباه روزانه باید وارد شوی." },
      { status: 401 },
    );
  }

  const limited = consumeRateLimit(limiter, userId, LIMIT);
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

  const parsed = submitPetMistakeSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "پاسخ ارسالی معتبر نیست." },
      { status: 400 },
    );
  }

  try {
    const view = await answerDailyPetMistake({
      userId,
      mistakeId: parsed.data.mistakeId,
      optionId: parsed.data.optionId,
    });
    return NextResponse.json(
      { view },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof PetMistakeError) {
      const status =
        error.code === "disabled" || error.code === "not_found"
          ? 404
          : error.code === "conflict"
            ? 409
            : 400;
      return NextResponse.json({ error: error.message }, { status });
    }
    console.error("[pet-mistake] answer failure", error);
    return NextResponse.json(
      { error: "ثبت پاسخ با خطا مواجه شد. دوباره تلاش کن." },
      { status: 500 },
    );
  }
}
