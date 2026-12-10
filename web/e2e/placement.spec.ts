import { expect, test } from "@playwright/test";

test("placement test resumes, skips, completes and recommends a lesson", async ({
  page,
}) => {
  const email = `e2e-placement-${Date.now()}@narm.test`;

  await page.goto("/register");
  await page.getByLabel("نام نمایشی").fill("کاربر تعیین سطح");
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill("playwright-1405");
  await page.getByLabel("تکرار رمز عبور").fill("playwright-1405");
  await page.getByRole("button", { name: "ساخت حساب" }).click();

  await expect(page).toHaveURL(/\/courses/);

  // The dashboard offers the optional placement test.
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "شروع تعیین سطح" }).click();
  await expect(page).toHaveURL(/\/placement/);

  await page.getByRole("button", { name: "شروع تعیین سطح" }).click();
  await expect(page.getByText("سؤال 1 از 8")).toBeVisible();

  // Answer the first two questions with the first option.
  for (let questionNumber = 1; questionNumber <= 2; questionNumber += 1) {
    await expect(page.getByText(`سؤال ${questionNumber} از 8`)).toBeVisible();
    await page.getByRole("radio").first().check();
    await page.getByRole("button", { name: "ثبت پاسخ و ادامه" }).click();
  }
  await expect(page.getByText("سؤال 3 از 8")).toBeVisible();

  // Closing and reopening the page resumes at the same question.
  await page.reload();
  await expect(page.getByText("سؤال 3 از 8")).toBeVisible();

  // Skipping advances without blocking the test.
  await page.getByRole("button", { name: "رد کردن این سؤال" }).click();
  await expect(page.getByText("سؤال 4 از 8")).toBeVisible();

  // Answer the remaining five questions.
  for (let questionNumber = 4; questionNumber <= 8; questionNumber += 1) {
    await expect(page.getByText(`سؤال ${questionNumber} از 8`)).toBeVisible();
    await page.getByRole("radio").first().check();
    await page.getByRole("button", { name: "ثبت پاسخ و ادامه" }).click();
  }

  await expect(page.getByText("همهٔ سؤال‌ها را دیدی")).toBeVisible();
  await page.getByRole("button", { name: "دیدن نتیجه" }).click();

  await expect(page.getByText("نتیجهٔ تعیین سطح")).toBeVisible();
  await expect(page.getByText(/پاسخ درست/)).toBeVisible();
  await expect(
    page.getByText(/هیچ درسی قفل نمی‌شود/),
  ).toBeVisible();

  const recommended = page.getByRole("link", { name: "شروع از این درس" });
  await expect(recommended).toBeVisible();
  await recommended.click();
  await expect(page).toHaveURL(/\/courses\/.+\/lessons\/.+/);
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();

  // The completed result is persisted and can be retaken.
  await page.goto("/placement");
  await expect(page.getByText("نتیجهٔ تعیین سطح")).toBeVisible();
  await page.getByRole("button", { name: "شروع دوبارهٔ تعیین سطح" }).click();
  await expect(page.getByText("سؤال 1 از 8")).toBeVisible();
});
