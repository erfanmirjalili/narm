import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { configuredAppUrl } from "@/server/http/base-url";
import { runDueStudyReminders } from "@/server/services/study-reminders";

export const dynamic = "force-dynamic";

function authorized(request: Request, secret: string): boolean {
  const header = request.headers.get("authorization") ?? "";
  const supplied = header.startsWith("Bearer ")
    ? header.slice("Bearer ".length).trim()
    : "";
  const expected = Buffer.from(secret, "utf8");
  const received = Buffer.from(supplied, "utf8");
  return (
    expected.length === received.length && timingSafeEqual(expected, received)
  );
}

async function handle(request: Request): Promise<NextResponse> {
  const secret = process.env.REMINDER_CRON_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      { error: "REMINDER_CRON_SECRET is not configured." },
      { status: 503 },
    );
  }
  if (!authorized(request, secret)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const baseUrl = configuredAppUrl();
  if (!baseUrl) {
    return NextResponse.json(
      { error: "NEXT_PUBLIC_APP_URL is required to build reminder links." },
      { status: 503 },
    );
  }

  try {
    const result = await runDueStudyReminders({ baseUrl });
    return NextResponse.json(
      { ok: true, ...result },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[study-reminders] run failed", error);
    return NextResponse.json(
      { error: "Reminder run failed." },
      { status: 500 },
    );
  }
}

/** GET is convenient for hosted cron; POST is the explicit form. */
export async function GET(request: Request): Promise<NextResponse> {
  return handle(request);
}

export async function POST(request: Request): Promise<NextResponse> {
  return handle(request);
}
