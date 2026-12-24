import "dotenv/config";
import bcrypt from "bcryptjs";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * Narm Arena has two public scenarios (no account needed, no saved score) and
 * four lesson-gated learner scenarios with auto-saved Arena-only scores. These
 * checks cover the guest path, learner unlock/auto-save, deterministic result
 * URLs, share cards, themes, 320px layout, keyboard access and — most
 * importantly — that playing never mutates XP, streaks, pets, quests or any
 * other persisted learning data.
 */
const prisma = new PrismaClient();
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const password = "playwright-1405";
const mutationEmail = `e2e-arena-${suffix}@narm.test`;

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

async function copyResultInFreshContext(browser: Browser, url: string) {
  const context = await browser.newContext({
    locale: "fa-IR",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  const page = await context.newPage();
  await page.goto(url);
  return { context, page };
}

test.describe.configure({ timeout: 120_000 });

test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: mutationEmail } });
  await prisma.$disconnect();
});

test("a guest can enter from the landing page, play, share and reproduce the result", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  await expect(page.getByTestId("landing-arena")).toBeVisible();
  await expect(
    page.getByTestId("landing-arena").getByRole("link", { name: /ورود به آرنا/ }),
  ).toHaveAttribute("href", "/arena");

  await page.goto("/arena");
  await expect(page.getByTestId("arena-hub")).toBeVisible();
  await expect(page.getByRole("heading", { name: "آرنای نارم" })).toBeVisible();
  await expect(page.getByTestId("arena-scenario-card")).toHaveCount(6);
  await expect(
    page.locator('[data-testid="arena-scenario-card"][data-access="PUBLIC"]'),
  ).toHaveCount(2);
  const learnerCards = page.locator(
    '[data-testid="arena-scenario-card"][data-access="LEARNER"]',
  );
  await expect(learnerCards).toHaveCount(4);
  await expect(
    page.locator('[data-testid="arena-scenario-card"][data-locked="true"]'),
  ).toHaveCount(4);
  await expect(page.getByTestId("arena-guest-cta")).toBeVisible();
  await expect(learnerCards.first()).toContainText("درس پیش‌نیاز");
  await expect(
    learnerCards.first().getByTestId("arena-required-lesson").first(),
  ).toBeVisible();
  await expect(
    page.locator(
      '[data-testid="arena-scenario-card"][data-slug="peak-season"]',
    ),
  ).toContainText("۸ درس پیش‌نیاز");
  // The hub keeps compare reachable; the profile link is for signed-in learners.
  await expect(page.getByTestId("arena-hub-compare-link")).toHaveAttribute(
    "href",
    "/arena/compare",
  );
  await expect(page.getByTestId("arena-hub-profile-link")).toHaveCount(0);
  // /arena stays indexable while result pages are noindex.
  const hubRobots = await page
    .locator('meta[name="robots"]')
    .evaluateAll((elements) =>
      elements.map((element) => element.getAttribute("content") ?? ""),
    );
  expect(hubRobots.some((content) => content.includes("noindex"))).toBe(false);

  // Guests opening a learner scenario are sent to login with the return path.
  await page.goto("/arena/duplicate-message");
  await expect(page).toHaveURL(
    /\/login\?next=%2Farena%2Fduplicate-message$/,
  );

  // The auto-save endpoint requires a session.
  const guestAttempt = await page.request.post("/api/arena/attempts", {
    data: { scenarioSlug: "duplicate-message", code: "v1-1230" },
  });
  expect(guestAttempt.status()).toBe(401);

  await playArena(page, "last-ticket", [0, 0, 0, 0]);
  await expect(page).toHaveURL(/\/arena\/result\/last-ticket\/v1-0000$/);
  await expect(page.getByTestId("arena-result")).toBeVisible();
  await expect(page.getByTestId("arena-score")).toHaveText("۸۵");
  await expect(page.getByRole("heading", { name: "بحران مدیریت شد!" })).toBeVisible();
  await expect(
    page.getByTestId("arena-result").getByText("کارآگاه سیستم").first(),
  ).toBeVisible();

  const robots = page.locator('meta[name="robots"]');
  expect((await robots.getAttribute("content")) ?? "").toContain("noindex");

  // Optional signup CTAs never promise to save the Arena result.
  const signup = page.getByRole("link", { name: "مسیر یادگیری‌ات را شروع کن" });
  await expect(signup).toHaveAttribute(
    "href",
    "/register?next=%2Farena%2Fresult%2Flast-ticket%2Fv1-0000",
  );
  await expect(page.getByRole("link", { name: "ادامهٔ یادگیری" })).toHaveAttribute(
    "href",
    "/login?next=%2Farena%2Fresult%2Flast-ticket%2Fv1-0000",
  );
  await expect(page.getByTestId("arena-retry")).toHaveAttribute(
    "href",
    "/arena/last-ticket",
  );
  await expect(page.getByText(/ذخیره نمی‌شود/).first()).toBeVisible();

  const fresh = await copyResultInFreshContext(browser, page.url());
  try {
    await expect(fresh.page.getByTestId("arena-result")).toBeVisible();
    await expect(fresh.page.getByTestId("arena-score")).toHaveText("۸۵");
    await expect(
      fresh.page.getByRole("heading", { name: "بحران مدیریت شد!" }),
    ).toBeVisible();
    await expect(
      fresh.page.getByText("بررسی محل گلوگاه").first(),
    ).toBeVisible();

    const share = fresh.page.getByTestId("arena-share");
    await expect(share.getByRole("button", { name: "کپی لینک نتیجه" })).toBeVisible();
    await share.getByRole("button", { name: "کپی لینک نتیجه" }).click();
    await expect(share.getByRole("status")).toHaveText("لینک نتیجه کپی شد.");
    expect(await fresh.page.evaluate(() => navigator.clipboard.readText())).toBe(
      fresh.page.url(),
    );

    await expect(share.getByRole("link", { name: "دانلود استوری" })).toHaveAttribute(
      "href",
      "/arena/result/last-ticket/v1-0000/card?format=story&download=1",
    );
    await expect(share.getByRole("link", { name: "دانلود مربع" })).toHaveAttribute(
      "href",
      "/arena/result/last-ticket/v1-0000/card?format=square&download=1",
    );
    await expect(share.getByRole("link", { name: "کارت Open Graph" })).toHaveAttribute(
      "href",
      "/arena/result/last-ticket/v1-0000/card?format=og&download=1",
    );

    const ogImage = await fresh.page
      .locator('meta[property="og:image"]')
      .getAttribute("content");
    expect(ogImage).toContain(
      "/arena/result/last-ticket/v1-0000/card?format=og",
    );
  } finally {
    await fresh.context.close();
  }

  for (const [format, width, height] of [
    ["story", 1080, 1920],
    ["square", 1080, 1080],
    ["og", 1200, 630],
  ] as const) {
    const response = await page.request.get(
      new URL(
        `/arena/result/last-ticket/v1-0000/card?format=${format}&download=1`,
        page.url(),
      ).toString(),
    );
    expect(response.status(), `card ${format}`).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");
    expect(response.headers()["content-disposition"]).toContain("attachment");
    expect(response.headers()["content-disposition"]).toContain(
      `narm-arena-last-ticket-${format}.png`,
    );
    const body = await response.body();
    expect(body.length).toBeGreaterThan(10_000);
    expect([...body.subarray(0, 8)]).toEqual([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    // The PNG header carries the requested dimensions (IHDR bytes 16..23).
    expect(body.readUInt32BE(16)).toBe(width);
    expect(body.readUInt32BE(20)).toBe(height);
  }

  for (const bad of [
    "/arena/result/last-ticket/v2-0000",
    "/arena/result/last-ticket/v1-9999",
    "/arena/result/missing/v1-0000",
    "/arena/missing",
  ]) {
    const response = await page.goto(bad);
    expect(response?.status(), bad).toBe(404);
    await expect(
      page.getByRole("heading", { name: "این صفحه پیدا نشد" }),
    ).toBeVisible();
  }

  const badCard = await page.request.get(
    new URL(
      "/arena/result/last-ticket/v2-0000/card?format=og",
      page.url(),
    ).toString(),
  );
  expect(badCard.status()).toBe(404);
});

test("a logged-in learner playing Arena mutates no XP, streak, pet or quest data", async ({
  page,
}) => {
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      email: mutationEmail,
      name: "بازیکن آرنا",
      passwordHash,
      xp: 120,
      currentStreak: 5,
      longestStreak: 9,
      lastActiveDay: new Date("2026-01-10T00:00:00Z"),
    },
    select: { id: true },
  });
  await prisma.pet.create({ data: { userId: user.id, species: "CAT", careBonus: 12 } });
  await prisma.quest.create({
    data: {
      userId: user.id,
      day: new Date("2026-01-10T00:00:00Z"),
      code: "focus",
      kind: "ANY_CORRECT",
      title: "کوئست آزمایشی",
      description: "برای بررسی دست‌نخوردن داده‌های آرنا",
      target: 3,
      progress: 1,
      rewardXp: 10,
      expiresAt: new Date("2026-01-11T00:00:00Z"),
    },
  });

  async function snapshot() {
    const [
      learner,
      pet,
      xpEvents,
      evidence,
      attempts,
      quests,
      streakDays,
      shares,
      badges,
      cases,
    ] = await Promise.all([
      prisma.user.findUniqueOrThrow({
        where: { id: user.id },
        select: {
          xp: true,
          level: true,
          currentStreak: true,
          longestStreak: true,
          lastActiveDay: true,
        },
      }),
      prisma.pet.findUniqueOrThrow({
        where: { userId: user.id },
        select: {
          species: true,
          careBonus: true,
          lastBubbleAt: true,
          lastReactionCode: true,
          lastInteractionAt: true,
          updatedAt: true,
        },
      }),
      prisma.xpEvent.count({ where: { userId: user.id } }),
      prisma.learningEvidence.count({ where: { userId: user.id } }),
      prisma.lessonAttempt.count({ where: { userId: user.id } }),
      prisma.quest.findMany({
        where: { userId: user.id },
        orderBy: { id: "asc" },
        select: {
          id: true,
          progress: true,
          status: true,
          paidXp: true,
          completedAt: true,
          updatedAt: true,
        },
      }),
      prisma.streakDay.count({ where: { userId: user.id } }),
      prisma.resultShare.count({ where: { attempt: { userId: user.id } } }),
      prisma.userBadge.count({ where: { userId: user.id } }),
      prisma.caseFile.count({ where: { userId: user.id } }),
    ]);
    return {
      learner,
      pet,
      xpEvents,
      evidence,
      attempts,
      quests,
      streakDays,
      shares,
      badges,
      cases,
    };
  }

  await page.goto("/login");
  await page.getByLabel("ایمیل", { exact: true }).fill(mutationEmail);
  await page.getByLabel("رمز عبور", { exact: true }).fill(password);
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page).toHaveURL(/\/courses/);

  // The auto-save endpoint rejects public scenarios and locked learner scenarios.
  const publicAttempt = await page.request.post("/api/arena/attempts", {
    data: { scenarioSlug: "last-ticket", code: "v1-0000" },
  });
  expect(publicAttempt.status()).toBe(400);
  const lockedAttempt = await page.request.post("/api/arena/attempts", {
    data: { scenarioSlug: "duplicate-message", code: "v1-1230" },
  });
  expect(lockedAttempt.status()).toBe(403);

  // Without completed lessons the learner scenario shows the lock and remaining
  // lesson links instead of the runner.
  await page.goto("/arena/duplicate-message");
  const locked = page.getByTestId("arena-locked");
  await expect(locked).toBeVisible();
  await expect(page.getByTestId("arena-runner")).toHaveCount(0);
  await expect(locked).toContainText("۲ درس باقی‌مانده");
  await expect(page.getByTestId("arena-required-lesson")).toHaveCount(2);
  await expect(
    page.getByTestId("arena-required-lesson").first(),
  ).toHaveAttribute(
    "href",
    /\/courses\/system-design-basics\/lessons\//,
  );

  // Completing the required lessons unlocks only that scenario.
  const requiredLessons = await prisma.lesson.findMany({
    where: {
      slug: { in: ["message-queues", "rate-limiting-resilience"] },
      course: { slug: "system-design-basics" },
    },
    select: { id: true },
  });
  expect(requiredLessons).toHaveLength(2);
  await prisma.lessonAttempt.createMany({
    data: requiredLessons.map((lesson) => ({
      userId: user.id,
      lessonId: lesson.id,
      score: 10,
      maxScore: 10,
      completedAt: new Date(),
    })),
  });

  await page.goto("/arena");
  await expect(page.getByTestId("arena-hub")).toBeVisible();
  await expect(
    page.locator(
      '[data-testid="arena-scenario-card"][data-slug="duplicate-message"]',
    ),
  ).toHaveAttribute("data-locked", "false");
  await expect(
    page.locator('[data-testid="arena-scenario-card"][data-slug="hot-key"]'),
  ).toHaveAttribute("data-locked", "true");
  const peakCard = page.locator(
    '[data-testid="arena-scenario-card"][data-slug="peak-season"]',
  );
  await expect(peakCard).toHaveAttribute("data-locked", "true");
  // The two lessons just completed are shared with the capstone requirements.
  await expect(peakCard).toContainText("۶ درس باقی‌مانده");
  await expect(peakCard).toContainText("۲ از ۸ کامل شده");
  await expect(peakCard.getByTestId("arena-required-lesson")).toHaveCount(6);

  const before = await snapshot();

  await playArena(page, "duplicate-message", [1, 2, 3, 0]);
  await page.waitForURL(/\/arena\/result\/duplicate-message\/v1-1230$/);
  await expect(page.getByTestId("arena-score")).toBeVisible();
  const autoSave = page.getByTestId("arena-save");
  await expect(autoSave).toHaveAttribute("data-saved", "true");
  await expect(autoSave).toHaveAttribute("data-auto", "true");
  await expect(autoSave).toContainText("به‌طور خودکار");
  await expect(page.getByTestId("arena-save-button")).toHaveCount(0);

  const savedRows = await prisma.savedArenaResult.findMany({
    where: { userId: user.id },
  });
  expect(savedRows).toHaveLength(1);
  expect(savedRows[0]).toMatchObject({
    scenarioSlug: "duplicate-message",
    code: "v1-1230",
  });

  // Learner records are visible in the Arena profile and hub best-score card.
  await page.getByTestId("arena-profile-link").click();
  await expect(page).toHaveURL(/\/arena\/profile$/);
  await expect(page.getByTestId("arena-profile-summary")).toContainText(
    "۱ نتیجهٔ ذخیره‌شده",
  );

  // Also browse the hub and another (public) scenario while signed in.
  await page.goto("/arena");
  await expect(page.getByTestId("arena-hub")).toBeVisible();
  await expect(page.getByTestId("arena-hub-profile-link")).toHaveAttribute(
    "href",
    "/arena/profile",
  );
  await expect(page.getByTestId("arena-hub-compare-link")).toHaveAttribute(
    "href",
    "/arena/compare",
  );
  const unlockedCard = page.locator(
    '[data-testid="arena-scenario-card"][data-slug="duplicate-message"]',
  );
  await expect(unlockedCard).toContainText("بهترین امتیاز آرنای تو");
  await page.goto("/arena/friday-rush");
  await expect(page.getByTestId("arena-runner")).toBeVisible();

  const after = await snapshot();
  expect(after).toEqual(before);
});

