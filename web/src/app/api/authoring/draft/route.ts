import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/server/auth/guards";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import {
  AuthoringError,
  generateDraftQuestions,
  saveDraftQuestions,
} from "@/server/services/authoring";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 128 * 1024;
const DRAFT_LIMIT = { limit: 10, windowMs: 60_000 };

// Per process; see docs/architecture.md for the multi-instance limitation.
const draftLimiter = createRateLimitStore();

const draftRequestSchema = z
  .object({
    lessonId: z.string().trim().min(1).max(64),
    save: z.boolean().optional(),
    questions: z.unknown().optional(),
  })
  .strict();

function statusFor(error: AuthoringError): number {
  switch (error.code) {
    case "not_found":
      return 404;
    case "forbidden":
      return 403;
    case "conflict":
      return 409;
    case "transition":
      return 409;
    default:
      return 400;
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "برای این کار باید وارد شوی." }, { status: 401 });
  }
  if (user.role !== "TEACHER" && user.role !== "ADMIN") {
    return NextResponse.json({ error: "این بخش فقط برای معلم است." }, { status: 403 });
  }

  const limited = consumeRateLimit(draftLimiter, user.id, DRAFT_LIMIT);
  if (!limited.allowed) {
    return NextResponse.json(
      { error: "تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کن." },
      {
        status: 429,
        headers: { "Retry-After": String(Math.ceil(limited.retryAfterMs / 1000)) },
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

  const parsed = draftRequestSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "درخواست معتبر نیست." },
      { status: 400 },
    );
  }

  const actor = { id: user.id, role: user.role };

  try {
    if (parsed.data.save) {
      const result = await saveDraftQuestions(
        actor,
        parsed.data.lessonId,
        parsed.data.questions,
      );
      return NextResponse.json(result, {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      });
    }

    const result = await generateDraftQuestions(actor, parsed.data.lessonId);
    return NextResponse.json(result, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof AuthoringError) {
      return NextResponse.json(
        { error: error.message },
        { status: statusFor(error) },
      );
    }

    console.error("[authoring] draft failure", error);
    return NextResponse.json(
      { error: "ساخت پیش‌نویس ناموفق بود. دوباره تلاش کن." },
      { status: 500 },
    );
  }
}
