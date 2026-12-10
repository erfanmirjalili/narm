import "dotenv/config";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * S4-B through the real UI: an admin sees the aggregated learning numbers for a
 * throwaway course whose attempts are created directly in the database. A
 * learner is redirected away from the admin-only page.
 */
const DEMO_PASSWORD = "narm-dev-1405";
const prisma = new PrismaClient();
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

let courseId = "";
let lessonId = "";
let hardQuestionId = "";
let easyQuestionId = "";
const userIds: string[] = [];

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page).toHaveURL(/\/courses/);
}

test.beforeAll(async () => {
  const users = await Promise.all(
    Array.from({ length: 5 }, (_, index) =>
      prisma.user.create({
        data: {
          email: `e2e-analytics-${index}-${suffix}@narm.test`,
          name: `E2E Analytics ${index}`,
        },
        select: { id: true },
      }),
    ),
  );
  userIds.push(...users.map((user) => user.id));

  const course = await prisma.course.create({
    data: {
      slug: `e2e-analytics-course-${suffix}`,
      title: `دورهٔ تحلیل E2E ${suffix}`,
      status: "PUBLISHED",
    },
    select: { id: true },
  });
  courseId = course.id;

  const lesson = await prisma.lesson.create({
    data: {
      courseId,
      slug: `e2e-analytics-lesson-${suffix}`,
      title: `درس تحلیل E2E ${suffix}`,
      content: "محتوای تست E2E تحلیل",
      order: 0,
    },
    select: { id: true },
  });
  lessonId = lesson.id;

  const [hard, easy] = await Promise.all([
    prisma.question.create({
      data: {
        lessonId,
        prompt: `سؤال سخت E2E ${suffix}`,
        type: "SHORT_TEXT",
        acceptedAnswers: ["پاسخ"],
        order: 0,
      },
      select: { id: true },
    }),
    prisma.question.create({
      data: {
        lessonId,
        prompt: `سؤال آسان E2E ${suffix}`,
        type: "SHORT_TEXT",
        acceptedAnswers: ["پاسخ"],
        order: 1,
      },
      select: { id: true },
    }),
  ]);
  hardQuestionId = hard.id;
  easyQuestionId = easy.id;

  // 5 unique attempters, 3 of them completed => 60% completion.
  const specs = [
    { userId: userIds[0]!, score: 3, completed: true },
    { userId: userIds[1]!, score: 6, completed: true },
    { userId: userIds[2]!, score: 0, completed: true },
    { userId: userIds[3]!, score: 4, completed: false },
    { userId: userIds[4]!, score: 5, completed: false },
  ];

  for (const spec of specs) {
    const attempt = await prisma.lessonAttempt.create({
      data: {
        userId: spec.userId,
        lessonId,
        score: spec.score,
        maxScore: 6,
        completedAt: spec.completed ? new Date() : null,
      },
      select: { id: true },
    });

    await prisma.attemptAnswer.createMany({
      data: [
        {
          attemptId: attempt.id,
          questionId: hardQuestionId,
          textAnswer: "غلط",
          isCorrect: false,
        },
        {
          attemptId: attempt.id,
          questionId: easyQuestionId,
          textAnswer: spec.userId === userIds[0] ? "غلط" : "درست",
          isCorrect: spec.userId !== userIds[0],
        },
      ],
    });
  }
});

test.afterAll(async () => {
  if (courseId) {
    await prisma.course.deleteMany({ where: { id: courseId } });
  }
  if (userIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
  await prisma.$disconnect();
});

test("an admin sees completion, hard questions and DAU", async ({ page }) => {
  await signIn(page, "admin@narm.dev");

  await page.getByRole("link", { name: "تحلیل", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/analytics/);
  await expect(
    page.getByRole("heading", { name: "تحلیل یادگیری" }),
  ).toBeVisible();

  await expect(page.getByTestId("analytics-attempts")).toBeVisible();
  await expect(page.getByTestId("analytics-active-users")).toBeVisible();

  const lessonRow = page.getByTestId(`analytics-lesson-${lessonId}`);
  await expect(lessonRow).toBeVisible();
  await expect(lessonRow.getByText(`درس تحلیل E2E ${suffix}`)).toBeVisible();
  await expect(lessonRow.getByText("۵", { exact: true })).toBeVisible();
  await expect(lessonRow.getByText("۳", { exact: true })).toBeVisible();
  await expect(lessonRow.getByText("۶۰٪", { exact: true })).toBeVisible();

  const hard = page.getByTestId(`analytics-hard-${hardQuestionId}`);
  await expect(hard).toBeVisible();
  await expect(hard.getByText(`سؤال سخت E2E ${suffix}`)).toBeVisible();
  await expect(hard.getByText(/۱۰۰٪/)).toBeVisible();
  await expect(page.getByTestId(`analytics-hard-${easyQuestionId}`)).toHaveCount(0);

  // Switching the range keeps the page usable and the data scoped.
  await page.getByRole("link", { name: "۷ روز" }).click();
  await expect(page).toHaveURL(/days=7/);
  await expect(page.getByTestId(`analytics-lesson-${lessonId}`)).toBeVisible();
});

test("a learner cannot open the analytics panel", async ({ page }) => {
  await signIn(page, "learner@narm.dev");
  await page.goto("/admin/analytics");

  await expect(page).toHaveURL(/\/courses\?error=forbidden/);
  await expect(
    page.getByRole("heading", { name: "تحلیل یادگیری" }),
  ).toHaveCount(0);
});