test("all palettes and system preference render Arena without errors", async ({
  page,
}) => {
  const expectedBackgrounds = new Set<string>();

  for (const theme of ["dark", "forest", "violet", "pink"]) {
    await page.goto("/arena");
    await page.evaluate((value) => {
      window.localStorage.setItem("narm-theme", value);
    }, theme);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.getByTestId("arena-hub")).toBeVisible();
    const bg = await page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--bg").trim(),
    );
    expect(bg.length).toBeGreaterThan(0);
    expectedBackgrounds.add(bg);

    await page.goto("/arena/result/last-ticket/v1-0000");
    await expect(page.getByTestId("arena-result")).toBeVisible();
    await expect(page.getByTestId("arena-score")).toHaveText("۸۵");
  }
  expect(expectedBackgrounds.size).toBe(4);

  await page.emulateMedia({ colorScheme: "light" });
  await page.evaluate(() => {
    window.localStorage.setItem("narm-theme", "system");
  });
  await page.goto("/arena");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("Arena what-if replay recomputes another path locally and resets", async ({
  page,
}) => {
  await page.goto("/arena/result/last-ticket/v1-0000");
  await expect(page.getByTestId("arena-result")).toBeVisible();
  await expect(page.getByTestId("arena-score")).toHaveText("۸۵");

  const whatIf = page.getByTestId("arena-what-if");
  await expect(whatIf).toBeVisible();
  await expect(whatIf).toHaveAttribute("data-changed", "false");
  await expect(page.getByTestId("arena-what-if-score")).toHaveText("۸۵");

  const firstStep = page.getByTestId("arena-what-if-step-0");
  const alternative = await firstStep
    .locator("option")
    .evaluateAll((options) =>
      options.map((option) => (option as HTMLOptionElement).value),
    );
  expect(alternative.length).toBeGreaterThan(1);
  const changedValue = alternative.find((value) => value !== "0")!;
  await firstStep.selectOption(changedValue);

  await expect(whatIf).toHaveAttribute("data-changed", "true");
  await expect(page.getByTestId("arena-what-if-score")).not.toHaveText("۸۵");
  await page.getByTestId("arena-what-if-reset").click();
  await expect(whatIf).toHaveAttribute("data-changed", "false");
  await expect(page.getByTestId("arena-what-if-score")).toHaveText("۸۵");
});

