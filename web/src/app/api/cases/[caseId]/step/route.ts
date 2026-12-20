import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { submitCaseStepSchema } from "@/domain/validation/cases";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { readJsonBody } from "@/server/http/json-body";
import { CaseError, submitCaseStep } from "@/server/services/cases";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 4 * 1024;
const STEP_LIMIT = { limit: 60, windowMs: 60_000 };

const limiter = createRateLimitStore();

type RouteContext = { params: Promise<{ caseId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return NextResponse.json(
      { error: "برای ادامهٔ پرونده باید وارد شوی." },
      { status: 401 },
    );
  }

  const { caseId } = await context.params;
  if (!caseId || caseId.length > 64) {
    return NextResponse.json({ error: "پرونده نامعتبر است." }, { status: 400 });
  }

  const limited = consumeRateLimit(limiter, userId, STEP_LIMIT);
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

  const parsed = submitCaseStepSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "پاسخ پرونده معتبر نیست." },
      { status: 400 },
    );
  }

  try {
    const result = await submitCaseStep({
      userId,
      caseId,
      payload:
        parsed.data.stage === "CAUSE"
          ? {
              stage: "CAUSE",
              requestId: parsed.data.requestId,
              selectedKey: parsed.data.selectedKey!,
            }
          : {
              stage: parsed.data.stage,
              requestId: parsed.data.requestId,
              optionId: parsed.data.optionId!,
            },
    });
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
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

    console.error("[cases] step failure", error);
    return NextResponse.json(
      { error: "ثبت پاسخ پرونده با خطا مواجه شد. دوباره تلاش کن." },
      { status: 500 },
    );
  }
}
