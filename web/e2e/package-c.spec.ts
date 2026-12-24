import "dotenv/config";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { answerAllQuestions } from "./answer-questions";

/**
 * Package C end to end: transparent badge progress/audit (C1), learning
 * insights (C2) and the portfolio evidence rubric (C3). Every learner account
 * is isolated and removed afterwards; the admin check only reads the demo
 * account. None of these read-only surfaces may write XP, streaks or badges.
 */
const prisma = new PrismaClient();
const PASSWORD = "playwright-1405";
const DEMO_PASSWORD = "narm-dev-1405";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const createdEmails: string[] = [];

const faFormat = new Intl.NumberFormat("fa-IR");
function fa(value: number): string {
  return faFormat.format(value);
}

function emailOf(tag: string): string {
  const email = `e2e-pc-${tag}-${suffix}@narm.test`;
  createdEmails.push(email);
  return email;
}

async function register(page: Page, name: string, email: string) {
  await page.goto("/register");
  await page.getByLabel("نام نمایشی").fill(name);
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "ساخت حساب" }).click();
  await expect(page).toHaveURL(/\/courses/);
}

async function signInDemo(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page).toHaveURL(/\/courses/);
}

/**
 * Completes the first two seed lessons in "مبانی طراحی سیستم" through the real
 * quiz UI. Two lessons give 8 answers, enough for the insights window to fill.
 */
async function completeSeedLessons(page: Page) {
  const lessons = [
    { slug: "scalability", heading: "مقیاس‌پذیری (Scalability)" },
    { slug: "load-balancing", heading: "تعادل بار (Load Balancing)" },
  ];
  for (const lesson of lessons) {
    await page.goto(`/courses/system-design-basics/lessons/${lesson.slug}`);
    await expect(
      page.getByRole("heading", { name: lesson.heading }),
    ).toBeVisible();
    await answerAllQuestions(page);
    await page.getByRole("button", { name: "ارسال پاسخ‌ها" }).click();
    await expect(page.getByText(/نمرهٔ تو:/)).toBeVisible();
  }
}

test.describe.configure({ timeout: 120_000 });

test.afterAll(async () => {
  if (createdEmails.length > 0) {
    await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
  }
  await prisma.$disconnect();
});

test.describe("Package C badge audit", () => {
  test("a fresh learner sees read-only badge progress on the achievements page", async ({
    page,
  }) => {
    const email = emailOf("badge");
    await register(page, "کاربر ممیزی", email);
    const user = await prisma.user.findUniqueOrThrow({
      where: { email },
      select: { id: true, xp: true },
    });
    const eventsBefore = await prisma.xpEvent.count({
      where: { userId: user.id },
    });

    await page.goto("/achievements");
    await expect(
      page.getByRole("heading", { name: "نشان‌های تو" }),
    ).toBeVisible();
    const firstBadge = page.getByTestId("badge-first_lesson");
    await expect(firstBadge).toHaveAttribute("data-earned", "false");
    const progress = page.getByTestId("badge-progress-first_lesson");
    await expect(progress).toBeVisible();
    await expect(progress).toContainText("۰ از ۱ درس کامل‌شده");
    await expect(progress).toContainText("۰٪");
    await expect(page.getByTestId("badge-audit-summary")).toContainText(
      "ممیزی شفاف نشان‌ها",
    );
    await expect(page.getByTestId("badge-audit-summary")).toContainText(
      "فقط خواندنی",
    );

    // Rendering the audit never awards a badge or writes XP.
    expect(
      await prisma.userBadge.count({ where: { userId: user.id } }),
    ).toBe(0);
    expect(
      await prisma.xpEvent.count({ where: { userId: user.id } }),
    ).toBe(eventsBefore);
    expect(
      (await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
        select: { xp: true },
      })).xp,
    ).toBe(user.xp);
  });

  test("an admin can open the badge catalog audit from the sidebar", async ({
    page,
  }) => {
    await signInDemo(page, "admin@narm.dev");
    const rail = page.getByTestId("app-sidebar");
    const link = rail.getByRole("link", { name: "ممیزی نشان‌ها", exact: true });
    await expect(link).toBeVisible();
    await link.click();

    await expect(page).toHaveURL(/\/admin\/badges$/);
    await expect(page.getByTestId("admin-badge-audit")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "ممیزی نشان‌ها", exact: true }),
    ).toBeVisible();
    await expect(page.getByTestId("admin-badge-caveat")).toContainText(
      "فقط خواندنی",
    );
    await expect(page.getByTestId("admin-badge-total")).toContainText(/[۰-۹]/);
    await expect(
      page.getByTestId("admin-badge-row-first_lesson"),
    ).toBeVisible();
    await expect(
      page.getByTestId("admin-badge-row-first_lesson"),
    ).toHaveAttribute("data-valid", "true");
    await expect(
      page.getByTestId("admin-badge-row-first_lesson"),
    ).toContainText("درس کامل‌شده");
  });
});

