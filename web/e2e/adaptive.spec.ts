import { expect, test } from "@playwright/test";

/**
 * S3-C: the adaptive path on the dashboard.
 *
 * A learner with no history sees both empty states and a "start" suggestion;
 * one finished quiz fills the seven-day activity chart and moves the advisory
 * next step to the lesson they were working on. Weak topics stay empty until
 * there is real evidence (at least three answers in one lesson), which the
 * integration suite covers with controlled data.
 */
test.describe("adaptive path", () => {
  test("the dashboard fills in as the learner accumulates activity", async ({
    page,
  }) => {
    const email = `e2e-adaptive-${Date.now()}@narm.test`;

    await page.goto("/register");
    await page.getByLabel("نام نمایشی").fill("کاربر مسیر");
    await page.getByLabel("ایمیل", { exact: true }).fill(email);
    await page.getByLabel("رمز عبور", { exact: true }).fill("playwright-1405");
    await page.getByLabel("تکرار رمز عبور", { exact: true }).fill("playwright-1405");
    await page.getByRole("button", { name: "ساخت حساب" }).click();
    await expect(page).toHaveURL(/\/courses/);

    // 1. Fresh account: empty states everywhere and a plain "start" suggestion.
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "مسیر تطبیقی" })).toBeVisible();

    const nextStep = page.getByTestId("next-step");
    await expect(nextStep).toHaveAttribute("data-kind", "start");
    await expect(nextStep).toContainText("شروع یک دوره");

    await expect(page.getByText(/هنوز موضوع ضعیفی ثبت نشده است/)).toBeVisible();
    await expect(page.getByText(/این هفته هنوز فعالیتی ثبت نشده است/)).toBeVisible();
    await expect(page.getByRole("img", { name: /فعالیت هفت روز/ })).toHaveCount(0);

    // 2. Finish one quiz.
    await page.goto("/courses");
    await page.getByRole("link", { name: /مبانی طراحی سیستم/ }).click();
    await expect(page.getByRole("heading", { name: "مبانی طراحی سیستم" })).toBeVisible();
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

    // 3. The chart now has real data and the top suggestion becomes the
    //    unfinished daily quest (or the lesson the learner just started when
    //    no quest is pending). Two answers are still below the weak-topic
    //    threshold, so that card keeps its empty state.
    await page.goto("/dashboard");
    await expect(nextStep).toHaveAttribute("data-kind", /^(quest|continue)$/);

    await expect(page.getByRole("img", { name: /فعالیت هفت روز/ })).toBeVisible();
    await expect(page.getByText(/پاسخ در \d+ کوییز/)).toBeVisible();
    await expect(page.getByText(/هنوز موضوع ضعیفی ثبت نشده است/)).toBeVisible();
    await expect(page.getByTestId("weak-topic")).toHaveCount(0);
  });
});
