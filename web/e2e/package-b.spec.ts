import "dotenv/config";
import bcrypt from "bcryptjs";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { answerAllQuestions, rateConfidence as rateConfidenceInQuiz } from "./answer-questions";

/**
 * Package B end to end: personal tools (error notebook + calibration), weekly
 * plan, opt-in saved Arena profile, Arena comparison, study pacts, the
 * read-only pet learning mirror and the course path. Every test uses isolated
 * accounts and removes them afterwards.
 */
const prisma = new PrismaClient();
const PASSWORD = "playwright-1405";
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const createdEmails: string[] = [];

const faFormat = new Intl.NumberFormat("fa-IR");
function fa(value: number): string {
  return faFormat.format(value);
}

function emailOf(tag: string): string {
  const email = `e2e-pb-${tag}-${suffix}@narm.test`;
  createdEmails.push(email);
  return email;
}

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

async function createUser(email: string, name: string): Promise<string> {
  const passwordHash = await bcrypt.hash(PASSWORD, 10);
  const user = await prisma.user.create({
    data: { email, name, passwordHash },
    select: { id: true },
  });
  createdEmails.push(email);
  return user.id;
}

async function playArena(page: Page, slug: string, choices: number[]) {
  await page.goto(`/arena/${slug}`);
  await expect(page.getByTestId("arena-runner")).toBeVisible();

  for (let index = 0; index < choices.length; index += 1) {
    await page.locator("fieldset label").nth(choices[index]!).click();
    await page.getByRole("button", { name: "ثبت این تصمیم" }).click();
    await expect(page.getByTestId("arena-outcome")).toBeVisible();
    const isLast = index === choices.length - 1;
    await page
      .getByRole("button", { name: isLast ? "دیدن نتیجه" : "تصمیم بعدی" })
      .click();
  }
}

/** Opens the first seed lesson in "مبانی طراحی سیستم" and submits its quiz. */
async function completeLesson(page: Page, rateConfidence = false) {
  await page.goto("/courses");
  await page.getByRole("link", { name: /مبانی طراحی سیستم/ }).click();
  await expect(
    page.getByRole("heading", { name: "مبانی طراحی سیستم" }),
  ).toBeVisible();
  await page.getByRole("link", { name: /مقیاس‌پذیری/ }).first().click();
  await expect(
    page.getByRole("heading", { name: "مقیاس‌پذیری (Scalability)" }),
  ).toBeVisible();

  if (rateConfidence) {
    await answerAllQuestions(page, "پاسخ آزمایشی", async ({ retry, block, fill }) => {
      await fill();
      if (!retry) await rateConfidenceInQuiz(block);
    });
  } else {
    await answerAllQuestions(page);
  }

  await page.getByRole("button", { name: "ارسال پاسخ‌ها" }).click();
  await expect(page.getByText(/نمرهٔ تو:/)).toBeVisible();
}

test.describe.configure({ timeout: 120_000 });

test.afterAll(async () => {
  if (createdEmails.length > 0) {
    await prisma.user.deleteMany({ where: { email: { in: createdEmails } } });
  }
  await prisma.$disconnect();
});