test("Arena pages do not overflow horizontally at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });

  async function expectNoOverflow(path: string) {
    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth - window.innerWidth;
    });
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(1);
  }

  await page.goto("/");
  await expect(page.getByTestId("landing-arena")).toBeVisible();
  await expectNoOverflow("/");

  await page.goto("/arena");
  await expect(page.getByTestId("arena-hub")).toBeVisible();
  await expectNoOverflow("/arena");

  await page.goto("/arena/last-ticket");
  await expect(page.getByTestId("arena-runner")).toBeVisible();
  await expectNoOverflow("/arena/last-ticket");

  await page.locator("fieldset label").first().click();
  await page.getByRole("button", { name: "ثبت این تصمیم" }).click();
  await expect(page.getByTestId("arena-outcome")).toBeVisible();
  await expectNoOverflow("/arena/last-ticket (outcome)");

  await page.goto("/arena/result/friday-rush/v1-0102");
  await expect(page.getByTestId("arena-result")).toBeVisible();
  await expectNoOverflow("/arena/result/friday-rush/v1-0102");
});

test("Arena is keyboard operable, exposes live feedback and respects reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/arena");
  await expect(page.getByTestId("arena-hub")).toBeVisible();
  const risingCard = page.locator(".rise-in").first();
  const riseAnimation = await risingCard.evaluate(
    (element) => getComputedStyle(element).animationName,
  );
  expect(riseAnimation).toBe("none");

  await page.goto("/arena/last-ticket");
  await expect(page.getByTestId("arena-runner")).toBeVisible();

  const firstRadio = page.getByRole("radio").first();
  await firstRadio.focus();
  await page.keyboard.press("Space");
  await expect(firstRadio).toBeChecked();

  const submit = page.getByRole("button", { name: "ثبت این تصمیم" });
  await page.keyboard.press("Tab");
  await expect(submit).toBeFocused();
  await page.keyboard.press("Enter");

  const outcome = page.getByTestId("arena-outcome");
  await expect(outcome).toBeVisible();
  await expect(outcome).toHaveAttribute("role", "status");
  const next = page.getByRole("button", { name: "تصمیم بعدی" });
  await expect(next).toBeVisible();
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("legend")).toContainText("دو نفر توانسته");

  // Every scenario exposes progress bars with accessible values.
  const bars = page.getByRole("progressbar");
  expect(await bars.count()).toBeGreaterThanOrEqual(5);
  await expect(bars.first()).toHaveAttribute("aria-valuenow", /\d+/);
});

