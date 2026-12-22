import { expect, test, type Page } from "@playwright/test";
import "dotenv/config";
import { PrismaClient } from "@prisma/client";

/**
 * S3-E: authoring + moderation.
 *
 * A teacher writes a draft, the draft stays invisible to learners, and only an
 * admin decision flips the course to PUBLISHED. A rejection returns the course
 * to the teacher with the review note. Every case uses the seeded demo
 * accounts because registration always creates learners.
 */
const DEMO_PASSWORD = "narm-dev-1405";
const prisma = new PrismaClient();
const SLUG_PREFIX = "e2e-authoring";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page).toHaveURL(/\/courses/);
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "منوی حساب کاربری" }).click();
  await page.getByRole("button", { name: "خروج از حساب" }).click();
  await page.waitForURL((url) => url.pathname === "/");
}

test.afterAll(async () => {
  await prisma.course.deleteMany({ where: { slug: { startsWith: SLUG_PREFIX } } });
  await prisma.$disconnect();
});

test.describe("authoring and moderation", () => {
  test("role entry points are visible to teachers and hidden from learners", async ({
    page,
  }) => {
    await signIn(page, "teacher@narm.dev");
    await expect(
      page.getByRole("link", { name: "پنل معلم", exact: true }),
    ).toBeVisible();

    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: "پنل معلم", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /دورهٔ جدید/ }),
    ).toBeVisible();

    await signOut(page);

    await signIn(page, "learner@narm.dev");
    await expect(
      page.getByRole("link", { name: "پنل معلم", exact: true }),
    ).toHaveCount(0);

    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: "پنل معلم", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: /دورهٔ جدید/ }),
    ).toHaveCount(0);
  });

  test("admins land on moderation and have no learner progress entry", async ({
    page,
  }) => {
    await signIn(page, "admin@narm.dev");

    await expect(
      page.getByRole("link", { name: "بازبینی", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "پیشرفت من", exact: true }),
    ).toHaveCount(0);

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/admin\/moderation/);
    await expect(
      page.getByRole("heading", { name: /صف بازبینی/ }),
    ).toBeVisible();
  });

  test("learners are redirected away from teacher and admin tools", async ({
    page,
  }) => {
    await signIn(page, "learner@narm.dev");

    await page.goto("/teacher/courses");
    await expect(page).toHaveURL(/\/courses\?error=forbidden/);

    await page.goto("/admin/moderation");
    await expect(page).toHaveURL(/\/courses\?error=forbidden/);

    await page.goto("/teacher/courses/new");
    await expect(page).toHaveURL(/\/courses\?error=forbidden/);
  });

  test("teacher authors a draft, learner cannot see it, admin publishes it", async ({
    page,
  }) => {
    const suffix = Date.now();
    const slug = `${SLUG_PREFIX}-${suffix}`;
    const title = `دورهٔ آزمایشی ${suffix}`;
    const lessonSlug = `lesson-${suffix}`;

    // 1. Teacher creates the draft metadata.
    await signIn(page, "teacher@narm.dev");
    await page.goto("/teacher/courses/new");
    await page.getByLabel("عنوان دوره").fill(title);
    await page.getByLabel("شناسهٔ کوتاه (slug)").fill(slug);
    await page.getByLabel("توضیح").fill("دورهٔ ساخته‌شده در تست E2E.");
    await page.getByRole("button", { name: "ساخت پیش‌نویس" }).click();

    await expect(page).toHaveURL(new RegExp(`/teacher/courses/${slug}/edit`));
    await expect(page.getByTestId("course-status")).toHaveText("پیش‌نویس");

    // An empty draft cannot be submitted yet; the guidance is shown instead.
    await expect(
      page.getByRole("button", { name: "ارسال برای بازبینی" }),
    ).toHaveCount(0);
    await expect(
      page.getByText("برای ارسال به بازبینی، حداقل یک درس با یک سؤال لازم است."),
    ).toBeVisible();

    // 2. Add a lesson.
    await page.locator("summary").filter({ hasText: "افزودن درس" }).click();
    await page.getByLabel("عنوان درس").fill("درس آزمایشی");
    await page.getByLabel("شناسهٔ درس").fill(lessonSlug);
    await page
      .getByLabel("متن درس")
      .fill("کش کردن پاسخ‌ها زمان پاسخ‌دهی را کم می‌کند و بار پایگاه داده را پایین می‌آورد.");
    await page.getByRole("button", { name: "افزودن درس" }).click();

    await expect(page.getByRole("heading", { name: /درس آزمایشی/ })).toBeVisible();
    await expect(page.getByText("درس اضافه شد.")).toBeVisible();

    // 3. Add one single-choice question inside the new lesson.
    await page.locator("summary").filter({ hasText: "افزودن سؤال" }).first().click();
    await page.getByLabel("متن سؤال").fill("سود اصلی کش کردن پاسخ‌ها چیست؟");
    await page.getByLabel("توضیح پاسخ").fill("کاهش زمان پاسخ‌دهی.");
    await page.getByLabel("گزینهٔ ۱", { exact: true }).fill("کاهش زمان پاسخ‌دهی");
    await page.getByLabel("گزینهٔ ۲", { exact: true }).fill("افزایش مصرف حافظهٔ دائمی");
    await page.getByRole("button", { name: "افزودن سؤال" }).click();

    await expect(page.getByText("سؤال اضافه شد.")).toBeVisible();
    await expect(page.getByText("سود اصلی کش کردن پاسخ‌ها چیست؟")).toBeVisible();

    // 3b. A fill-in-the-blank question with accepted answers and a
    //     concept-graded short answer both round-trip through the form.
    await page.locator("summary").filter({ hasText: "افزودن سؤال" }).first().click();
    await page.getByLabel("نوع سؤال").selectOption("FILL_BLANK");
    await page
      .getByLabel("متن سؤال")
      .fill("در الگوی ______ نوشتن هم‌زمان در کش و دیتابیس انجام می‌شود.");
    await page.getByLabel("توضیح پاسخ").fill("Write Through نوشتن را هم‌زمان در هر دو لایه انجام می‌دهد.");
    await page
      .getByLabel(/پاسخ‌های پذیرفته‌شده/)
      .fill("Write Through\nنوشتن هم‌زمان");
    await page.getByRole("button", { name: "افزودن سؤال" }).click();
    await expect(
      page.getByText("در الگوی ______ نوشتن هم‌زمان در کش و دیتابیس انجام می‌شود."),
    ).toBeVisible();

    await page.locator("summary").filter({ hasText: "افزودن سؤال" }).first().click();
    await page.getByLabel("نوع سؤال").selectOption("SHORT_TEXT");
    await page
      .getByLabel("متن سؤال")
      .fill("چرا کش بدون باطل‌سازی می‌تواند دادهٔ کهنه نشان دهد؟");
    await page
      .getByLabel("توضیح پاسخ")
      .fill("اگر ورودی کش بعد از نوشتن نسخهٔ جدید باطل یا منقضی نشود، دادهٔ قدیمی می‌ماند.");
    await page
      .getByLabel(/مفاهیم کلیدی توضیح کوتاه/)
      .fill("کهنه|قدیمی|stale\nباطل|انقضا|حذف");
    await page.getByRole("button", { name: "افزودن سؤال" }).click();
    await expect(
      page.getByText("چرا کش بدون باطل‌سازی می‌تواند دادهٔ کهنه نشان دهد؟"),
    ).toBeVisible();
    await expect(page.getByText(/مفاهیم کلیدی:.*کهنه/)).toBeVisible();

    // 4. Submit for review: the teacher may not edit afterwards.
    await page.getByRole("button", { name: "ارسال برای بازبینی" }).click();
    await expect(page.getByTestId("course-status")).toHaveText("در انتظار بازبینی");

    // 5. A learner does not see the draft in the catalogue and gets a 404 on
    //    the direct URL, even though the course exists.
    await signOut(page);
    await signIn(page, "learner@narm.dev");
    await page.goto("/courses");
    await expect(page.getByText(title)).toHaveCount(0);

    // Direct URL renders the not-found boundary with no course content. (Next
    // may keep HTTP 200 when the shell already streamed, so the UI is the proof.)
    await page.goto(`/courses/${slug}`);
    await expect(page.getByRole("heading", { name: "این صفحه پیدا نشد" })).toBeVisible();
    await expect(page.getByText(title)).toHaveCount(0);

    // 6. The admin approves it from the moderation queue.
    await signOut(page);
    await signIn(page, "admin@narm.dev");
    await page.goto("/admin/moderation");

    const pending = page.getByTestId(`pending-${slug}`);
    await expect(pending).toContainText(title);
    await pending.getByRole("button", { name: "تأیید و انتشار" }).click();
    await expect(page.getByRole("status")).toContainText("منتشر شد");
    await expect(page.getByText(title).last()).toBeVisible();

    // 7. Now the learner sees it in the catalogue and can open it.
    await signOut(page);
    await signIn(page, "learner@narm.dev");
    await page.goto("/courses");
    await expect(page.getByRole("link", { name: new RegExp(title) })).toBeVisible();

    const liveResponse = await page.goto(`/courses/${slug}`);
    expect(liveResponse?.ok()).toBe(true);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
  });

  test("rejection returns the course to the teacher with a note", async ({
    page,
  }) => {
    const suffix = Date.now();
    const slug = `${SLUG_PREFIX}-reject-${suffix}`;
    const title = `دورهٔ ردشده ${suffix}`;

    const teacher = await prisma.user.findUniqueOrThrow({
      where: { email: "teacher@narm.dev" },
      select: { id: true },
    });

    // Seed a course that is already waiting for review.
    await prisma.course.create({
      data: {
        slug,
        title,
        description: "دورهٔ آمادهٔ بازبینی.",
        status: "PENDING_REVIEW",
        authorId: teacher.id,
        lessons: {
          create: {
            slug: `lesson-${suffix}`,
            title: "درس بازبینی",
            content: "محتوای این درس برای بازبینی ارسال شده است.",
            order: 1,
            xpReward: 10,
            questions: {
              create: {
                type: "TRUE_FALSE",
                prompt: "این جمله برای بازبینی درست است.",
                explanation: "توضیح.",
                order: 1,
                variant: 1,
                options: {
                  create: [
                    { text: "درست", isCorrect: true, order: 1 },
                    { text: "نادرست", isCorrect: false, order: 2 },
                  ],
                },
              },
            },
          },
        },
      },
    });

    // The admin rejects it with a note.
    await signIn(page, "admin@narm.dev");
    await page.goto("/admin/moderation");
    const pending = page.getByTestId(`pending-${slug}`);
    await pending
      .getByPlaceholder("یادداشت رد (برای معلم)")
      .fill("توضیح درس کافی نیست.");
    await pending.getByRole("button", { name: "رد با یادداشت" }).click();
    await expect(page.getByRole("status")).toContainText("برگشت");

    // The teacher sees the note, the draft is editable again and can be
    // resubmitted.
    await signOut(page);
    await signIn(page, "teacher@narm.dev");
    await page.goto(`/teacher/courses/${slug}/edit`);
    await expect(page.getByTestId("course-status")).toHaveText("پیش‌نویس");
    await expect(page.getByText("توضیح درس کافی نیست.")).toBeVisible();
    await expect(page.getByRole("button", { name: "ارسال برای بازبینی" })).toBeVisible();

    await page.getByRole("button", { name: "ارسال برای بازبینی" }).click();
    await expect(page.getByTestId("course-status")).toHaveText("در انتظار بازبینی");

    const audit = await prisma.auditLog.findMany({
      where: { targetId: (await prisma.course.findUniqueOrThrow({ where: { slug }, select: { id: true } })).id },
      select: { action: true, actorId: true },
    });
    expect(audit.map((entry) => entry.action)).toEqual(
      expect.arrayContaining(["COURSE_REJECTED", "COURSE_SUBMITTED"]),
    );
  });
});
