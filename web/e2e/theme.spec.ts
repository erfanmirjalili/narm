import { expect, test } from "@playwright/test";

test("the theme choice applies immediately and survives a reload", async ({ page }) => {
  await page.goto("/login");

  const html = page.locator("html");
  const toggle = page.getByRole("button", { name: "انتخاب تم" });

  // Dark is the default for a first-time visitor.
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(html).toHaveClass(/dark/);

  // Retired palettes are no longer offered; pink is the new option.
  await toggle.click();
  await expect(
    page.getByRole("group", { name: "انتخاب تم" }).getByRole("button"),
  ).toHaveCount(5);
  await expect(page.getByRole("button", { name: "روشن", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "فیروزه‌ای" })).toHaveCount(0);

  await page.getByRole("button", { name: "صورتی", exact: true }).click();
  await expect(html).toHaveAttribute("data-theme", "pink");
  await expect(html).toHaveClass(/dark/);
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "pink");

  await toggle.click();
  await page.getByRole("button", { name: "جنگل", exact: true }).click();
  await expect(html).toHaveAttribute("data-theme", "forest");
  await expect(html).toHaveClass(/dark/);
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "forest");

  await toggle.click();
  await page.getByRole("button", { name: "بنفشه", exact: true }).click();
  await expect(html).toHaveAttribute("data-theme", "violet");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "violet");

  // Legacy stored values for retired palettes fall back to the dark default.
  await page.evaluate(() => window.localStorage.setItem("narm-theme", "light"));
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.evaluate(() => window.localStorage.setItem("narm-theme", "teal"));
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");

  // System mode follows the OS: light OS uses the hidden light fallback and
  // dark OS uses the dark default.
  await page.emulateMedia({ colorScheme: "light" });
  await toggle.click();
  await page.getByRole("button", { name: "هماهنگ با سیستم" }).click();
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect(html).not.toHaveClass(/dark/);
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect(
    page.getByRole("heading", { name: "ورود به نارم" }),
  ).toBeVisible();

  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(html).toHaveClass(/dark/);
});
