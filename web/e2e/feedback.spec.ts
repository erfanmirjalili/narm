import "dotenv/config";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

import { answerAllQuestions } from "./answer-questions";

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

  // Variant one mixes choice questions with fill-blank and two short answers.
  await answerAllQuestions(page, "پاسخ آزمایشی", async ({ index, retry, block, fill }) => {
    if (retry) {
      await fill();
      return;
    }
    const radios = block.locator(
      'input[type="radio"]:not([name^="confidence-"])',
    );
    if ((await radios.count()) > 0) {
      const labels = block.locator(
        'label:has(input[type="radio"]:not([name^="confidence-"]))',
      );
      const optionTexts = [];
      for (let optionIndex = 0; optionIndex < (await labels.count()); optionIndex += 1) {
        optionTexts.push((await labels.nth(optionIndex).innerText()).trim());
      }
      const correctText =
        index === 0 ? "Cache Aside" : "نادرست";
      const correctIndex = optionTexts.findIndex((text) => text.includes(correctText));
      expect(correctIndex, `option ${correctText}`).toBeGreaterThanOrEqual(0);
      await radios.nth(correctIndex).check();
    } else if ((await block.locator("textarea").count()) > 0) {
      if (index === 2) {
        await block.getByLabel("توضیح کوتاه").fill("TTL");
      } else {
        await block
          .getByLabel("توضیح کوتاه")
          .fill("وقتی کش باطل یا منقضی نشود، داده کهنه می‌ماند.");
      }
    } else {
      await block.getByLabel("پاسخ جای خالی").fill("Write Through");
    }
  });

  await page.getByRole("button", { name: "ارسال پاسخ‌ها" }).click();

  // The deterministic score is decided before the AI: 5 of 5 in this variant.
  const resultCard = page.locator("section[aria-live='polite']");
  await expect(resultCard.getByText(/نمرهٔ تو:/)).toBeVisible();
  await expect(resultCard.getByText(/XP گرفتی/)).toBeVisible();

  const feedback = page.getByTestId("short-answer-feedback");
  await expect(feedback).toHaveCount(2);
  await expect(feedback.first().getByText("بازخورد نوشتاری")).toBeVisible();
  await expect(feedback.first()).toContainText("قدم بعدی:");
  await expect(feedback.first()).not.toHaveText("");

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

  expect(attempt.score).toBe(5);
  expect(attempt.maxScore).toBe(5);

  const shortAnswers = attempt.answers.filter(
    (answer) => answer.question.type === "SHORT_TEXT",
  );
  expect(shortAnswers).toHaveLength(2);
  for (const shortAnswer of shortAnswers) {
    expect(shortAnswer.isCorrect).toBe(true);
    expect(shortAnswer.feedback).toMatchObject({ source: "ai" });
  }
});
