import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { listPublishedCourses } from "@/server/db/courses";
import {
  getCourseRatingView,
  listOpenReportsForAdmin,
  rateCourse,
  reportContent,
  resolveContentReport,
  searchPublishedContent,
  type ContentActor,
} from "./content";

/**
 * Content discovery and feedback against PostgreSQL: only published content is
 * searchable, ratings upsert to one row per learner/course and derive the
 * average, reports are idempotent per reporter/target, and only an admin can
 * resolve/dismiss a report with an AuditLog entry.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}${Math.floor(Math.random() * 1_000_000)}`;

const publishedSlug = `content-live-${suffix}`;
const draftSlug = `content-draft-${suffix}`;
const lessonSlug = `cache-lesson-${suffix}`;
const draftLessonSlug = `draft-lesson-${suffix}`;
const publishedTitle = `کش و معماری ${suffix}`;
const lessonTitle = `کش‌کردن ${suffix}`;

const emails = {
  learner: `content-learner-${suffix}@narm.test`,
  rater: `content-rater-${suffix}@narm.test`,
  admin: `content-admin-${suffix}@narm.test`,
};

let learnerId = "";
let raterId = "";
let adminId = "";
let publishedId = "";

describe.skipIf(!hasDatabase)("content search, ratings and reports (integration)", () => {
  beforeAll(async () => {
    if (!hasDatabase) return;

    const [learner, rater, admin] = await Promise.all([
      prisma.user.create({
        data: { email: emails.learner, name: "یادگیرندهٔ محتوا" },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: emails.rater, name: "امتیازدهندهٔ محتوا" },
        select: { id: true },
      }),
      prisma.user.create({
        data: {
          email: emails.admin,
          name: "مدیر محتوا",
          role: "ADMIN",
        },
        select: { id: true },
      }),
    ]);
    learnerId = learner.id;
    raterId = rater.id;
    adminId = admin.id;

    const published = await prisma.course.create({
      data: {
        slug: publishedSlug,
        title: publishedTitle,
        description: "دورهٔ منتشرشده برای آزمون جست‌وجو و امتیازدهی",
        status: "PUBLISHED",
        lessons: {
          create: [
            {
              slug: lessonSlug,
              title: lessonTitle,
              content:
                "در این درس دربارهٔ کش و TTL و باطل‌سازی صحبت می‌کنیم تا پاسخ‌های تکراری سریع‌تر برگردند.",
              order: 0,
            },
          ],
        },
      },
      select: { id: true },
    });
    publishedId = published.id;

    await prisma.course.create({
      data: {
        slug: draftSlug,
        title: `کش پیش‌نویس ${suffix}`,
        description: "این دوره هنوز منتشر نشده است.",
        status: "DRAFT",
        lessons: {
          create: [
            {
              slug: draftLessonSlug,
              title: `کش پیش‌نویس درس ${suffix}`,
              content: "محتوای پیش‌نویس نباید در جست‌وجو پیدا شود.",
              order: 0,
            },
          ],
        },
      },
    });
  });

  afterAll(async () => {
    if (!hasDatabase) return;

    await prisma.course.deleteMany({
      where: { slug: { in: [publishedSlug, draftSlug] } },
    });
    await prisma.user.deleteMany({
      where: { email: { in: [emails.learner, emails.rater, emails.admin] } },
    });
    await prisma.$disconnect();
  });

  it("searches published courses and lessons with Persian/Arabic normalization and excludes drafts", async () => {
    // Arabic kaf in the query must match the Persian kaf in the stored title.
    const result = await searchPublishedContent(`كش ${suffix}`);

    expect(result.tokens).toEqual(["کش", suffix]);
    expect(result.courses.map((hit) => hit.courseSlug)).toContain(publishedSlug);
    expect(result.courses.map((hit) => hit.courseSlug)).not.toContain(draftSlug);

    const lesson = result.lessons.find(
      (hit) => hit.lessonSlug === lessonSlug,
    );
    expect(lesson).toMatchObject({
      courseSlug: publishedSlug,
      courseTitle: publishedTitle,
      lessonTitle,
    });
    expect(lesson?.excerpt).toContain("کش");
    expect(result.lessons.map((hit) => hit.lessonSlug)).not.toContain(
      draftLessonSlug,
    );

    const courseHit = result.courses.find(
      (hit) => hit.courseSlug === publishedSlug,
    );
    expect(courseHit?.rating).toEqual({ average: null, count: 0 });

    await expect(searchPublishedContent("x".repeat(81))).rejects.toMatchObject({
      code: "invalid",
    });
  });

  it("upserts one 1–5 rating per learner/course and derives the summary without XP side effects", async () => {
    const before = await prisma.user.findUniqueOrThrow({
      where: { id: learnerId },
      select: { xp: true, currentStreak: true },
    });

    await expect(
      rateCourse(
        { id: learnerId, role: "LEARNER" },
        { courseSlug: publishedSlug, value: 0 },
      ),
    ).rejects.toMatchObject({ code: "invalid" });

    await expect(
      rateCourse(
        { id: learnerId, role: "LEARNER" },
        { courseSlug: draftSlug, value: 4 },
      ),
    ).rejects.toMatchObject({ code: "not_found" });

    const first = await rateCourse(
      { id: learnerId, role: "LEARNER" },
      { courseSlug: publishedSlug, value: 5 },
    );
    expect(first).toEqual({ average: 5, count: 1 });

    const second = await rateCourse(
      { id: raterId, role: "LEARNER" },
      { courseSlug: publishedSlug, value: 3 },
    );
    expect(second).toEqual({ average: 4, count: 2 });

    // Updating the first learner's rating replaces the row instead of adding one.
    const updated = await rateCourse(
      { id: learnerId, role: "LEARNER" },
      { courseSlug: publishedSlug, value: 4 },
    );
    expect(updated).toEqual({ average: 3.5, count: 2 });

    expect(
      await prisma.courseRating.count({ where: { courseId: publishedId } }),
    ).toBe(2);

    const view = await getCourseRatingView(publishedId, learnerId);
    expect(view).toEqual({
      summary: { average: 3.5, count: 2 },
      myRating: 4,
    });

    const catalogue = await listPublishedCourses(learnerId);
    expect(
      catalogue.find((course) => course.slug === publishedSlug),
    ).toMatchObject({ ratingAverage: 3.5, ratingCount: 2 });

    const after = await prisma.user.findUniqueOrThrow({
      where: { id: learnerId },
      select: { xp: true, currentStreak: true },
    });
    expect(after).toEqual(before);
  });

  it("creates idempotent course and lesson reports only for published targets", async () => {
    const learner: ContentActor = { id: learnerId, role: "LEARNER" };
    const rater: ContentActor = { id: raterId, role: "LEARNER" };

    const courseReport = await reportContent(learner, {
      targetType: "COURSE",
      courseSlug: publishedSlug,
      reason: "INAPPROPRIATE",
      note: "  متن نامناسب  ",
    });
    expect(courseReport.duplicate).toBe(false);

    const duplicate = await reportContent(learner, {
      targetType: "COURSE",
      courseSlug: publishedSlug,
      reason: "OTHER",
      note: "گزارش دوم",
    });
    expect(duplicate).toEqual({
      reportId: courseReport.reportId,
      duplicate: true,
    });

    const storedCourseReport = await prisma.contentReport.findUniqueOrThrow({
      where: { id: courseReport.reportId },
    });
    expect(storedCourseReport).toMatchObject({
      reporterId: learnerId,
      targetType: "COURSE",
      courseId: publishedId,
      lessonId: null,
      reason: "INAPPROPRIATE",
      note: "متن نامناسب",
      status: "OPEN",
    });
    expect(
      await prisma.contentReport.count({
        where: { reporterId: learnerId, targetKey: `course:${publishedId}` },
      }),
    ).toBe(1);

    const lessonReport = await reportContent(rater, {
      targetType: "LESSON",
      courseSlug: publishedSlug,
      lessonSlug,
      reason: "MISLEADING",
      note: "",
    });
    expect(lessonReport.duplicate).toBe(false);
    const storedLessonReport = await prisma.contentReport.findUniqueOrThrow({
      where: { id: lessonReport.reportId },
    });
    expect(storedLessonReport).toMatchObject({
      reporterId: raterId,
      targetType: "LESSON",
      courseId: publishedId,
      reason: "MISLEADING",
      note: null,
      status: "OPEN",
    });
    expect(storedLessonReport.lessonId).not.toBeNull();

    await expect(
      reportContent(learner, {
        targetType: "LESSON",
        courseSlug: publishedSlug,
        lessonSlug: "",
        reason: "SPAM",
      }),
    ).rejects.toMatchObject({ code: "invalid" });

    await expect(
      reportContent(learner, {
        targetType: "COURSE",
        courseSlug: draftSlug,
        reason: "SPAM",
      }),
    ).rejects.toMatchObject({ code: "not_found" });

    await expect(
      reportContent(learner, {
        targetType: "LESSON",
        courseSlug: publishedSlug,
        lessonSlug: draftLessonSlug,
        reason: "SPAM",
      }),
    ).rejects.toMatchObject({ code: "not_found" });

    // Reporting never changes learning state.
    const reporter = await prisma.user.findUniqueOrThrow({
      where: { id: learnerId },
      select: { xp: true, currentStreak: true },
    });
    expect(reporter).toEqual({ xp: 0, currentStreak: 0 });
  });

  it("lets only admins list, resolve or dismiss reports and records AuditLog entries", async () => {
    const learner: ContentActor = { id: learnerId, role: "LEARNER" };
    const admin: ContentActor = { id: adminId, role: "ADMIN" };

    await expect(listOpenReportsForAdmin(learner)).rejects.toMatchObject({
      code: "forbidden",
    });

    const reports = await listOpenReportsForAdmin(admin);
    const courseReport = reports.find(
      (report) =>
        report.targetType === "COURSE" &&
        report.course.slug === publishedSlug,
    );
    const lessonReport = reports.find(
      (report) =>
        report.targetType === "LESSON" &&
        report.lesson?.slug === lessonSlug,
    );
    expect(courseReport).toMatchObject({
      reason: "INAPPROPRIATE",
      note: "متن نامناسب",
      reporter: { email: emails.learner },
      course: { slug: publishedSlug, title: publishedTitle },
    });
    expect(lessonReport).toMatchObject({
      reason: "MISLEADING",
      note: null,
      reporter: { email: emails.rater },
      lesson: { slug: lessonSlug, title: lessonTitle },
    });

    const courseReportId = courseReport!.id;
    const lessonReportId = lessonReport!.id;

    await expect(
      resolveContentReport(learner, {
        reportId: courseReportId,
        status: "RESOLVED",
      }),
    ).rejects.toMatchObject({ code: "forbidden" });

    await expect(
      resolveContentReport(admin, {
        reportId: courseReportId,
        status: "OPEN",
      }),
    ).rejects.toMatchObject({ code: "invalid" });

    await expect(
      resolveContentReport(admin, {
        reportId: "missing-report",
        status: "RESOLVED",
      }),
    ).rejects.toMatchObject({ code: "not_found" });

    const resolved = await resolveContentReport(admin, {
      reportId: courseReportId,
      status: "RESOLVED",
      note: "  بررسی و اصلاح شد  ",
    });
    expect(resolved).toEqual({ id: courseReportId, status: "RESOLVED" });

    const resolvedRow = await prisma.contentReport.findUniqueOrThrow({
      where: { id: courseReportId },
    });
    expect(resolvedRow).toMatchObject({
      status: "RESOLVED",
      resolvedById: adminId,
      resolutionNote: "بررسی و اصلاح شد",
    });
    expect(resolvedRow.resolvedAt).not.toBeNull();

    const resolvedAudit = await prisma.auditLog.findFirst({
      where: {
        targetType: "ContentReport",
        targetId: courseReportId,
        action: "CONTENT_REPORT_RESOLVED",
      },
    });
    expect(resolvedAudit).toMatchObject({ actorId: adminId });
    expect(resolvedAudit?.meta).toMatchObject({
      targetKey: `course:${publishedId}`,
      reason: "INAPPROPRIATE",
      note: "بررسی و اصلاح شد",
    });

    await expect(
      resolveContentReport(admin, {
        reportId: courseReportId,
        status: "DISMISSED",
      }),
    ).rejects.toMatchObject({ code: "conflict" });

    const dismissed = await resolveContentReport(admin, {
      reportId: lessonReportId,
      status: "DISMISSED",
    });
    expect(dismissed).toEqual({ id: lessonReportId, status: "DISMISSED" });

    const dismissedRow = await prisma.contentReport.findUniqueOrThrow({
      where: { id: lessonReportId },
    });
    expect(dismissedRow).toMatchObject({
      status: "DISMISSED",
      resolvedById: adminId,
      resolutionNote: null,
    });

    const dismissedAudit = await prisma.auditLog.findFirst({
      where: {
        targetType: "ContentReport",
        targetId: lessonReportId,
        action: "CONTENT_REPORT_DISMISSED",
      },
    });
    const lessonRow = await prisma.lesson.findUniqueOrThrow({
      where: { courseId_slug: { courseId: publishedId, slug: lessonSlug } },
      select: { id: true },
    });
    expect(dismissedAudit).toMatchObject({ actorId: adminId });
    expect(dismissedAudit?.meta).toMatchObject({
      targetKey: `lesson:${lessonRow.id}`,
      reason: "MISLEADING",
    });

    const stillOpen = await listOpenReportsForAdmin(admin);
    expect(stillOpen.map((report) => report.id)).not.toContain(courseReportId);
    expect(stillOpen.map((report) => report.id)).not.toContain(lessonReportId);
  });
});
