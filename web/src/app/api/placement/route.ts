import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { placementActionSchema } from "@/domain/validation/placement";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import {
  answerPlacementQuestion,
  completePlacement,
  PlacementError,
  restartPlacement,
  skipPlacementQuestion,
  startPlacement,
} from "@/server/services/placement";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 8 * 1024;
const PLACEMENT_LIMIT = { limit: 60, windowMs: 60_000 };

// Per process; see docs/architecture.md for the multi-instance limitation.
const placementLimiter = createRateLimitStore();

export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.json(
      { error: "برای شرکت در تعیین سطح باید وارد شوی." },
      { status: 401 },
    );
  }

  const limited = consumeRateLimit(placementLimiter, userId, PLACEMENT_LIMIT);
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

  const parsed = placementActionSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "درخواست تعیین سطح معتبر نیست.",
      },
      { status: 400 },
    );
  }

  try {
    const action = parsed.data;

    switch (action.action) {
      case "start":
        return NextResponse.json(await startPlacement(userId), {
          status: 200,
          headers: { "Cache-Control": "no-store" },
        });
      case "answer":
        return NextResponse.json(
          await answerPlacementQuestion({
            userId,
            questionId: action.questionId,
            optionId: action.optionId,
          }),
          { status: 200, headers: { "Cache-Control": "no-store" } },
        );
      case "skip":
        return NextResponse.json(
          await skipPlacementQuestion({
            userId,
            questionId: action.questionId,
          }),
          { status: 200, headers: { "Cache-Control": "no-store" } },
        );
      case "complete":
        return NextResponse.json(await completePlacement(userId), {
          status: 200,
          headers: { "Cache-Control": "no-store" },
        });
      case "restart":
        return NextResponse.json(await restartPlacement(userId), {
          status: 200,
          headers: { "Cache-Control": "no-store" },
        });
    }
  } catch (error) {
    if (error instanceof PlacementError) {
      const status =
        error.code === "not_found" ? 404 : error.code === "forbidden" ? 403 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }

    console.error("[placement] unexpected failure", error);
    return NextResponse.json(
      { error: "تعیین سطح با خطا مواجه شد. دوباره تلاش کن." },
      { status: 500 },
    );
  }

  return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 400 });
}
