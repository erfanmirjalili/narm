import "dotenv/config";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * S4-A through the real UI: an admin sees metered AI usage, can suspend a
 * user's AI access and restore it. The suspended user row is created directly
 * in the database so the seeded demo accounts stay untouched.
 */
const DEMO_PASSWORD = "narm-dev-1405";
const prisma = new PrismaClient();
const suffix = `${Date.now()}`;
const targetEmail = `e2e-ai-usage-${suffix}@narm.test`;

let targetId = "";
let previousSetting: Awaited<
  ReturnType<typeof prisma.aiSetting.findUnique>
> = null;

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page).toHaveURL(/\/courses/);
}

test.beforeAll(async () => {
  previousSetting = await prisma.aiSetting.findUnique({
    where: { id: "global" },
  });

  const user = await prisma.user.create({
    data: { email: targetEmail, name: "E2E AI Target" },
    select: { id: true },
  });
  targetId = user.id;

  await prisma.aiUsageLog.create({
    data: {
      userId: targetId,
      feature: "tutor",
      provider: "openai",
      model: "e2e-metered-model",
      status: "OK",
      promptTokens: 800_000,
      completionTokens: 199_000,
      totalTokens: 999_000,
      latencyMs: 900,
      attempts: 1,
    },
  });
});

test.afterAll(async () => {
  if (previousSetting) {
    await prisma.aiSetting.upsert({
      where: { id: "global" },
      create: {
        id: "global",
        requestsPerMinute: previousSetting.requestsPerMinute,
        dailyTokenBudget: previousSetting.dailyTokenBudget,
        tutorEnabled: previousSetting.tutorEnabled,
        feedbackEnabled: previousSetting.feedbackEnabled,
        updatedById: previousSetting.updatedById,
      },
      update: {
        requestsPerMinute: previousSetting.requestsPerMinute,
        dailyTokenBudget: previousSetting.dailyTokenBudget,
        tutorEnabled: previousSetting.tutorEnabled,
        feedbackEnabled: previousSetting.feedbackEnabled,
        updatedById: previousSetting.updatedById,
      },
    });
  } else {
    await prisma.aiSetting.deleteMany({ where: { id: "global" } });
  }

  if (targetId) {
    await prisma.user.deleteMany({ where: { id: targetId } });
  }
  await prisma.$disconnect();
});

test("an admin suspends and restores metered AI for a heavy user", async ({
  page,
}) => {
  await signIn(page, "admin@narm.dev");

  await page.getByRole("link", { name: "مصرف AI", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "مصرف و هزینهٔ AI" }),
  ).toBeVisible();

  const row = page.getByTestId(`ai-user-${targetId}`);
  await expect(row).toBeVisible();
  await expect(row.getByText(/E2E AI Target/)).toBeVisible();

  await row.getByLabel("دلیل محدودسازی").fill("مصرف غیرعادی در تست E2E");
  await row.getByRole("button", { name: "محدودکردن AI" }).click();

  await expect(
    page.getByRole("status").filter({ hasText: "محدود شد" }),
  ).toBeVisible();

  const blockedRow = page.getByTestId(`ai-user-${targetId}`);
  await expect(blockedRow.getByText(/محدود از/)).toBeVisible();
  await expect(blockedRow.getByText(/مصرف غیرعادی در تست E2E/)).toBeVisible();

  await blockedRow.getByRole("button", { name: "فعال‌کردن دوبارهٔ AI" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "دوباره فعال" }),
  ).toBeVisible();

  const restored = await prisma.user.findUniqueOrThrow({
    where: { id: targetId },
    select: { aiBlockedAt: true },
  });
  expect(restored.aiBlockedAt).toBeNull();
});

test("a learner cannot open the AI usage panel", async ({ page }) => {
  await signIn(page, "learner@narm.dev");
  await page.goto("/admin/ai-usage");

  await expect(page).toHaveURL(/\/courses\?error=forbidden/);
  await expect(
    page.getByRole("heading", { name: "مصرف و هزینهٔ AI" }),
  ).toHaveCount(0);
});

test("an admin saves global limits and feature switches", async ({ page }) => {
  await signIn(page, "admin@narm.dev");
  await page.getByRole("link", { name: "مصرف AI", exact: true }).click();

  const form = page.getByTestId("ai-settings-form");
  await expect(form).toBeVisible();

  await page.locator("#ai-requests-per-minute").fill("7");
  await page.locator("#ai-daily-token-budget").fill("5000");
  await page
    .getByRole("checkbox", { name: /بازخورد کیفی پاسخ کوتاه/ })
    .uncheck();
  await form.getByRole("button", { name: "ذخیرهٔ تنظیمات" }).click();

  await expect(
    page.getByRole("status").filter({ hasText: "تنظیمات" }),
  ).toBeVisible();

  await page.reload();
  await expect(page.locator("#ai-requests-per-minute")).toHaveValue("7");
  await expect(page.locator("#ai-daily-token-budget")).toHaveValue("5000");
  await expect(
    page.getByRole("checkbox", { name: /مربی AI/ }),
  ).toBeChecked();
  await expect(
    page.getByRole("checkbox", { name: /بازخورد کیفی پاسخ کوتاه/ }),
  ).not.toBeChecked();

  const saved = await prisma.aiSetting.findUniqueOrThrow({
    where: { id: "global" },
    select: {
      requestsPerMinute: true,
      dailyTokenBudget: true,
      tutorEnabled: true,
      feedbackEnabled: true,
    },
  });
  expect(saved).toEqual({
    requestsPerMinute: 7,
    dailyTokenBudget: 5000,
    tutorEnabled: true,
    feedbackEnabled: false,
  });
});
