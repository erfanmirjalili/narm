import { expect, test } from "@playwright/test";

/**
 * 320px is the narrowest width we promise to support. The header packs a logo,
 * XP bar, user name and logout button, so it is the most likely place to
 * overflow horizontally.
 */
test.use({ viewport: { width: 320, height: 720 } });

test("guest pages do not overflow horizontally at 320px", async ({ page }) => {
  for (const path of ["/", "/login", "/register"]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(1);
  }
});

test("logged-in pages do not overflow horizontally at 320px", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("ایمیل", { exact: true }).fill("learner@narm.dev");
  await page.getByLabel("رمز عبور", { exact: true }).fill("narm-dev-1405");
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page).toHaveURL(/\/courses/);

  // Narrow screens get their own one-line XP summary; the desktop header bar
  // stays hidden so both never show at once.
  await expect(page.getByTestId("header-xp-mobile")).toBeVisible();
  await expect(page.getByTestId("header-xp")).toBeHidden();
  await expect(
    page.getByTestId("header-xp-mobile").getByText(/سطح/),
  ).toBeVisible();

  for (const path of [
    "/courses",
    "/courses/system-design-basics",
    "/dashboard",
    "/achievements",
    "/pet",
    "/cases",
  ]) {
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, `horizontal overflow on ${path}`).toBeLessThanOrEqual(1);
  }
});