test.describe("Package C insights and portfolio", () => {
  test("insights and portfolio are derived from a real quiz and never change XP", async ({
    page,
  }) => {
    const email = emailOf("learner");
    await register(page, "کاربر بینش", email);
    await completeSeedLessons(page);

    const user = await prisma.user.findUniqueOrThrow({
      where: { email },
      select: { id: true, xp: true },
    });
    const [answerCount, evidenceCount, xpEvents, badgeCount] =
      await Promise.all([
        prisma.attemptAnswer.count({
          where: { attempt: { userId: user.id, completedAt: { not: null } } },
        }),
        prisma.learningEvidence.count({ where: { userId: user.id } }),
        prisma.xpEvent.count({ where: { userId: user.id } }),
        prisma.userBadge.count({ where: { userId: user.id } }),
      ]);
    expect(answerCount).toBeGreaterThanOrEqual(8);
    expect(evidenceCount).toBe(answerCount);

    await page.goto("/dashboard");
    const rail = page.getByTestId("app-sidebar");
    await expect(
      rail.getByRole("link", { name: "بینش یادگیری", exact: true }),
    ).toBeVisible();
    await expect(
      rail.getByRole("link", { name: "کارنامهٔ شواهد", exact: true }),
    ).toBeVisible();
    // The duplicate shortcut grid was removed; sidebar links are the entry point.
    await expect(page.getByTestId("dashboard-insights-link")).toHaveCount(0);
    await expect(page.getByTestId("dashboard-portfolio-link")).toHaveCount(0);

    await rail.getByRole("link", { name: "بینش یادگیری", exact: true }).click();
    await expect(page).toHaveURL(/\/insights$/);
    await expect(page.getByTestId("insights-page")).toBeVisible();
    await expect(page.getByTestId("insights-overview-answers")).toHaveText(
      fa(answerCount),
    );
    await expect(page.getByTestId("insights-card-trend")).toHaveAttribute(
      "data-ready",
      "true",
    );
    await expect(
      page.getByTestId("insights-card-focus-lesson"),
    ).toHaveAttribute("data-ready", "true");
    await expect(page.getByTestId("insights-caveat")).toContainText(
      "مشورتی‌اند",
    );

    await page.goto("/dashboard");
    await page
      .getByTestId("app-sidebar")
      .getByRole("link", { name: "کارنامهٔ شواهد", exact: true })
      .click();
    await expect(page).toHaveURL(/\/portfolio$/);
    await expect(page.getByTestId("portfolio-page")).toBeVisible();
    await expect(page.getByTestId("portfolio-summary-evidence")).toHaveText(
      fa(evidenceCount),
    );
    await expect(page.getByTestId("portfolio-caveat")).toContainText(
      "قفل نمی‌کند",
    );

    const lesson = page.getByTestId("portfolio-lesson-scalability");
    await expect(lesson).toBeVisible();
    await expect(lesson).toHaveAttribute("data-band", "emerging");
    const applyLevel = await lesson
      .getByTestId("portfolio-criterion-apply")
      .getAttribute("data-level");
    expect(["1", "2"]).toContain(applyLevel);
    await expect(
      lesson.getByTestId("portfolio-criterion-delayed"),
    ).toHaveAttribute("data-level", "0");

    // Both read-only pages leave XP, events and badge awards untouched.
    const after = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { xp: true },
    });
    expect(after.xp).toBe(user.xp);
    expect(
      await prisma.xpEvent.count({ where: { userId: user.id } }),
    ).toBe(xpEvents);
    expect(
      await prisma.userBadge.count({ where: { userId: user.id } }),
    ).toBe(badgeCount);
  });

  test("guests are redirected from insights and portfolio to login", async ({
    page,
  }) => {
    for (const path of ["/insights", "/portfolio"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/login\?next=%2Fcourses/);
      await expect(
        page.getByRole("heading", { name: "ورود به نارم" }),
      ).toBeVisible();
    }
  });
});