test.describe("Package B personal learning tools", () => {
  test("confidence ratings feed the error notebook rule and calibration page", async ({
    page,
  }) => {
    const email = emailOf("tools");
    await register(page, "کاربر دفتر", email);

    await completeLesson(page, true);
    const feedback = page.getByTestId("quiz-calibration-feedback");
    await expect(feedback).toBeVisible();
    await expect(feedback).toHaveAttribute("data-tone", "overconfident");

    const user = await prisma.user.findUniqueOrThrow({
      where: { email },
      select: { id: true },
    });
    const rated = await prisma.attemptAnswer.count({
      where: {
        confidence: { not: null },
        attempt: { userId: user.id, completedAt: { not: null } },
      },
    });
    expect(rated).toBeGreaterThanOrEqual(2);

    // Personal tools live in the sidebar; the notebook stays reachable from the shell.
    await page.goto("/dashboard");
    const rail = page.getByTestId("app-sidebar");
    await expect(
      rail.getByRole("link", { name: "دفتر اشتباه‌ها", exact: true }),
    ).toBeVisible();
    await expect(
      rail.getByRole("link", { name: "اطمینان‌سنجی", exact: true }),
    ).toBeVisible();
    await rail.getByRole("link", { name: "دفتر اشتباه‌ها", exact: true }).click();
    await expect(page).toHaveURL(/\/notebook$/);
    await expect(page.getByTestId("notebook-page")).toBeVisible();

    const entries = page.getByTestId("notebook-entry");
    const entryCount = await entries.count();
    expect(entryCount).toBeGreaterThanOrEqual(2);
    const firstEntry = entries.first();
    await expect(firstEntry).toHaveAttribute("data-status", "open");

    await firstEntry.getByLabel("متن قانون شخصی").fill("قبل از انتخاب، یک دلیل مخالف پیدا کن");
    await firstEntry
      .getByRole("button", { name: /ذخیرهٔ قانون|به‌روزرسانی قانون/ })
      .click();
    await expect(page).toHaveURL(/\/notebook\?ok=saved/);
    await expect(page.getByRole("status")).toContainText(
      "قانون شخصی ذخیره شد.",
    );
    await expect(entries.first()).toContainText(
      "قانون فعلی: قبل از انتخاب، یک دلیل مخالف پیدا کن",
    );
    await expect(entries.first()).toContainText("به‌روزرسانی قانون");

    const rules = await prisma.personalRule.findMany({
      where: { userId: user.id },
    });
    expect(rules).toHaveLength(1);
    expect(rules[0]?.text).toBe("قبل از انتخاب، یک دلیل مخالف پیدا کن");

    // Calibration page summarizes the rated answers without affecting XP.
    await page.goto("/dashboard");
    await page
      .getByTestId("app-sidebar")
      .getByRole("link", { name: "اطمینان‌سنجی", exact: true })
      .click();
    await expect(page).toHaveURL(/\/calibration$/);
    await expect(page.getByTestId("calibration-page")).toBeVisible();
    await expect(page.getByTestId("calibration-rated")).toHaveText(fa(rated));
    await expect(page.getByTestId("calibration-tone")).toHaveAttribute(
      "data-tone",
      "overconfident",
    );
    await expect(page.getByTestId("calibration-bucket-3")).toContainText(
      `${fa(rated)} پاسخ`,
    );
  });

  test("weekly plan saves on the dashboard and updates from the recap", async ({
    page,
  }) => {
    const email = emailOf("plan");
    await register(page, "کاربر هدف", email);

    await page.goto("/dashboard");
    const plan = page.getByTestId("weekly-plan");
    await expect(plan).toBeVisible();
    await expect(plan).toHaveAttribute("data-status", "none");
    await expect(plan).toContainText("برای این هفته هدفی نگذاشته‌ای");

    await plan.getByLabel("هدف هفته به تعداد درس").fill("3");
    await page.getByTestId("weekly-plan-submit").click();
    await expect(page).toHaveURL(/\/dashboard\?ok=plan/);
    await expect(plan).toHaveAttribute("data-status", "active");
    await expect(plan).toContainText("۰ از ۳ درس");
    await expect(page.getByRole("status")).toContainText(
      "هدف این هفته ثبت شد",
    );

    const user = await prisma.user.findUniqueOrThrow({
      where: { email },
      select: { id: true, xp: true },
    });
    const savedPlans = await prisma.weeklyPlan.findMany({
      where: { userId: user.id },
    });
    expect(savedPlans).toHaveLength(1);
    expect(savedPlans[0]?.targetLessons).toBe(3);

    // Completing one lesson updates the derived progress, not the target.
    await completeLesson(page, false);
    const afterQuiz = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { xp: true },
    });
    await page.goto("/dashboard");
    await expect(page.getByTestId("weekly-plan")).toHaveAttribute(
      "data-status",
      "active",
    );
    await expect(page.getByTestId("weekly-plan")).toContainText("۱ از ۳ درس");

    await page.goto("/recap");
    await expect(page.getByTestId("weekly-recap")).toBeVisible();
    const recapPlan = page.getByTestId("weekly-plan");
    await expect(recapPlan).toBeVisible();
    await expect(recapPlan).toContainText("۱ از ۳ درس");

    await recapPlan.getByLabel("هدف هفته به تعداد درس").fill("1");
    await page.getByTestId("weekly-plan-submit").click();
    await expect(page).toHaveURL(/\/recap\?ok=plan/);
    await expect(page.getByTestId("weekly-plan")).toHaveAttribute(
      "data-status",
      "reached",
    );
    await expect(page.getByTestId("weekly-plan")).toContainText("۱ از ۱ درس");
    await expect(page.getByRole("status")).toContainText(
      "به آن رسیده‌ای",
    );

    const finalPlans = await prisma.weeklyPlan.findMany({
      where: { userId: user.id },
    });
    expect(finalPlans).toHaveLength(1);
    expect(finalPlans[0]?.targetLessons).toBe(1);
    const afterPlan = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { xp: true },
    });
    // Updating the weekly target never grants or removes XP.
    expect(afterPlan.xp).toBe(afterQuiz.xp);
  });
});

