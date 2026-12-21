import "dotenv/config";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

test.afterAll(async () => {
  await prisma.$disconnect();
});

test("review serves recent mistakes, pays once and stays useful for practice", async ({
  page,
}) => {
  const email = `e2e-review-${Date.now()}@narm.test`;

  await page.goto("/register");
  await page.getByLabel("نام نمایشی").fill("کاربر مرور");
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill("playwright-1405");
  await page.getByLabel("تکرار رمز عبور").fill("playwright-1405");
  await page.getByRole("button", { name: "ساخت حساب" }).click();
  await expect(page).toHaveURL(/\/courses/);

  // Seed three recent wrong answers for this learner. They span lessons so the
  // test does not depend on any single lesson having three questions.
  const user = await prisma.user.findUniqueOrThrow({
    where: { email },
    select: { id: true },
  });
  const questions = await prisma.question.findMany({
    where: {
      variant: 1,
      type: { in: ["SINGLE_CHOICE", "TRUE_FALSE"] },
      lesson: { course: { status: "PUBLISHED" } },
    },
    orderBy: [{ lesson: { order: "asc" } }, { order: "asc" }],
    take: 3,
    select: {
      id: true,
      lessonId: true,
      options: { select: { id: true, isCorrect: true } },
    },
  });
  expect(questions).toHaveLength(3);

  const byLesson = new Map<string, typeof questions>();
  for (const question of questions) {
    const group = byLesson.get(question.lessonId) ?? [];
    group.push(question);
    byLesson.set(question.lessonId, group);
  }

  for (const [lessonId, lessonQuestions] of byLesson) {
    await prisma.lessonAttempt.create({
      data: {
        userId: user.id,
        lessonId,
        score: 0,
        maxScore: lessonQuestions.length,
        variant: 1,
        completedAt: new Date(),
        answers: {
          create: lessonQuestions.map((question) => ({
            questionId: question.id,
            optionId: question.options.find((option) => !option.isCorrect)!.id,
            isCorrect: false,
          })),
        },
      },
    });
  }

  // The dashboard offers the review once three mistakes are available.
  await page.goto("/dashboard");
  await expect(page.getByText("مرور اشتباه‌ها", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "شروع مرور" }).click();
  await expect(page).toHaveURL(/\/review/);
  await expect(
    page.getByRole("heading", { name: "مرور اشتباه‌ها", exact: true }),
  ).toBeVisible();

  const correctOptionIds = questions.map(
    (question) => question.options.find((option) => option.isCorrect)!.id,
  );

  async function answerAllCorrectly() {
    for (const optionId of correctOptionIds) {
      await page.locator(`input[type="radio"][value="${optionId}"]`).check();
    }
    await page.getByRole("button", { name: "ارسال پاسخ‌های مرور" }).click();
  }

  await answerAllCorrectly();

  await expect(page.getByText(/نتیجهٔ مرور:/)).toBeVisible();
  await expect(page.getByText(/\+15 XP گرفتی/)).toBeVisible();
  await expect(page.getByText("درست بود").first()).toBeVisible();

  // Practice again: the same mistakes can be reviewed, but XP is once per question.
  await page.getByRole("button", { name: "مرور دوباره" }).click();
  await expect(page.getByRole("button", { name: "ارسال پاسخ‌های مرور" })).toBeVisible();
  await answerAllCorrectly();

  await expect(page.getByText(/نتیجهٔ مرور:/)).toBeVisible();
  await expect(
    page.getByText(/قبلاً XP مرور گرفته‌اند/),
  ).toBeVisible();
});
