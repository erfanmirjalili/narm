import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { createCaseSchema } from "@/domain/validation/cases";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { readJsonBody } from "@/server/http/json-body";
import { CaseError, createCase } from "@/server/services/cases";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4 * 1024;
const CASE_LIMIT = { limit: 30, windowMs: 60_000 };

const limiter = createRateLimitStore();

export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json(
      { error: "برای ساختن پرونده باید وارد شوی." },
      { status: 401 },
    );
  }

  const limited = consumeRateLimit(limiter, userId, CASE_LIMIT);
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

  const parsed = createCaseSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "درخواست پرونده معتبر نیست." },
      { status: 400 },
    );
  }

  try {
    const detail = await createCase({
      userId,
      questionId: parsed.data.questionId,
    });
    return NextResponse.json(
      { caseId: detail.id, caseDetail: detail },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof CaseError) {
      const status =
        error.code === "disabled" || error.code === "not_found"
          ? 404
          : error.code === "forbidden"
            ? 403
            : error.code === "conflict"
              ? 409
              : 400;
      return NextResponse.json({ error: error.message }, { status });
    }

    console.error("[cases] create failure", error);
    return NextResponse.json(
      { error: "ساختن پرونده با خطا مواجه شد. دوباره تلاش کن." },
      { status: 500 },
    );
  }
}
