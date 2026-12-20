import { expect, test } from "@playwright/test";

test.describe("achievements", () => {
  test("guests are redirected from /achievements to login", async ({ page }) => {
    await page.goto("/achievements");
    // The (app) layout guards every protected page before its page component
    // runs, so guests always land on login with the default return path.
    await expect(page).toHaveURL(/\/login\?next=%2Fcourses/);
    await expect(page.getByRole("heading", { name: "ورود به نارم" })).toBeVisible();
  });

  test("a learner earns their first badge and sees it in the library", async ({
    page,
  }) => {
    const email = `e2e-badge-${Date.now()}@narm.test`;

    await page.goto("/register");
    await page.getByLabel("نام نمایشی").fill("کاربر نشان");
    await page.getByLabel("ایمیل", { exact: true }).fill(email);
    await page.getByLabel("رمز عبور", { exact: true }).fill("playwright-1405");
    await page.getByLabel("تکرار رمز عبور").fill("playwright-1405");
    await page.getByRole("button", { name: "ساخت حساب" }).click();
    await expect(page).toHaveURL(/\/courses/);

    // Before any lesson: the library renders locked, with the summary at zero.
    await page.goto("/achievements");
    await expect(page.getByRole("heading", { name: "نشان‌های تو" })).toBeVisible();
    const firstBadge = page.getByTestId("badge-first_lesson");
    await expect(firstBadge).toBeVisible();
    await expect(firstBadge).toHaveAttribute("data-earned", "false");
    await expect(firstBadge).toContainText("هنوز کسب نشده");
    await expect(page.getByTestId("badge-level_5")).toHaveAttribute(
      "data-earned",
      "false",
    );
    const zeroSummary = await page.getByText(/\d+ از \d+ نشان/).textContent();
    expect(zeroSummary?.startsWith("0 از ")).toBe(true);

    // Complete the first lesson to make a badge eligible.
    await page.goto("/courses");
    await page.getByRole("link", { name: /مبانی طراحی سیستم/ }).click();
    await expect(page.getByRole("heading", { name: "مبانی طراحی سیستم" })).toBeVisible();
    await page.getByRole("link", { name: /مقیاس‌پذیری/ }).first().click();
    await expect(page.getByRole("heading", { name: "مقیاس‌پذیری (Scalability)" })).toBeVisible();

    const questionBlocks = page.locator("fieldset");
    const questionCount = await questionBlocks.count();
    expect(questionCount).toBeGreaterThan(0);
    for (let index = 0; index < questionCount; index += 1) {
      await questionBlocks.nth(index).locator('input[type="radio"]').first().check();
    }
    await page.getByRole("button", { name: "ارسال پاسخ‌ها" }).click();
    await expect(page.getByText(/نمرهٔ تو:/)).toBeVisible();
    // The result card is the feedback loop: the new badge is announced right
    // where the learner finished, not only later in the library.
    await expect(page.getByTestId("quiz-new-badges")).toContainText("اولین قدم");

    // Reach the library through the account menu entry.
    await page.getByRole("button", { name: "منوی حساب کاربری" }).click();
    await page.getByRole("link", { name: "دستاوردها" }).click();
    await expect(page).toHaveURL(/\/achievements/);

    await expect(firstBadge).toHaveAttribute("data-earned", "true");
    await expect(firstBadge).toContainText("کسب شد");
    await expect(firstBadge).toContainText("اولین قدم");
    // Reaching one lesson does not unlock a level-five badge.
    await expect(page.getByTestId("badge-level_5")).toHaveAttribute(
      "data-earned",
      "false",
    );

    const summary = await page.getByText(/\d+ از \d+ نشان/).textContent();
    const earned = Number.parseInt((summary ?? "").trim().split(" ")[0], 10);
    expect(earned).toBeGreaterThanOrEqual(1);

    // The dashboard strip links back to the full library.
    await page
      .getByRole("navigation", { name: "ناوبری اصلی" })
      .getByRole("link", { name: "پیشرفت من" })
      .click();
    await expect(
      page.getByRole("heading", { name: "نشان‌ها", exact: true }),
    ).toBeVisible();
    await expect(page.getByText("اولین قدم").first()).toBeVisible();
    await page.getByRole("link", { name: /همهٔ دستاوردها/ }).click();
    await expect(page).toHaveURL(/\/achievements/);
    await expect(page.getByTestId("badge-first_lesson")).toHaveAttribute(
      "data-earned",
      "true",
    );
  });
});
