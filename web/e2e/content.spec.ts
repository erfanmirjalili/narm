import "dotenv/config";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * Content discovery and feedback through the real UI: a learner searches
 * normalized Persian/Arabic text, rates a course (and updates the same rating),
 * reports a course and a lesson once, and an admin resolves one report and
 * dismisses the other with AuditLog rows. XP and streak stay untouched.
 */
const PASSWORD = "playwright-1405";
const ADMIN_PASSWORD = "narm-dev-1405";
const suffix = `${Date.now()}${Math.floor(Math.random() * 1_000_000)}`;
const email = `e2e-content-${suffix}@narm.test`;
const learnerName = `یادگیرندهٔ محتوا ${suffix}`;

const slug = `e2e-content-${suffix}`;
const lessonSlug = `cache-${suffix}`;
const courseTitle = `کش و معماری ${suffix}`;
const lessonTitle = `کش کردن پاسخ‌ها ${suffix}`;
const courseNote = `توضیح گزارش دوره ${suffix}`;
const lessonNote = `توضیح گزارش درس ${suffix}`;
const adminNote = `بررسی شد در تست ${suffix}`;

// A raw Arabic kaf in the query must still match the Persian spelling stored.
const searchQuery = `كش ${suffix}`;

const prisma = new PrismaClient();
let courseId = "";

async function register(page: Page) {
  await page.goto("/register");
  await page.getByLabel("نام نمایشی").fill(learnerName);
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "ساخت حساب" }).click();
  await expect(page).toHaveURL(/\/courses/);
}

async function signIn(page: Page, userEmail: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("ایمیل", { exact: true }).fill(userEmail);
  await page.getByLabel("رمز عبور", { exact: true }).fill(password);
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page).toHaveURL(/\/courses/);
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "منوی حساب کاربری" }).click();
  await page.getByRole("button", { name: "خروج از حساب" }).click();
  await page.waitForURL((url) => url.pathname === "/");
}

test.describe.configure({ timeout: 180_000 });

test.beforeAll(async () => {
  const course = await prisma.course.create({
    data: {
      slug,
      title: courseTitle,
      description: "دورهٔ ساخت‌شده برای تست سرتاسری جست‌وجو، امتیاز و گزارش.",
      status: "PUBLISHED",
      lessons: {
        create: [
          {
            slug: lessonSlug,
            title: lessonTitle,
            content: `# کش و TTL\n\nاین درس دربارهٔ کش کردن پاسخ‌های پرتکرار و ${suffix} است.`,
            order: 0,
          },
        ],
      },
    },
    select: { id: true },
  });
  courseId = course.id;
});

test.afterAll(async () => {
  const reports = await prisma.contentReport.findMany({
    where: { courseId },
    select: { id: true },
  });
  if (reports.length > 0) {
    await prisma.auditLog.deleteMany({
      where: {
        targetType: "ContentReport",
        targetId: { in: reports.map((report) => report.id) },
      },
    });
  }
  await prisma.course.deleteMany({ where: { id: courseId } });
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
});