test.describe("Package B Arena", () => {
  test("an opt-in saved result appears in the private Arena profile", async ({
    page,
    browser,
  }) => {
    const email = emailOf("arena");
    await register(page, "کاربر آرنا", email);

    await playArena(page, "last-ticket", [0, 0, 0, 0]);
    await expect(page).toHaveURL(/\/arena\/result\/last-ticket\/v1-0000$/);
    const save = page.getByTestId("arena-save");
    await expect(save).toBeVisible();
    await expect(save).toHaveAttribute("data-saved", "false");
    await expect(page.getByTestId("arena-save-button")).toBeVisible();

    const before = await prisma.user.findUniqueOrThrow({
      where: { email },
      select: { id: true, xp: true, currentStreak: true, longestStreak: true },
    });
    expect(
      await prisma.savedArenaResult.count({ where: { userId: before.id } }),
    ).toBe(0);

    await page.getByTestId("arena-save-button").click();
    await expect(page).toHaveURL(
      /\/arena\/result\/last-ticket\/v1-0000\?saved=1$/,
    );
    await expect(page.getByTestId("arena-save")).toHaveAttribute(
      "data-saved",
      "true",
    );
    await expect(page.getByTestId("arena-save")).toContainText(
      "این نتیجه در حساب تو ذخیره شده است",
    );
    await expect(page.getByTestId("arena-save-button")).toHaveCount(0);
    const profileLink = page.getByTestId("arena-profile-link");
    await expect(profileLink).toHaveAttribute("href", "/arena/profile");

    const savedRows = await prisma.savedArenaResult.findMany({
      where: { userId: before.id },
    });
    expect(savedRows).toHaveLength(1);
    expect(savedRows[0]).toMatchObject({
      scenarioSlug: "last-ticket",
      code: "v1-0000",
      score: 85,
    });

    const after = await prisma.user.findUniqueOrThrow({
      where: { id: before.id },
      select: { xp: true, currentStreak: true, longestStreak: true },
    });
    expect(after).toEqual({
      xp: before.xp,
      currentStreak: before.currentStreak,
      longestStreak: before.longestStreak,
    });
    expect(
      await prisma.xpEvent.count({ where: { userId: before.id } }),
    ).toBe(0);

    await profileLink.click();
    await expect(page).toHaveURL(/\/arena\/profile$/);
    await expect(page.getByTestId("arena-profile-page")).toBeVisible();
    await expect(page.getByTestId("arena-profile-summary")).toBeVisible();
    await expect(page.getByTestId("arena-profile-summary")).toContainText(
      "۸۵",
    );
    const profileRobots = await page
      .locator('meta[name="robots"]')
      .getAttribute("content");
    expect(profileRobots ?? "").toContain("noindex");

    // Revisiting the result stays saved and never creates a duplicate row.
    await page.goto("/arena/result/last-ticket/v1-0000");
    await expect(page.getByTestId("arena-save")).toHaveAttribute(
      "data-saved",
      "true",
    );
    await expect(page.getByTestId("arena-save-button")).toHaveCount(0);
    expect(
      await prisma.savedArenaResult.count({ where: { userId: before.id } }),
    ).toBe(1);

    // Guests still see no save control and the no-account explanation.
    const guestContext = await browser.newContext({ locale: "fa-IR" });
    try {
      const guest = await guestContext.newPage();
      await guest.goto("/arena/result/last-ticket/v1-0000");
      await expect(guest.getByTestId("arena-result")).toBeVisible();
      await expect(guest.getByTestId("arena-save")).toHaveCount(0);
      await expect(guest.getByTestId("arena-save-button")).toHaveCount(0);
      await expect(guest.getByText(/ذخیره نمی‌شود/).first()).toBeVisible();
    } finally {
      await guestContext.close();
    }
  });

  test("Arena compare accepts links or codes and rejects invalid inputs", async ({
    page,
  }) => {
    await page.goto("/arena/compare");
    await expect(page.getByTestId("arena-compare-page")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "مقایسهٔ نتیجهٔ آرنا" }),
    ).toBeVisible();
    const robots = await page
      .locator('meta[name="robots"]')
      .getAttribute("content");
    expect(robots ?? "").toContain("noindex");

    await page
      .getByLabel("نتیجهٔ تو (لینک یا کد)")
      .fill("/arena/result/last-ticket/v1-0000");
    await page
      .getByLabel("نتیجهٔ دوستت (لینک یا کد)")
      .fill("/arena/result/last-ticket/v1-0000");
    await page.getByTestId("arena-compare-submit").click();

    await expect(page).toHaveURL(/\/arena\/compare\?/);
    await expect(page.getByTestId("arena-compare-result")).toBeVisible();
    const scoreRow = page.getByTestId("arena-compare-row-score");
    await expect(scoreRow).toContainText("۸۵");
    await expect(scoreRow).toContainText("برابر");

    // Short codes work with an explicit scenario.
    await page.goto(
      "/arena/compare?mine=v1-0000&theirs=/arena/result/last-ticket/v1-0000&scenario=last-ticket",
    );
    await expect(page.getByTestId("arena-compare-result")).toBeVisible();
    await expect(page.getByTestId("arena-compare-row-score")).toContainText(
      "برابر",
    );

    // An invalid code is rejected.
    await page.goto(
      "/arena/compare?mine=v1-9999&theirs=v1-0000&scenario=last-ticket",
    );
    await expect(page.getByTestId("arena-compare-error")).toBeVisible();
    await expect(page.getByTestId("arena-compare-result")).toHaveCount(0);

    // A single input is not enough.
    await page.goto("/arena/compare?mine=v1-0000");
    await expect(page.getByTestId("arena-compare-error")).toContainText(
      "هر دو نفر",
    );
    await expect(page.getByTestId("arena-compare-result")).toHaveCount(0);

    // Two different scenarios cannot be compared.
    await page.goto(
      "/arena/compare?mine=/arena/result/last-ticket/v1-0000&theirs=/arena/result/friday-rush/v1-0000",
    );
    await expect(page.getByTestId("arena-compare-error")).toContainText(
      "یک سناریو",
    );
    await expect(page.getByTestId("arena-compare-result")).toHaveCount(0);
  });
});

