import "server-only";
import { prisma } from "@/lib/prisma";
import type { SearchableCourse } from "@/domain/content/search";
import {
  summariseRatingTotals,
  type RatingSummary,
} from "@/domain/content/rating";
import type {
  ContentReportReason,
  ContentReportTarget,
} from "@prisma/client";

export async function listSearchableCourses(): Promise<SearchableCourse[]> {
  return prisma.course.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      lessons: {
        orderBy: { order: "asc" },
        select: {
          id: true,
          slug: true,
          title: true,
          content: true,
          order: true,
        },
      },
    },
  });
}

export async function getCourseRatingSummaries(
  courseIds: string[],
): Promise<Record<string, RatingSummary>> {
  const uniqueIds = [...new Set(courseIds)];
  if (uniqueIds.length === 0) return {};

  const rows = await prisma.courseRating.groupBy({
    by: ["courseId"],
    where: { courseId: { in: uniqueIds } },
    _count: { _all: true },
    _sum: { value: true },
  });

  const summaries: Record<string, RatingSummary> = {};
  for (const id of uniqueIds) {
    summaries[id] = { average: null, count: 0 };
  }
  for (const row of rows) {
    summaries[row.courseId] = summariseRatingTotals(
      row._sum.value ?? 0,
      row._count._all,
    );
  }
  return summaries;
}

export async function getCourseRatingSummary(
  courseId: string,
): Promise<RatingSummary> {
  const summaries = await getCourseRatingSummaries([courseId]);
  return summaries[courseId] ?? { average: null, count: 0 };
}

export async function getUserCourseRating(
  userId: string,
  courseId: string,
): Promise<number | null> {
  const row = await prisma.courseRating.findUnique({
    where: { userId_courseId: { userId, courseId } },
    select: { value: true },
  });
  return row?.value ?? null;
}

export async function upsertCourseRating(
  userId: string,
  courseId: string,
  value: number,
): Promise<void> {
  await prisma.courseRating.upsert({
    where: { userId_courseId: { userId, courseId } },
    create: { userId, courseId, value },
    update: { value },
  });
}

export type PublishedReportTarget = {
  targetType: ContentReportTarget;
  targetKey: string;
  courseId: string;
  lessonId: string | null;
};

export async function findPublishedReportTarget(input: {
  targetType: ContentReportTarget;
  courseSlug: string;
  lessonSlug: string;
}): Promise<PublishedReportTarget | null> {
  if (input.targetType === "COURSE") {
    const course = await prisma.course.findFirst({
      where: { slug: input.courseSlug, status: "PUBLISHED" },
      select: { id: true },
    });
    if (!course) return null;
    return {
      targetType: "COURSE",
      targetKey: `course:${course.id}`,
      courseId: course.id,
      lessonId: null,
    };
  }

  if (!input.lessonSlug) return null;
  const lesson = await prisma.lesson.findFirst({
    where: {
      slug: input.lessonSlug,
      course: { slug: input.courseSlug, status: "PUBLISHED" },
    },
    select: { id: true, courseId: true },
  });
  if (!lesson) return null;

  return {
    targetType: "LESSON",
    targetKey: `lesson:${lesson.id}`,
    courseId: lesson.courseId,
    lessonId: lesson.id,
  };
}

export async function findContentReportByReporter(
  reporterId: string,
  targetKey: string,
): Promise<{ id: string; status: string } | null> {
  return prisma.contentReport.findUnique({
    where: { reporterId_targetKey: { reporterId, targetKey } },
    select: { id: true, status: true },
  });
}

export async function createContentReport(input: {
  reporterId: string;
  targetType: ContentReportTarget;
  targetKey: string;
  courseId: string;
  lessonId: string | null;
  reason: ContentReportReason;
  note: string;
}): Promise<{ id: string }> {
  return prisma.contentReport.create({
    data: {
      reporterId: input.reporterId,
      targetType: input.targetType,
      targetKey: input.targetKey,
      courseId: input.courseId,
      lessonId: input.lessonId,
      reason: input.reason,
      note: input.note.length > 0 ? input.note : null,
    },
    select: { id: true },
  });
}

export async function listOpenContentReports() {
  return prisma.contentReport.findMany({
    where: { status: "OPEN" },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      targetType: true,
      targetKey: true,
      reason: true,
      note: true,
      createdAt: true,
      reporter: { select: { name: true, email: true } },
      course: { select: { slug: true, title: true } },
      lesson: { select: { slug: true, title: true } },
    },
  });
}
