import "dotenv/config";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * Weekly leagues through the real UI: opt-in creates a group membership,
 * another same-tier learner joins the same group, weekly XP ranks the group,
 * and leaving removes the learner from the board (with no XP/streak change).
 */
const PASSWORD = "playwright-1405";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const emailA = `e2e-league-a-${suffix}@narm.test`;
const emailB = `e2e-league-b-${suffix}@narm.test`;
const nameA = `لیگ الف ${suffix}`;
const nameB = `لیگ ب ${suffix}`;
const prisma = new PrismaClient();

async function register(page: Page, name: string, email: string) {
  await page.goto("/register");
  await page.getByLabel("نام نمایشی").fill(name);
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill(PASSWORD);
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

test.describe.configure({ timeout: 120_000 });

test.afterAll(async () => {
  const testUsers = await prisma.user.findMany({
    where: { email: { in: [emailA, emailB] } },
    select: {
      leagueMemberships: { select: { groupId: true } },
    },
  });
  const groupIds = [
    ...new Set(
      testUsers.flatMap((user) =>
        user.leagueMemberships.map((membership) => membership.groupId),
      ),
    ),
  ];
  await prisma.user.deleteMany({ where: { email: { in: [emailA, emailB] } } });
  if (groupIds.length > 0) {
    await prisma.leagueGroup.deleteMany({
      where: { id: { in: groupIds }, memberships: { none: {} } },
    });
  }
  await prisma.$disconnect();
});

test.describe("weekly leagues", () => {
  test("guests are redirected to login", async ({ page }) => {
    await page.goto("/league");
    await expect(page).toHaveURL(/\/login\?next=/);
    await expect(
      page.getByRole("heading", { name: "ورود به نارم" }),
    ).toBeVisible();
  });

  test("opt in, share a group, rank by weekly XP, and leave", async ({ page }) => {
    await register(page, nameA, emailA);

    const rail = page.getByTestId("app-sidebar");
    await expect(
      rail.getByRole("link", { name: "لیگ هفتگی", exact: true }),
    ).toBeVisible();
    await rail.getByRole("link", { name: "لیگ هفتگی", exact: true }).click();
    await expect(page).toHaveURL(/\/league$/);
    await expect(
      page.getByRole("heading", { name: "لیگ‌های هفتگی", exact: true }),
    ).toBeVisible();
    await expect(page.getByTestId("league-join-card")).toBeVisible();
    await expect(page.getByTestId("league-member-view")).toHaveCount(0);
    await expect(page.getByTestId("league-tier-BRONZE")).toContainText(
      "سطح فعلی تو",
    );

    await page.getByTestId("league-join-button").click();
    await expect(page).toHaveURL(/\/league\?ok=joined/);
    await expect(page.getByRole("status")).toContainText(
      "به لیگ این هفته پیوستی",
    );
    await expect(page.getByTestId("league-join-card")).toHaveCount(0);
    await expect(page.getByTestId("league-member-view")).toBeVisible();
    await expect(page.getByTestId("league-member-view")).toContainText(
      "لیگ برنزی · گروه ۱",
    );
    await expect(
      page.locator('[data-testid^="league-row-"]'),
    ).toContainText(nameA);

    await signOut(page);
    await register(page, nameB, emailB);
    await page.goto("/league");
    await page.getByTestId("league-join-button").click();
    await expect(page).toHaveURL(/\/league\?ok=joined/);
    await expect(page.getByTestId("league-member-view")).toContainText(
      "لیگ برنزی · گروه ۱",
    );

    const rows = page.locator('[data-testid^="league-row-"]');
    await expect(rows).toHaveCount(2);
    await expect(rows.filter({ hasText: nameA })).toHaveCount(1);
    await expect(rows.filter({ hasText: nameB })).toHaveCount(1);

    const [userA, userB] = await Promise.all([
      prisma.user.findUniqueOrThrow({
        where: { email: emailA },
        select: { id: true },
      }),
      prisma.user.findUniqueOrThrow({
        where: { email: emailB },
        select: { id: true },
      }),
    ]);
    await prisma.xpEvent.createMany({
      data: [
        {
          userId: userA.id,
          amount: 30,
          reason: "lesson_completed",
          sourceId: `league-e2e-a-${suffix}`,
        },
        {
          userId: userB.id,
          amount: 50,
          reason: "lesson_completed",
          sourceId: `league-e2e-b-${suffix}`,
        },
      ],
    });

    await page.reload();
    const ranked = page.locator('[data-testid^="league-row-"]');
    await expect(ranked).toHaveCount(2);
    await expect(ranked.nth(0)).toContainText(nameB);
    await expect(ranked.nth(0)).toContainText("۵۰");
    await expect(ranked.nth(1)).toContainText(nameA);
    await expect(ranked.nth(1)).toContainText("۳۰");
    await expect(page.getByTestId("league-member-view")).toContainText("#۱");

    await page.getByTestId("league-leave-button").click();
    await expect(page).toHaveURL(/\/league\?ok=left/);
    await expect(page.getByRole("status")).toContainText(
      "از لیگ این هفته خارج شدی",
    );
    await expect(page.getByTestId("league-join-card")).toBeVisible();
    await expect(page.getByTestId("league-member-view")).toHaveCount(0);

    // The remaining member no longer sees the learner who left.
    await signOut(page);
    await signIn(page, emailA);
    await page.goto("/league");
    await expect(page.locator('[data-testid^="league-row-"]')).toHaveCount(1);
    await expect(page.getByTestId("league-member-view")).toContainText(nameA);
    await expect(page.getByTestId("league-member-view")).not.toContainText(
      nameB,
    );
    await expect(page.getByTestId("league-member-view")).toContainText(
      "هنوز کسی در گروهت نیست",
    );
  });
});
