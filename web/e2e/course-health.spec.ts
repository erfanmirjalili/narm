import "dotenv/config";
import bcrypt from "bcryptjs";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * Teacher course health: the summary numbers, per-learner score averaging,
 * the never-started at-risk fix, and ownership. Read-only — no XP is written.
 */
const prisma = new PrismaClient();
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const password = "narm-dev-1405";
const slug = `e2e-health-${suffix}`;

const emails = {
  teacher: `e2e-health-teacher-${suffix}@narm.test`,
  otherTeacher: `e2e-health-other-${suffix}@narm.test`,
  active: `e2e-health-active-${suffix}@narm.test`,
  never: `e2e-health-never-${suffix}@narm.test`,
  newcomer: `e2e-health-newcomer-${suffix}@narm.test`,
};

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill(password);
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page).toHaveURL(/\/courses/);
}

test.beforeAll(async () => {
  const passwordHash = await bcrypt.hash(password, 10);

  const [teacher, , active, never, newcomer] = await Promise.all([
    prisma.user.create({
      data: {
        email: emails.teacher,
        name: "معلم سلامت",
        passwordHash,
        role: "TEACHER",
      },
      select: { id: true },
    }),
    prisma.user.create({
      data: {
        email: emails.otherTeacher,
        name: "معلم دیگر",
        passwordHash,
        role: "TEACHER",
      },
      select: { id: true },
    }),
    prisma.user.create({
      data: { email: emails.active, name: "دانشجوی فعال", passwordHash },
      select: { id: true },
    }),
    prisma.user.create({
      data: { email: emails.never, name: "دانشجوی غایب", passwordHash },
      select: { id: true },
    }),
    prisma.user.create({
      data: { email: emails.newcomer, name: "دانشجوی تازه", passwordHash },
      select: { id: true },
    }),
  ]);

  const course = await prisma.course.create({
    data: {
      slug,
      title: "دورهٔ سلامت آزمایشی",
      status: "PUBLISHED",
      authorId: teacher.id,
      lessons: {
        create: [
          { slug: "first", title: "درس اول", content: "متن", order: 1 },
          { slug: "second", title: "درس دوم", content: "متن", order: 2 },
        ],
      },
    },
    include: { lessons: { orderBy: { order: "asc" } } },
  });

  const [first, second] = course.lessons;

  await prisma.enrollment.createMany({
    data: [
      { userId: active.id, courseId: course.id, createdAt: daysAgo(2) },
      // Never opened a lesson; only the enrollment date can flag them.
      { userId: never.id, courseId: course.id, createdAt: daysAgo(10) },
      { userId: newcomer.id, courseId: course.id, createdAt: daysAgo(2) },
    ],
  });

  // The active learner retries the first lesson; only the best score counts.
  await prisma.lessonAttempt.createMany({
    data: [
      {
        userId: active.id,
        lessonId: first!.id,
        score: 2,
        maxScore: 4,
        completedAt: daysAgo(3),
        createdAt: daysAgo(3),
      },
      {
        userId: active.id,
        lessonId: first!.id,
        score: 4,
        maxScore: 4,
        completedAt: daysAgo(2),
        createdAt: daysAgo(2),
      },
      {
        userId: active.id,
        lessonId: second!.id,
        score: 0,
        maxScore: 2,
        completedAt: daysAgo(1),
        createdAt: daysAgo(1),
      },
      {
        userId: newcomer.id,
        lessonId: first!.id,
        score: 4,
        maxScore: 4,
        completedAt: daysAgo(1),
        createdAt: daysAgo(1),
      },
    ],
  });
});

test.afterAll(async () => {
  await prisma.course.deleteMany({ where: { slug: { contains: suffix } } });
  await prisma.user.deleteMany({ where: { email: { contains: suffix } } });
  await prisma.$disconnect();
});

test("summarises the course and uses each learner's best score", async ({ page }) => {
  await signIn(page, emails.teacher);
  await page.goto("/teacher/courses");

  await page
    .getByRole("listitem")
    .filter({ hasText: "دورهٔ سلامت آزمایشی" })
    .getByRole("link", { name: "سلامت دوره" })
    .click();

  await expect(
    page.getByRole("heading", { name: /سلامت دورهٔ دورهٔ سلامت آزمایشی/ }),
  ).toBeVisible();

  await expect(page.getByTestId("health-enrolled")).toContainText("۳");
  await expect(page.getByTestId("health-active")).toContainText("۲");
  // (1.0 + 0 + 1.0) / 3 = 66.7% — per learner per lesson, not per attempt.
  await expect(page.getByTestId("health-average")).toContainText("۶۷");
  await expect(page.getByTestId("health-word")).toHaveAttribute(
    "data-level",
    "medium",
  );

  // The first lesson is 100% because the 2/4 retry is replaced by 4/4.
  const firstRow = page.getByTestId(/health-lesson-/).filter({ hasText: "درس اول" });
  await expect(firstRow).toContainText("۱۰۰٪");

  // A student who never started is still listed as at risk after 7 days.
  const risk = page.getByTestId(/health-risk-/).filter({ hasText: "دانشجوی غایب" });
  await expect(risk).toBeVisible();
  await expect(risk).toContainText("۱۰ روز بی‌فعالیت");
});

test("another teacher cannot read the course health", async ({ page }) => {
  await signIn(page, emails.otherTeacher);
  await page.goto(`/teacher/courses/${slug}/health`);
  await expect(
    page.getByRole("heading", { name: "این صفحه پیدا نشد" }),
  ).toBeVisible();
});
