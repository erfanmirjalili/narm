import "dotenv/config";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * S3-F: friendships + the weekly friends leaderboard.
 *
 * Two fresh learners become friends through the real UI. The board shows only
 * them, uses XP from the current week (an 8-day-old event is ignored), and
 * removing the friend returns the board to its empty state.
 */
const PASSWORD = "playwright-1405";
const prisma = new PrismaClient();

async function register(page: Page, name: string, email: string) {
  await page.goto("/register");
  await page.getByLabel("نام نمایشی").fill(name);
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill(PASSWORD);
  await page.getByLabel("تکرار رمز عبور").fill(PASSWORD);
  await page.getByRole("button", { name: "ساخت حساب" }).click();
  await expect(page).toHaveURL(/\/courses/);
}

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page).toHaveURL(/\/courses/);
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "منوی حساب کاربری" }).click();
  await page.getByRole("button", { name: "خروج از حساب" }).click();
  await page.waitForURL((url) => url.pathname === "/");
}

test.afterAll(async () => {
  await prisma.$disconnect();
});

test.describe("friends and leaderboard", () => {
  test("guests are redirected from the social pages", async ({ page }) => {
    await page.goto("/friends");
    await expect(page).toHaveURL(/\/login\?next=/);
    await expect(page.getByRole("heading", { name: "ورود به نارم" })).toBeVisible();

    await page.goto("/leaderboard");
    await expect(page).toHaveURL(/\/login\?next=/);
  });

  test("request, accept, weekly ranking and removal", async ({ page }) => {
    const suffix = Date.now();
    const emailA = `e2e-social-a-${suffix}@narm.test`;
    const emailB = `e2e-social-b-${suffix}@narm.test`;
    const nameA = `الف ${suffix}`;
    const nameB = `ب ${suffix}`;

    // 1. Both accounts exist; A sends a request to B by email.
    await register(page, nameB, emailB);
    await signOut(page);

    await register(page, nameA, emailA);
    await page.goto("/friends");
    await expect(page.getByRole("heading", { name: "دوستان", exact: true })).toBeVisible();
    await expect(page.getByText("هنوز دوستی نداری.")).toBeVisible();

    await page.getByLabel("ایمیل دوست").fill(emailB.toUpperCase());
    await page.getByRole("button", { name: "ارسال درخواست" }).click();
    await expect(page.getByRole("status")).toContainText("درخواست دوستی فرستاده شد");
    await expect(page.getByText("در انتظار پاسخ")).toBeVisible();

    // Re-sending the same request creates no second row.
    await page.getByLabel("ایمیل دوست").fill(emailB);
    await page.getByRole("button", { name: "ارسال درخواست" }).click();
    await expect(page.getByRole("status")).toContainText("از قبل در انتظار پاسخ");

    // 2. B accepts the incoming request.
    await signOut(page);
    await signIn(page, emailB);
    await page.goto("/friends");
    const incoming = page.locator('[data-testid^="incoming-"]').first();
    await expect(incoming).toContainText(nameA);
    await page.locator('[data-testid^="accept-"]').first().click();
    await expect(page.getByRole("status")).toContainText("پذیرفته شد");

    // 3. Seed this-week XP (and a stale 999 event that must be ignored).
    const [userA, userB] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { email: emailA }, select: { id: true } }),
      prisma.user.findUniqueOrThrow({ where: { email: emailB }, select: { id: true } }),
    ]);
    const weekAgoEightDays = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
    await prisma.xpEvent.createMany({
      data: [
        { userId: userA.id, amount: 10, reason: "e2e_social", sourceId: `a-now-${suffix}` },
        { userId: userB.id, amount: 40, reason: "e2e_social", sourceId: `b-now-${suffix}` },
        {
          userId: userB.id,
          amount: 999,
          reason: "e2e_social",
          sourceId: `b-old-${suffix}`,
          createdAt: weekAgoEightDays,
        },
      ],
    });

    // 4. B sees the two-person board and is ranked first.
    await page.goto("/leaderboard");
    await expect(page.getByRole("heading", { name: "لیدربورد هفتگی" })).toBeVisible();
    const rowA = page.getByTestId(`leaderboard-row-${userA.id}`);
    const rowB = page.getByTestId(`leaderboard-row-${userB.id}`);
    await expect(rowA).toContainText(nameA);
    await expect(rowA).toContainText("10");
    await expect(rowB).toContainText(nameB);
    await expect(rowB).toContainText("40");
    await expect(rowB).toHaveAttribute("aria-current", "true");
    await expect(page.getByTestId("leaderboard-empty")).toHaveCount(0);
    await expect(page.getByText("999")).toHaveCount(0);

    // 5. A sees the same board from the other side.
    await signOut(page);
    await signIn(page, emailA);
    await page.goto("/leaderboard");
    await expect(page.getByTestId(`leaderboard-row-${userA.id}`)).toHaveAttribute(
      "aria-current",
      "true",
    );
    await expect(page.getByTestId(`leaderboard-row-${userB.id}`)).toContainText("40");

    // 6. Removing the friend empties the board but keeps the viewer's row.
    await page.goto("/friends");
    await page.getByRole("button", { name: "حذف" }).first().click();
    await expect(page.getByRole("status")).toContainText("دوستی حذف شد");

    await page.goto("/leaderboard");
    await expect(page.getByTestId("leaderboard-empty")).toBeVisible();
    await expect(page.getByTestId(`leaderboard-row-${userA.id}`)).toBeVisible();
    await expect(page.getByTestId(`leaderboard-row-${userB.id}`)).toHaveCount(0);
  });
});