test.describe("content search, rating and reports", () => {
  test("guests are redirected to login from search", async ({ page }) => {
    await page.goto("/search");
    await expect(page).toHaveURL(/\/login\?next=/);
    await expect(
      page.getByRole("heading", { name: "ورود به نارم" }),
    ).toBeVisible();
  });

  test("search, rate, report course and lesson, then admin resolves and dismisses", async ({
    page,
  }) => {
    await register(page);

    // Search lives only in the top bar: the rail has no search link and page
    // bodies do not repeat the form.
    const rail = page.getByTestId("app-sidebar");
    await expect(
      rail.getByRole("link", { name: "جست‌وجو", exact: true }),
    ).toHaveCount(0);
    await expect(page.locator("#main-content").getByTestId("content-search-form")).toHaveCount(0);
    const searchForm = page.getByTestId("content-search-form");
    await expect(searchForm).toHaveCount(1);
    await expect(searchForm).toBeVisible();
    await searchForm.getByRole("searchbox").fill(searchQuery);
    await searchForm.getByRole("button", { name: "جست‌وجو" }).click();
    await expect(page).toHaveURL(/\/search\?q=/);
    await expect(
      page.getByRole("heading", { name: "جست‌وجو در دوره‌ها و درس‌ها" }),
    ).toBeVisible();
    await expect(page.locator("#main-content").getByTestId("content-search-form")).toHaveCount(0);
    await expect(page.getByTestId("content-search-form").getByRole("searchbox")).toHaveValue(
      searchQuery,
    );

    const courseHit = page.getByTestId(`search-course-${slug}`);
    const lessonHit = page.getByTestId(`search-lesson-${slug}-${lessonSlug}`);
    await expect(courseHit).toContainText(courseTitle);
    await expect(courseHit).toContainText("۱ درس");
    await expect(courseHit.getByTestId("rating-badge")).toHaveCount(0);
    await expect(lessonHit).toContainText(lessonTitle);
    await expect(lessonHit).toContainText(`دورهٔ ${courseTitle}`);
    await expect(lessonHit).toContainText("کش کردن پاسخ‌های پرتکرار");

    // Open the course and submit a 5-star rating, then update it to 4.
    await courseHit.getByRole("link").click();
    await expect(page).toHaveURL(new RegExp(`/courses/${slug}$`));

    const ratingForm = page.getByTestId("course-rating-form");
    await ratingForm.locator('label:has(input[value="5"])').click();
    await ratingForm.getByRole("button", { name: "ثبت امتیاز" }).click();
    await expect(page).toHaveURL(new RegExp(`/courses/${slug}\\?ok=rating$`));
    await expect(page.getByRole("status")).toContainText(
      "امتیاز تو ثبت شد و میانگین دوره به‌روز شد.",
    );
    await expect(page.getByTestId("course-rating-average")).toHaveText("۵");
    await expect(page.getByTestId("course-rating-count")).toContainText(
      "۱ امتیاز از ۵",
    );

    await page
      .getByTestId("course-rating-form")
      .locator('label:has(input[value="4"])')
      .click();
    await page
      .getByTestId("course-rating-form")
      .getByRole("button", { name: "به‌روزرسانی امتیاز" })
      .click();
    await expect(page).toHaveURL(new RegExp(`/courses/${slug}\\?ok=rating$`));
    await expect(page.getByTestId("course-rating-average")).toHaveText("۴");
    await expect(page.getByTestId("course-rating-count")).toContainText(
      "۱ امتیاز از ۵",
    );

    // Report the course, then repeat: the second attempt is idempotent.
    let reportForm = page.getByTestId("content-report-form");
    await reportForm.locator("summary").click();
    await reportForm
      .getByLabel("دلیل گزارش")
      .selectOption("MISLEADING");
    await reportForm.getByLabel("توضیح گزارش (اختیاری)").fill(courseNote);
    await reportForm.getByRole("button", { name: "ارسال گزارش" }).click();
    await expect(
      page,
    ).toHaveURL(new RegExp(`/courses/${slug}\\?ok=reported$`));
    await expect(page.getByRole("status")).toContainText(
      "گزارشت برای بررسی به مدیر ارسال شد.",
    );

    reportForm = page.getByTestId("content-report-form");
    await reportForm.locator("summary").click();
    await reportForm.getByLabel("توضیح گزارش (اختیاری)").fill("گزارش تکراری");
    await reportForm.getByRole("button", { name: "ارسال گزارش" }).click();
    await expect(page).toHaveURL(
      new RegExp(`/courses/${slug}\\?ok=already_reported$`),
    );
    await expect(page.getByRole("status")).toContainText(
      "قبلاً این محتوا را گزارش کرده‌ای",
    );

    // Report a lesson as well.
    await page.goto(`/courses/${slug}/lessons/${lessonSlug}`);
    await expect(
      page.getByRole("heading", { name: lessonTitle, exact: true }),
    ).toBeVisible();
    const lessonReportForm = page.getByTestId("content-report-form");
    await lessonReportForm.locator("summary").click();
    await lessonReportForm.getByLabel("دلیل گزارش").selectOption("SPAM");
    await lessonReportForm.getByLabel("توضیح گزارش (اختیاری)").fill(lessonNote);
    await lessonReportForm
      .getByRole("button", { name: "ارسال گزارش" })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/courses/${slug}/lessons/${lessonSlug}\\?ok=reported$`),
    );
    await expect(page.getByRole("status")).toContainText(
      "گزارشت برای بررسی به مدیر ارسال شد.",
    );

    const learner = await prisma.user.findUniqueOrThrow({
      where: { email },
      select: { id: true, xp: true, currentStreak: true },
    });
    expect(learner).toMatchObject({ xp: 0, currentStreak: 0 });
    const ratings = await prisma.courseRating.findMany({
      where: { courseId },
      select: { userId: true, value: true },
    });
    expect(ratings).toEqual([{ userId: learner.id, value: 4 }]);
    const reports = await prisma.contentReport.findMany({
      where: { courseId },
      orderBy: { targetType: "asc" },
      select: {
        id: true,
        reporterId: true,
        targetType: true,
        reason: true,
        note: true,
        status: true,
      },
    });
    expect(reports).toHaveLength(2);
    expect(reports.every((report) => report.reporterId === learner.id)).toBe(
      true,
    );
    expect(reports.every((report) => report.status === "OPEN")).toBe(true);

    // Search now surfaces the aggregate rating badge.
    await page.goto(`/search?q=${encodeURIComponent(searchQuery)}`);
    await expect(
      page.getByTestId(`search-course-${slug}`).getByTestId("rating-badge"),
    ).toContainText("۴");

    // Admin resolves the course report and dismisses the lesson report.
    await signOut(page);
    await signIn(page, "admin@narm.dev", ADMIN_PASSWORD);
    await page.goto("/admin/moderation");
    await expect(
      page.getByRole("heading", { name: "گزارش‌های محتوای در انتظار" }),
    ).toBeVisible();

    const openReports = page.locator('[data-testid^="content-report-"]');
    const courseReportItem = openReports.filter({ hasText: courseTitle });
    await expect(courseReportItem).toHaveCount(1);
    await expect(courseReportItem).toContainText("دوره");
    await expect(courseReportItem).toContainText(
      "اطلاعات نادرست یا گمراه‌کننده",
    );
    await expect(courseReportItem).toContainText(courseNote);
    await expect(courseReportItem).toContainText(learnerName);
    await courseReportItem
      .getByLabel("یادداشت رسیدگی (اختیاری)")
      .fill(adminNote);
    await courseReportItem
      .getByRole("button", { name: "رسیدگی شد" })
      .click();
    await expect(page).toHaveURL(/\/admin\/moderation\?ok=report_resolved$/);
    await expect(page.getByRole("status")).toContainText(
      "گزارش بررسی و به‌عنوان رسیدگی‌شده بسته شد.",
    );
    await expect(
      openReports.filter({ hasText: courseTitle }),
    ).toHaveCount(0);

    const lessonReportItem = openReports.filter({ hasText: lessonTitle });
    await expect(lessonReportItem).toHaveCount(1);
    await expect(lessonReportItem).toContainText("درس");
    await expect(lessonReportItem).toContainText("تبلیغات یا محتوای تکراری");
    await expect(lessonReportItem).toContainText(lessonNote);
    await lessonReportItem
      .getByRole("button", { name: "رد گزارش" })
      .click();
    await expect(page).toHaveURL(/\/admin\/moderation\?ok=report_dismissed$/);
    await expect(page.getByRole("status")).toContainText(
      "گزارش بررسی و رد شد.",
    );
    await expect(
      openReports.filter({ hasText: lessonTitle }),
    ).toHaveCount(0);

    // Persisted moderation state and audit entries.
    const admin = await prisma.user.findUniqueOrThrow({
      where: { email: "admin@narm.dev" },
      select: { id: true },
    });
    const stored = await prisma.contentReport.findMany({
      where: { courseId },
      orderBy: { targetType: "asc" },
      select: {
        id: true,
        targetType: true,
        status: true,
        resolvedById: true,
        resolvedAt: true,
        resolutionNote: true,
      },
    });
    expect(stored).toHaveLength(2);
    const storedCourseReport = stored.find(
      (report) => report.targetType === "COURSE",
    )!;
    const storedLessonReport = stored.find(
      (report) => report.targetType === "LESSON",
    )!;
    expect(storedCourseReport).toMatchObject({
      status: "RESOLVED",
      resolvedById: admin.id,
      resolutionNote: adminNote,
    });
    expect(storedCourseReport.resolvedAt).not.toBeNull();
    expect(storedLessonReport).toMatchObject({
      status: "DISMISSED",
      resolvedById: admin.id,
      resolutionNote: null,
    });

    const audits = await prisma.auditLog.findMany({
      where: {
        targetType: "ContentReport",
        targetId: { in: stored.map((report) => report.id) },
      },
      select: { action: true, actorId: true, targetId: true },
    });
    expect(audits).toHaveLength(2);
    expect(audits).toEqual(
      expect.arrayContaining([
        {
          action: "CONTENT_REPORT_DISMISSED",
          actorId: admin.id,
          targetId: storedLessonReport.id,
        },
        {
          action: "CONTENT_REPORT_RESOLVED",
          actorId: admin.id,
          targetId: storedCourseReport.id,
        },
      ]),
    );
  });
});
