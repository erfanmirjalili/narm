import "dotenv/config";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * S3-G through the real UI: a short-answer response still gets its deterministic
 * score, then shows qualitative feedback that was persisted on the attempt.
 * The default provider is the deterministic mock, so the test never calls out.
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

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("a short answer gets qualitative feedback and keeps its deterministic score", async ({
  page,
}) => {
  const suffix = Date.now();
  const email = `e2e-feedback-${suffix}@narm.test`;

  await register(page, "کاربر بازخورد", email);
  await page.goto("/courses/system-design-basics/lessons/caching");
  await expect(
    page.getByRole("heading", { name: "کش (Caching)" }),
  ).toBeVisible();

  // Variant one mixes choice questions with a TTL short answer.
  const blocks = page.locator("fieldset");
  const count = await blocks.count();
  expect(count).toBeGreaterThan(0);

  for (let index = 0; index < count; index += 1) {
    const block = blocks.nth(index);
    const radios = block.locator('input[type="radio"]');
    if ((await radios.count()) > 0) {
      await radios.first().check();
    } else {
      await block.getByLabel("پاسخ کوتاه").fill("TTL");
    }
  }

  await page.getByRole("button", { name: "ارسال پاسخ‌ها" }).click();

  // The deterministic score is decided before the AI: 2 of 3 in this variant.
  const resultCard = page.locator("section[aria-live='polite']");
  await expect(resultCard.getByText(/نمرهٔ تو:/)).toBeVisible();
  await expect(resultCard.getByText(/XP گرفتی/)).toBeVisible();

  const feedback = page.getByTestId("short-answer-feedback");
  await expect(feedback).toHaveCount(1);
  await expect(feedback.getByText("بازخورد نوشتاری")).toBeVisible();
  await expect(feedback).toContainText("قدم بعدی:");
  await expect(feedback).not.toHaveText("");

  // Feedback was persisted with the answer, so replays and future views keep it.
  const user = await prisma.user.findUniqueOrThrow({
    where: { email },
    select: { id: true },
  });
  const attempt = await prisma.lessonAttempt.findFirstOrThrow({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: {
      score: true,
      maxScore: true,
      answers: {
        select: {
          isCorrect: true,
          feedback: true,
          question: { select: { type: true } },
        },
      },
    },
  });

  expect(attempt.score).toBe(2);
  expect(attempt.maxScore).toBe(3);

  const shortAnswer = attempt.answers.find(
    (answer) => answer.question.type === "SHORT_TEXT",
  );
  expect(shortAnswer?.isCorrect).toBe(true);
  expect(shortAnswer?.feedback).toMatchObject({
    source: "ai",
  });
});
