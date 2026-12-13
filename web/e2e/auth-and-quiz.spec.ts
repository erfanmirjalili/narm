import { expect, test } from "@playwright/test";

const DEMO_PASSWORD = "narm-dev-1405";

test.describe("authentication", () => {
  test("guests are redirected from protected pages to login", async ({ page }) => {
    await page.goto("/courses");
    await expect(page).toHaveURL(/\/login\?next=%2Fcourses/);
    await expect(page.getByRole("heading", { name: "ورود به نارم" })).toBeVisible();
  });

  test("a wrong password shows a generic error", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("ایمیل", { exact: true }).fill("learner@narm.dev");
    await page.getByLabel("رمز عبور", { exact: true }).fill("definitely-wrong");
    await page.getByRole("button", { name: "ورود", exact: true }).click();

    await expect(
      page.getByRole("alert").filter({ hasText: "ایمیل یا رمز عبور اشتباه است." }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });
});

test("register, complete a lesson, keep XP and sign out", async ({ page }) => {
  const email = `e2e-${Date.now()}@narm.test`;

  await page.goto("/register");
  await page.getByLabel("نام نمایشی").fill("کاربر آزمایشی");
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill("playwright-1405");
  await page.getByLabel("تکرار رمز عبور").fill("playwright-1405");
  await page.getByRole("button", { name: "ساخت حساب" }).click();

  await expect(page).toHaveURL(/\/courses/);
  await expect(
    page.getByRole("heading", { name: /سلام کاربر آزمایشی/ }),
  ).toBeVisible();

  await page.getByRole("link", { name: /مبانی طراحی سیستم/ }).click();
  await expect(page.getByRole("heading", { name: "مبانی طراحی سیستم" })).toBeVisible();

  await page.getByRole("link", { name: /مقیاس‌پذیری/ }).first().click();
  await expect(page.getByRole("heading", { name: "مقیاس‌پذیری (Scalability)" })).toBeVisible();

  // Answer every question with its first option.
  const questionBlocks = page.locator("fieldset");
  const questionCount = await questionBlocks.count();
  expect(questionCount).toBeGreaterThan(0);
  for (let index = 0; index < questionCount; index += 1) {
    await questionBlocks.nth(index).locator('input[type="radio"]').first().check();
  }

  await page.getByRole("button", { name: "ارسال پاسخ‌ها" }).click();

  await expect(page.getByText(/نمرهٔ تو:/)).toBeVisible();
  const awardText = (await page.getByText(/\+\d+ XP گرفتی/).textContent()) ?? "";
  const totalMatch = awardText.match(/مجموع: (\d+) XP/);
  expect(totalMatch).not.toBeNull();
  const totalXp = totalMatch![1];

  // The same response also reports the daily habit rewards.
  const resultCard = page.locator("section[aria-live='polite']");
  await expect(resultCard.getByText(/شروع فعالیت روز/)).toBeVisible();
  await expect(resultCard.getByText(/هدف روزانه/)).toBeVisible();
  await expect(resultCard.getByText(/1 روز پیاپی/)).toBeVisible();

  // The XP total survives a full reload (it lives in PostgreSQL, not state).
  await page.reload();
  await expect(
    page.getByTestId("header-xp").getByText(`${totalXp} XP`, { exact: true }),
  ).toBeVisible();

  // Lessons run in focus mode without the rail, so open the dashboard directly.
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", { name: /اینجا مسیرت را می‌بینی/ }),
  ).toBeVisible();
  await expect(page.getByText("درس کامل‌شده", { exact: true })).toBeVisible();
  await expect(page.getByText("مقیاس‌پذیری (Scalability)").first()).toBeVisible();
  await expect(page.getByText("عادت روزانه", { exact: true })).toBeVisible();
  // The level card also summarises the streak, so scope the assertion to the
  // daily-habits region instead of matching the first "1 روز" on the page.
  await expect(
    page
      .getByRole("region", { name: "عادت روزانه" })
      .getByText("1 روز", { exact: true }),
  ).toBeVisible();

  await page.getByRole("button", { name: "منوی حساب کاربری" }).click();
  await page.getByRole("button", { name: "خروج از حساب" }).click();
  await expect(page).toHaveURL("/");

  await page.goto("/courses");
  await expect(page).toHaveURL(/\/login/);
});

test("a demo learner can sign in with the seeded account", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("ایمیل", { exact: true }).fill("learner@narm.dev");
  await page.getByLabel("رمز عبور", { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "ورود", exact: true }).click();

  await expect(page).toHaveURL(/\/courses/);
  await expect(page.getByRole("heading", { name: /سلام/ })).toBeVisible();
});
