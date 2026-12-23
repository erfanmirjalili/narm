"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { consumeRateLimit, createRateLimitStore } from "@/domain/rate-limit";
import { requireRole, requireUser } from "@/server/auth/guards";
import { safeReturnTo } from "@/server/auth/redirects";
import { field } from "@/server/actions/shared";
import {
  ContentError,
  rateCourse,
  reportContent,
  resolveContentReport,
} from "@/server/services/content";

const reportLimiter = createRateLimitStore();
const REPORT_LIMIT = { limit: 10, windowMs: 60_000 };
const ratingLimiter = createRateLimitStore();
const RATING_LIMIT = { limit: 20, windowMs: 60_000 };
const TOO_MANY = "تعداد درخواست‌ها زیاد است. کمی بعد دوباره تلاش کن.";
const GENERIC_ERROR = "عملیات انجام نشد. دوباره تلاش کن.";

function flashPath(path: string, key: "ok" | "error", value: string): string {
  const url = new URL(safeReturnTo(path), "http://narm.local");
  url.searchParams.delete(key === "ok" ? "error" : "ok");
  url.searchParams.set(key, value);
  return `${url.pathname}${url.search}`;
}

function redirectContentError(path: string, error: unknown): never {
  const message = error instanceof ContentError ? error.message : GENERIC_ERROR;
  redirect(flashPath(path, "error", message));
}

export async function rateCourseAction(formData: FormData): Promise<void> {
  const courseSlug = field(formData, "courseSlug");
  const returnTo = safeReturnTo(field(formData, "returnTo"), "/courses");
  const user = await requireUser(returnTo);

  const limited = consumeRateLimit(ratingLimiter, user.id, RATING_LIMIT);
  if (!limited.allowed) {
    redirect(flashPath(returnTo, "error", TOO_MANY));
  }

  try {
    await rateCourse(
      { id: user.id, role: user.role },
      { courseSlug, value: field(formData, "value") },
    );
  } catch (error) {
    redirectContentError(returnTo, error);
  }

  revalidatePath("/courses");
  revalidatePath(`/courses/${courseSlug}`);
  revalidatePath("/search");
  redirect(flashPath(returnTo, "ok", "rating"));
}

export async function reportContentAction(formData: FormData): Promise<void> {
  const returnTo = safeReturnTo(field(formData, "returnTo"), "/courses");
  const user = await requireUser(returnTo);

  const limited = consumeRateLimit(reportLimiter, user.id, REPORT_LIMIT);
  if (!limited.allowed) {
    redirect(flashPath(returnTo, "error", TOO_MANY));
  }

  let duplicate = false;
  try {
    const result = await reportContent(
      { id: user.id, role: user.role },
      {
        targetType: field(formData, "targetType"),
        courseSlug: field(formData, "courseSlug"),
        lessonSlug: field(formData, "lessonSlug"),
        reason: field(formData, "reason"),
        note: field(formData, "note"),
      },
    );
    duplicate = result.duplicate;
  } catch (error) {
    redirectContentError(returnTo, error);
  }

  revalidatePath("/admin/moderation");
  redirect(
    flashPath(returnTo, "ok", duplicate ? "already_reported" : "reported"),
  );
}

export async function resolveContentReportAction(
  formData: FormData,
): Promise<void> {
  const user = await requireRole("ADMIN", "/admin/moderation");

  let status: "RESOLVED" | "DISMISSED";
  try {
    const result = await resolveContentReport(
      { id: user.id, role: user.role },
      {
        reportId: field(formData, "reportId"),
        status: field(formData, "status"),
        note: field(formData, "note"),
      },
    );
    status = result.status;
  } catch (error) {
    if (error instanceof ContentError) {
      redirect(`/admin/moderation?error=${encodeURIComponent(error.message)}`);
    }
    throw error;
  }

  revalidatePath("/admin/moderation");
  redirect(
    `/admin/moderation?ok=${status === "RESOLVED" ? "report_resolved" : "report_dismissed"}`,
  );
}
