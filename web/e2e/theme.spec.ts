import { expect, test } from "@playwright/test";

test("the theme choice applies immediately and survives a reload", async ({ page }) => {
  await page.goto("/login");

  const html = page.locator("html");
  const toggle = page.getByRole("button", { name: "انتخاب تم" });

  await toggle.click();
  await page.getByRole("button", { name: "روشن" }).click();
  await expect(html).not.toHaveClass(/dark/);

  await toggle.click();
  await page.getByRole("button", { name: "تاریک" }).click();
  await expect(html).toHaveClass(/dark/);

  // The pre-paint script must restore dark mode without a flash.
  await page.reload();
  await expect(html).toHaveClass(/dark/);
  await expect(
    page.getByRole("heading", { name: "ورود به نارم" }),
  ).toBeVisible();

  // And switching back to light is persisted too.
  await page.getByRole("button", { name: "انتخاب تم" }).click();
  await page.getByRole("button", { name: "روشن" }).click();
  await page.reload();
  await expect(html).not.toHaveClass(/dark/);
});