test("Arena confirms before discarding progress and labels metric health in text", async ({
  page,
}) => {
  await page.goto("/arena/last-ticket");
  await expect(page.getByTestId("arena-runner")).toBeVisible();

  // An untouched scenario restarts immediately, with no confirmation panel.
  await page.getByRole("button", { name: "شروع دوبارهٔ سناریو" }).click();
  await expect(page.getByTestId("arena-restart-confirm")).toHaveCount(0);

  // Health is conveyed with a written status, not colour alone.
  const health = page.getByTestId("arena-health-status").first();
  await expect(health).toBeVisible();
  await expect(health).toHaveText(/پایدار|شکننده|بحرانی/);

  // Recording a decision focuses the next action; advancing focuses the prompt.
  await page.locator("fieldset label").first().click();
  await page.getByRole("button", { name: "ثبت این تصمیم" }).click();
  await expect(page.getByTestId("arena-outcome")).toBeVisible();
  await expect(page.getByRole("button", { name: "تصمیم بعدی" })).toBeFocused();
  await page.getByRole("button", { name: "تصمیم بعدی" }).click();
  await expect(page.locator("legend")).toBeFocused();

  // Restarting after progress asks first; cancelling keeps the run intact.
  await page.getByRole("button", { name: "شروع دوبارهٔ سناریو" }).click();
  await expect(page.getByTestId("arena-restart-confirm")).toBeVisible();
  await expect(page.getByRole("button", { name: "ادامهٔ همین دور" })).toBeFocused();
  await page.getByRole("button", { name: "ادامهٔ همین دور" }).click();
  await expect(page.getByTestId("arena-restart-confirm")).toHaveCount(0);
  await expect(page.getByText("تصمیم ۲ از ۴")).toBeVisible();

  // Confirming resets to the first decision and focuses its prompt.
  await page.getByRole("button", { name: "شروع دوبارهٔ سناریو" }).click();
  await page.getByRole("button", { name: "بله، شروع دوباره" }).click();
  await expect(page.getByTestId("arena-restart-confirm")).toHaveCount(0);
  await expect(page.getByText("تصمیم ۱ از ۴")).toBeVisible();
  await expect(page.locator("legend")).toBeFocused();
});
