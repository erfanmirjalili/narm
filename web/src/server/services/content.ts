import "server-only";
import { Prisma, type Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  searchContent,
  type ContentSearchResult,
  type CourseSearchHit,
  type LessonSearchHit,
} from "@/domain/content/search";
import type { RatingSummary } from "@/domain/content/rating";
import {
  courseRatingInputSchema,
  reportInputSchema,
  reportResolutionSchema,
  searchQuerySchema,
} from "@/domain/validation/content";
import {
  createContentReport,
  findContentReportByReporter,
  findPublishedReportTarget,
  getCourseRatingSummaries,
  getCourseRatingSummary,
  getUserCourseRating,
  listOpenContentReports,
  listSearchableCourses,
  upsertCourseRating,
} from "@/server/db/content";

export class ContentError extends Error {
  constructor(
    readonly code: "not_found" | "forbidden" | "invalid" | "conflict",
    message: string,
  ) {
    super(message);
    this.name = "ContentError";
  }
}

export type ContentActor = { id: string; role: Role };

function firstIssue(error: { issues?: { message: string }[] }): string {
  return error.issues?.[0]?.message ?? "ورودی معتبر نیست.";
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export type SearchCourseHitView = CourseSearchHit & { rating: RatingSummary };
export type ContentSearchView = Omit<ContentSearchResult, "courses"> & {
  courses: SearchCourseHitView[];
  lessons: LessonSearchHit[];
};

export async function searchPublishedContent(
  rawQuery: string,
): Promise<ContentSearchView> {
  const parsed = searchQuerySchema.safeParse(rawQuery);
  if (!parsed.success) {
    throw new ContentError("invalid", firstIssue(parsed.error));
  }

  const courses = await listSearchableCourses();
  const result = searchContent(parsed.data, courses);
  const ratings = await getCourseRatingSummaries(
    result.courses.map((hit) => hit.courseId),
  );

  return {
    ...result,
    courses: result.courses.map((hit) => ({
      ...hit,
      rating: ratings[hit.courseId] ?? { average: null, count: 0 },
    })),
  };
}

export type CourseRatingView = {
  summary: RatingSummary;
  myRating: number | null;
};

export async function getCourseRatingView(
  courseId: string,
  userId: string,
): Promise<CourseRatingView> {
  const [summary, myRating] = await Promise.all([
    getCourseRatingSummary(courseId),
    getUserCourseRating(userId, courseId),
  ]);
  return { summary, myRating };
}

export async function rateCourse(
  actor: ContentActor,
  rawInput: unknown,
): Promise<RatingSummary> {
  const parsed = courseRatingInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ContentError("invalid", firstIssue(parsed.error));
  }

  const course = await prisma.course.findFirst({
    where: { slug: parsed.data.courseSlug, status: "PUBLISHED" },
    select: { id: true },
  });
  if (!course) {
    throw new ContentError("not_found", "این دوره پیدا نشد یا منتشر نشده است.");
  }

  await upsertCourseRating(actor.id, course.id, parsed.data.value);
  return getCourseRatingSummary(course.id);
}

export type ReportContentResult = {
  reportId: string;
  duplicate: boolean;
};

export async function reportContent(
  actor: ContentActor,
  rawInput: unknown,
): Promise<ReportContentResult> {
  const parsed = reportInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ContentError("invalid", firstIssue(parsed.error));
  }

  const target = await findPublishedReportTarget(parsed.data);
  if (!target) {
    throw new ContentError(
      "not_found",
      "محتوای موردنظر پیدا نشد یا دیگر منتشر نیست.",
    );
  }

  const existing = await findContentReportByReporter(
    actor.id,
    target.targetKey,
  );
  if (existing) return { reportId: existing.id, duplicate: true };

  try {
    const created = await createContentReport({
      reporterId: actor.id,
      targetType: target.targetType,
      targetKey: target.targetKey,
      courseId: target.courseId,
      lessonId: target.lessonId,
      reason: parsed.data.reason,
      note: parsed.data.note,
    });
    return { reportId: created.id, duplicate: false };
  } catch (error) {
    if (isUniqueViolation(error)) {
      const raced = await findContentReportByReporter(
        actor.id,
        target.targetKey,
      );
      if (raced) return { reportId: raced.id, duplicate: true };
    }
    throw error;
  }
}

export type OpenContentReportView = Awaited<
  ReturnType<typeof listOpenContentReports>
>[number];

export async function listOpenReportsForAdmin(
  actor: ContentActor,
): Promise<OpenContentReportView[]> {
  if (actor.role !== "ADMIN") {
    throw new ContentError("forbidden", "فقط مدیر می‌تواند گزارش‌ها را ببیند.");
  }
  return listOpenContentReports();
}

export async function resolveContentReport(
  actor: ContentActor,
  rawInput: unknown,
): Promise<{ id: string; status: "RESOLVED" | "DISMISSED" }> {
  if (actor.role !== "ADMIN") {
    throw new ContentError(
      "forbidden",
      "فقط مدیر می‌تواند گزارش‌ها را بررسی کند.",
    );
  }
  const parsed = reportResolutionSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ContentError("invalid", firstIssue(parsed.error));
  }

  return prisma.$transaction(async (tx) => {
    const report = await tx.contentReport.findUnique({
      where: { id: parsed.data.reportId },
      select: { id: true, status: true, targetKey: true, reason: true },
    });
    if (!report) {
      throw new ContentError("not_found", "این گزارش پیدا نشد.");
    }
    if (report.status !== "OPEN") {
      throw new ContentError("conflict", "این گزارش قبلاً بررسی شده است.");
    }

    const updated = await tx.contentReport.updateMany({
      where: { id: report.id, status: "OPEN" },
      data: {
        status: parsed.data.status,
        resolutionNote: parsed.data.note.length > 0 ? parsed.data.note : null,
        resolvedById: actor.id,
        resolvedAt: new Date(),
      },
    });
    if (updated.count === 0) {
      throw new ContentError("conflict", "این گزارش قبلاً بررسی شده است.");
    }

    await tx.auditLog.create({
      data: {
        actorId: actor.id,
        action:
          parsed.data.status === "RESOLVED"
            ? "CONTENT_REPORT_RESOLVED"
            : "CONTENT_REPORT_DISMISSED",
        targetType: "ContentReport",
        targetId: report.id,
        meta: {
          targetKey: report.targetKey,
          reason: report.reason,
          ...(parsed.data.note.length > 0 ? { note: parsed.data.note } : {}),
        },
      },
    });

    return { id: report.id, status: parsed.data.status };
  });
}
