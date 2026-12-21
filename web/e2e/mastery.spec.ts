import { expect, test } from "@playwright/test";

test("mastery map lists every published lesson with evidence status", async ({
  page,
}) => {
  const email = `e2e-mastery-${Date.now()}@narm.test`;

  await page.goto("/register");
  await page.getByLabel("نام نمایشی").fill("کاربر نقشه");
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill("playwright-1405");
  await page.getByLabel("تکرار رمز عبور", { exact: true }).fill("playwright-1405");
  await page.getByRole("button", { name: "ساخت حساب" }).click();
  await expect(page).toHaveURL(/\/courses/);

  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "نقشهٔ تسلط" })).toBeVisible();
  await page.getByRole("link", { name: /نقشهٔ کامل/ }).click();
  await expect(page).toHaveURL(/\/mastery/);
  await expect(
    page.getByRole("heading", { name: "نقشهٔ تسلط", exact: true }),
  ).toBeVisible();

  const lessonCards = page.getByTestId("mastery-lesson");
  expect(await lessonCards.count()).toBeGreaterThanOrEqual(16);
  await expect(lessonCards.first()).toHaveAttribute("data-status", "new");
});
