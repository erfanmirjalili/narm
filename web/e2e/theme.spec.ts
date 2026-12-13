import { expect, test } from "@playwright/test";

test("the theme choice applies immediately and survives a reload", async ({ page }) => {
  await page.goto("/login");

  const html = page.locator("html");
  const toggle = page.getByRole("button", { name: "انتخاب تم" });

  // Dark is the default for a first-time visitor.
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(html).toHaveClass(/dark/);

  await toggle.click();
  await page.getByRole("button", { name: "روشن" }).click();
  await expect(html).toHaveAttribute("data-theme", "light");
  await expect(html).not.toHaveClass(/dark/);

  // The pre-paint script must restore the saved theme without a flash.
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "light");

  await toggle.click();
  await page.getByRole("button", { name: "جنگل" }).click();
  await expect(html).toHaveAttribute("data-theme", "forest");
  await expect(html).toHaveClass(/dark/);
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "forest");

  await toggle.click();
  await page.getByRole("button", { name: "بنفشه" }).click();
  await expect(html).toHaveAttribute("data-theme", "violet");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "violet");
  await expect(
    page.getByRole("heading", { name: "ورود به نارم" }),
  ).toBeVisible();

  // System mode follows the OS preference and stores no explicit theme.
  await page.emulateMedia({ colorScheme: "light" });
  await toggle.click();
  await page.getByRole("button", { name: "هماهنگ با سیستم" }).click();
  await expect(html).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "light");
});
