import "dotenv/config";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * Opt-in result sharing end to end: a real quiz attempt creates a public page
 * only after the share button, the hidden-name choice is honoured, the OG card
 * renders, and the owner can revoke the link (after which it is gone).
 */
const prisma = new PrismaClient();
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const email = `e2e-share-${suffix}@narm.test`;

test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
});

test("shares a result with a hidden name, renders the card and revokes it", async ({
  page,
}) => {
  await page.goto("/register");
  await page.getByLabel("نام نمایشی").fill("کاربر آزمایشی");
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill("playwright-1405");
  await page.getByLabel("تکرار رمز عبور").fill("playwright-1405");
  await page.getByRole("button", { name: "ساخت حساب" }).click();
  await expect(page).toHaveURL(/\/courses/);

  await page.getByRole("link", { name: /مبانی طراحی سیستم/ }).click();
  await expect(
    page.getByRole("heading", { name: "مبانی طراحی سیستم" }),
  ).toBeVisible();
  await page.getByRole("link", { name: /مقیاس‌پذیری/ }).first().click();
  await expect(
    page.getByRole("heading", { name: "مقیاس‌پذیری (Scalability)" }),
  ).toBeVisible();

  const questionBlocks = page.locator("fieldset");
  const questionCount = await questionBlocks.count();
  expect(questionCount).toBeGreaterThan(0);
  for (let index = 0; index < questionCount; index += 1) {
    await questionBlocks.nth(index).locator('input[type="radio"]').first().check();
  }
  await page.getByRole("button", { name: "ارسال پاسخ‌ها" }).click();
  await expect(page.getByText(/نمرهٔ تو:/)).toBeVisible();

  // Nothing is public before this click; the option hides the first name.
  await page.getByLabel("نامم را در صفحه و تصویر نشان نده").check();
  await page.getByTestId("share-result-button").click();
  await expect(page).toHaveURL(/\/r\/[A-Za-z0-9_-]{32}$/);
  const shareUrl = page.url();

  await expect(page.getByText("نتیجهٔ کوییز")).toBeVisible();
  await expect(page.getByText("یک دانشجو در درس", { exact: false })).toBeVisible();
  await expect(page.getByText("کاربر آزمایشی")).toHaveCount(0);

  const card = await page.request.get(`${shareUrl}/card?format=og`);
  expect(card.status()).toBe(200);
  expect(card.headers()["content-type"]).toContain("image/png");

  await page.getByRole("button", { name: "لغو این لینک عمومی" }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  const revoked = await page.goto(shareUrl);
  expect(revoked?.status()).toBe(404);
});