test.describe("Package B social and companion", () => {
  test("a study pact needs acceptance and resets when the target changes", async ({
    page,
    browser,
  }) => {
    const emailA = emailOf("pact-a");
    const emailB = emailOf("pact-b");
    const nameA = "عهد الف";
    const nameB = "عهد ب";
    const idA = await createUser(emailA, nameA);
    const idB = await createUser(emailB, nameB);

    const [first, second] = [idA, idB].sort();
    await prisma.friendship.create({
      data: {
        requesterId: first,
        addresseeId: second,
        pairKey: `${first}:${second}`,
        status: "ACCEPTED",
      },
    });

    await signIn(page, emailA);
    await page.goto("/friends");
    await expect(page.getByTestId("study-pact-section")).toBeVisible();
    const cardA = page.getByTestId(`study-pact-${idB}`);
    await expect(cardA).toHaveAttribute("data-pact-status", "none");

    await cardA.getByLabel(`هدف عهد مطالعه با ${nameB}`).fill("3");
    await page.getByTestId(`study-pact-set-${idB}`).click();
    await expect(page).toHaveURL(/\/friends\?ok=pact-created/);
    await expect(cardA).toHaveAttribute("data-pact-status", "pending");
    await expect(cardA).toContainText("منتظر تأیید دوستت");
    await expect(cardA).toContainText("پیشنهاد ۳ درس");

    const created = await prisma.studyPact.findFirstOrThrow({
      where: { OR: [{ requesterId: idA }, { responderId: idA }] },
    });
    expect(created.targetLessons).toBe(3);
    expect(created.acceptedAt).toBeNull();

    // The friend accepts the invitation from their own account.
    const contextB = await browser.newContext({ locale: "fa-IR" });
    try {
      const pageB = await contextB.newPage();
      await signIn(pageB, emailB);
      await pageB.goto("/friends");
      const cardB = pageB.getByTestId(`study-pact-${idA}`);
      await expect(cardB).toHaveAttribute("data-pact-status", "pending");
      await expect(cardB).toContainText("منتظر پاسخ تو");
      await cardB.locator('[data-testid^="study-pact-accept-"]').click();
      await expect(pageB).toHaveURL(/\/friends\?ok=pact-accepted/);
      await expect(cardB).toHaveAttribute("data-pact-status", "accepted");
      await expect(cardB).toContainText("عهد فعال");
      await expect(cardB).toContainText("۰ از ۳ درس");

      const accepted = await prisma.studyPact.findUniqueOrThrow({
        where: { id: created.id },
      });
      expect(accepted.acceptedAt).not.toBeNull();

      // Both sides see the active pact and its derived progress.
      await page.reload();
      await expect(cardA).toHaveAttribute("data-pact-status", "accepted");
      await expect(cardA).toContainText("عهد فعال");
      await expect(cardA).toContainText("۰ از ۳ درس");

      // Changing the target resets acceptance and waits for the friend again.
      await cardA.getByText("تغییر هدف این هفته").click();
      await cardA.getByLabel(`هدف جدید عهد با ${nameB}`).fill("4");
      await cardA.getByRole("button", { name: "ثبت هدف جدید" }).click();
      await expect(page).toHaveURL(/\/friends\?ok=pact-updated/);
      await expect(cardA).toHaveAttribute("data-pact-status", "pending");
      await expect(cardA).toContainText("منتظر تأیید دوستت");
      await expect(cardA).toContainText("پیشنهاد ۴ درس");

      const changed = await prisma.studyPact.findUniqueOrThrow({
        where: { id: created.id },
      });
      expect(changed.targetLessons).toBe(4);
      expect(changed.acceptedAt).toBeNull();
      expect(
        await prisma.xpEvent.count({ where: { userId: { in: [idA, idB] } } }),
      ).toBe(0);

      // The responder can accept the changed target once more.
      await pageB.reload();
      await expect(cardB).toHaveAttribute("data-pact-status", "pending");
      await expect(
        cardB.locator('[data-testid^="study-pact-accept-"]'),
      ).toBeVisible();
    } finally {
      await contextB.close();
    }
  });

  test("the pet learning mirror reflects real activity without writing anything", async ({
    page,
  }) => {
    const email = emailOf("pet-mirror");
    const userId = await createUser(email, "آینه‌دار");

    const question = await prisma.question.findFirstOrThrow({
      where: { lesson: { course: { status: "PUBLISHED" } } },
      select: { id: true, lessonId: true },
    });
    await prisma.lessonAttempt.create({
      data: {
        userId,
        lessonId: question.lessonId,
        idempotencyKey: `pb-pet-mirror-${suffix}`,
        score: 0,
        maxScore: 1,
        completedAt: new Date(),
        answers: {
          create: [
            { questionId: question.id, isCorrect: false, confidence: 3 },
          ],
        },
      },
    });
    // Activity is persisted through StreakDay rows, exactly like a real submit.
    const localDay = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Tehran",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    await prisma.streakDay.create({
      data: {
        userId,
        day: new Date(`${localDay}T00:00:00.000Z`),
        lessonsCompleted: 1,
        totalAnswers: 1,
        correctAnswers: 0,
      },
    });
    await prisma.personalRule.create({
      data: {
        userId,
        lessonId: question.lessonId,
        questionId: question.id,
        text: "قبل از انتخاب یک دلیل مخالف بیاور",
      },
    });

    await signIn(page, email);
    await page.goto("/pet");
    const mirror = page.getByTestId("pet-learning-mirror");
    await expect(mirror).toBeVisible();
    await expect(mirror).toHaveAttribute("data-tone", "steady");
    await expect(mirror).toContainText("قضاوت نمی‌کند");
    await expect(mirror).toContainText("درس کامل‌شده");
    await expect(mirror).toContainText("قانون شخصی");
    await expect(mirror.locator("dd").nth(0)).toHaveText("۱");
    await expect(mirror.locator("dd").nth(2)).toHaveText("۱");
    await expect(mirror.locator("dd").nth(3)).toHaveText("۱");

    const before = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        xp: true,
        currentStreak: true,
        longestStreak: true,
        streakGraceCards: true,
      },
    });
    const petBefore = await prisma.pet.findUnique({
      where: { userId },
      select: { careBonus: true, species: true, updatedAt: true },
    });
    const xpEventsBefore = await prisma.xpEvent.count({ where: { userId } });

    await page.reload();
    await expect(mirror).toBeVisible();
    await expect(mirror).toHaveAttribute("data-tone", "steady");

    const after = await prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        xp: true,
        currentStreak: true,
        longestStreak: true,
        streakGraceCards: true,
      },
    });
    const petAfter = await prisma.pet.findUnique({
      where: { userId },
      select: { careBonus: true, species: true, updatedAt: true },
    });
    expect(after).toEqual(before);
    expect(petAfter).toEqual(petBefore);
    expect(await prisma.xpEvent.count({ where: { userId } })).toBe(
      xpEventsBefore,
    );
  });

  test("the course path shows advisory mastery and review without locking", async ({
    page,
  }) => {
    const email = emailOf("path");
    await register(page, "کاربر مسیر", email);

    await page.goto("/courses");
    await page.getByRole("link", { name: /مبانی طراحی سیستم/ }).click();
    await expect(
      page.getByRole("heading", { name: "مبانی طراحی سیستم" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "نقشهٔ درس‌ها" }),
    ).toBeVisible();

    const stations = page.locator("li[data-station-status]");
    const stationCount = await stations.count();
    expect(stationCount).toBeGreaterThan(1);
    // Every station stays a link: the path never locks later lessons.
    await expect(stations.locator("a")).toHaveCount(stationCount);
    await expect(stations.nth(0)).toHaveAttribute(
      "data-station-status",
      "current",
    );
    await expect(stations.nth(0)).toContainText("ایستگاه فعلی");
    await expect(stations.nth(1)).toHaveAttribute(
      "data-station-status",
      "upcoming",
    );
    await expect(stations.nth(1)).toContainText("درس آینده");
    await expect(page.getByTestId("course-path-mastery")).toHaveCount(0);

    // Finish the current station's quiz through the real UI.
    await stations.nth(0).locator("a").click();
    await expect(page).toHaveURL(
      /\/courses\/system-design-basics\/lessons\/scalability$/,
    );
    await expect(
      page.getByRole("heading", { name: /مقیاس‌پذیری/ }),
    ).toBeVisible();
    await answerAllQuestions(page);
    await page.getByRole("button", { name: "ارسال پاسخ‌ها" }).click();
    await expect(page.getByText(/نمرهٔ تو:/)).toBeVisible();

    await page.goto("/courses");
    await page.getByRole("link", { name: /مبانی طراحی سیستم/ }).click();
    const after = page.locator("li[data-station-status]");
    await expect(after.nth(0)).toHaveAttribute(
      "data-station-status",
      "completed",
    );
    await expect(after.nth(1)).toHaveAttribute(
      "data-station-status",
      "current",
    );
    await expect(after.locator("a")).toHaveCount(stationCount);
    await expect(after.nth(0).getByTestId("course-path-mastery")).toHaveText(
      "در حال تمرین",
    );
    await expect(after.nth(0).getByTestId("course-path-review")).toHaveText(
      "پیشنهاد مرور",
    );
  });
});
