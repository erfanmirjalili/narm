import "dotenv/config";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { answerAllQuestions } from "./answer-questions";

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
  await page.getByRole("button", { name: "ساخت حساب" }).click();
  await expect(page).toHaveURL(/\/courses/);

  // Give the learner an adopted companion so the share card must rasterize it.
  const user = await prisma.user.findUniqueOrThrow({
    where: { email },
    select: { id: true },
  });
  await prisma.pet.create({
    data: { userId: user.id, name: "نارنج", species: "CAT" },
  });

  await page.getByRole("link", { name: /مبانی طراحی سیستم/ }).click();
  await expect(
    page.getByRole("heading", { name: "مبانی طراحی سیستم" }),
  ).toBeVisible();
  await page.getByRole("link", { name: /مقیاس‌پذیری/ }).first().click();
  await expect(
    page.getByRole("heading", { name: "مقیاس‌پذیری (Scalability)" }),
  ).toBeVisible();

  await answerAllQuestions(page);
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

  for (const [format, width, height] of [
    ["og", 1200, 630],
    ["square", 1080, 1080],
    ["story", 1080, 1920],
  ] as const) {
    const card = await page.request.get(`${shareUrl}/card?format=${format}`);
    expect(card.status(), `share card ${format}`).toBe(200);
    expect(card.headers()["content-type"]).toContain("image/png");
    const cardBody = await card.body();
    expect(cardBody.length).toBeGreaterThan(10_000);
    expect(cardBody.readUInt32BE(16)).toBe(width);
    expect(cardBody.readUInt32BE(20)).toBe(height);
  }

  await page.getByRole("button", { name: "لغو این لینک عمومی" }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  const revoked = await page.goto(shareUrl);
  expect(revoked?.status()).toBe(404);
});
