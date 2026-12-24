import { expect, test } from "@playwright/test";
import { answerAllQuestions } from "./answer-questions";

/**
 * S3-C: the adaptive path on the dashboard.
 *
 * A learner with no history sees empty states and a "start" suggestion; one
 * finished quiz fills the weekly rhythm card and moves the advisory next step
 * to the lesson they were working on. Weak topics stay empty until there is
 * real evidence (at least three answers in one lesson), which the integration
 * suite covers with controlled data.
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
    await page.getByRole("button", { name: "ساخت حساب" }).click();
    await expect(page).toHaveURL(/\/courses/);

    // 1. Fresh account: empty states everywhere and a plain "start" suggestion.
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "مسیر تطبیقی" })).toBeVisible();

    const nextStep = page.getByTestId("next-step");
    await expect(nextStep).toHaveAttribute("data-kind", "start");
    await expect(nextStep).toContainText("شروع یک دوره");

    await expect(page.getByText(/هنوز موضوع ضعیفی ثبت نشده است/)).toBeVisible();
    const rhythm = page.getByTestId("today-rhythm-card");
    await expect(rhythm).toContainText("این هفته هنوز فعالیتی ثبت نشده");
    // The old duplicate 7-day card inside the adaptive path is gone.
    await expect(page.getByText("فعالیت ۷ روز", { exact: true })).toHaveCount(0);

    // 2. Finish one quiz.
    await page.goto("/courses");
    await page.getByRole("link", { name: /مبانی طراحی سیستم/ }).click();
    await expect(page.getByRole("heading", { name: "مبانی طراحی سیستم" })).toBeVisible();
    await page.getByRole("link", { name: /مقیاس‌پذیری/ }).first().click();
    await expect(
      page.getByRole("heading", { name: "مقیاس‌پذیری (Scalability)" }),
    ).toBeVisible();

    await answerAllQuestions(page);
    await page.getByRole("button", { name: "ارسال پاسخ‌ها" }).click();
    await expect(page.getByText(/نمرهٔ تو:/)).toBeVisible();

    // 3. The chart now has real data and the top suggestion becomes the
    //    unfinished daily quest (or the lesson the learner just started when
    //    no quest is pending). The two choice questions are right and the two
    //    text questions are wrong, so accuracy is exactly half — not weak.
    await page.goto("/dashboard");
    await expect(nextStep).toHaveAttribute("data-kind", /^(quest|continue)$/);

    await expect(rhythm).toContainText("۱ روز فعال از ۷ روز");
    await expect(rhythm).toContainText(/پاسخ در ۷ روز گذشته/);
    await expect(page.getByText("فعالیت ۷ روز", { exact: true })).toHaveCount(0);
    await expect(page.getByText(/هنوز موضوع ضعیفی ثبت نشده است/)).toBeVisible();
    await expect(page.getByTestId("weak-topic")).toHaveCount(0);
  });
});
