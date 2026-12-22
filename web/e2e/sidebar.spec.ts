import { expect, test, type Page } from "@playwright/test";

const DEMO_PASSWORD = "narm-dev-1405";

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page).toHaveURL(/\/courses/);
}

test.describe("desktop right rail", () => {
  test("shows the learner links, marks the active page and leaves the content clear", async ({
    page,
  }) => {
    await signIn(page, "learner@narm.dev");

    const rail = page.getByTestId("app-sidebar");
    await expect(rail).toBeVisible();
    await expect(page.getByTestId("app-menu-button")).toBeHidden();
    await expect(page.getByTestId("app-sidebar-toggle")).toHaveCount(0);
    await expect(page.getByTestId("header-xp")).toBeVisible();
    // Profile identity and XP live in the header; the rail is navigation-only.
    await expect(rail.locator("svg[data-avatar]")).toHaveCount(0);

    for (const name of ["دوره‌ها", "پیشرفت من", "مرور", "دوستان", "لیدربورد", "پت من"]) {
      await expect(rail.getByRole("link", { name, exact: true })).toBeVisible();
    }
    await expect(
      rail.getByRole("link", { name: "پنل معلم", exact: true }),
    ).toHaveCount(0);

    await page.goto("/dashboard");
    await expect(
      rail.getByRole("link", { name: "پیشرفت من", exact: true }),
    ).toHaveAttribute("aria-current", "page");

    // The rail is fixed on the right; main content must end before it starts.
    const railBox = await rail.boundingBox();
    const mainBox = await page.locator("#main-content").boundingBox();
    expect(railBox).not.toBeNull();
    expect(mainBox).not.toBeNull();
    expect(mainBox!.x + mainBox!.width).toBeLessThanOrEqual(railBox!.x + 1);
  });

  test("stays open on every page except lessons", async ({ page }) => {
    await signIn(page, "learner@narm.dev");

    const rail = page.getByTestId("app-sidebar");
    const main = page.locator("#main-content");
    await expect(rail).toBeVisible();
    const standardWidth = (await main.boundingBox())!.width;

    // Navigation and reloads keep the rail; there is no collapse control left.
    await page.goto("/dashboard");
    await expect(rail).toBeVisible();
    await page.reload();
    await expect(rail).toBeVisible();
    await expect(page.getByTestId("app-sidebar-toggle")).toHaveCount(0);

    // The quiz lives at the bottom of a lesson, so lessons go full width.
    await page.goto("/courses/system-design-basics/lessons/caching");
    await expect(page.getByRole("heading", { name: "کش (Caching)" })).toBeVisible();
    await expect(rail).toHaveCount(0);
    expect((await main.boundingBox())!.width).toBeGreaterThan(standardWidth);

    // Leaving the lesson brings the rail back.
    await page.goto("/courses");
    await expect(rail).toBeVisible();
  });

  test("a teacher gets the teacher entry point but no admin links", async ({ page }) => {
    await signIn(page, "teacher@narm.dev");
    const rail = page.getByTestId("app-sidebar");

    await expect(
      rail.getByRole("link", { name: "پنل معلم", exact: true }),
    ).toBeVisible();
    await expect(
      rail.getByRole("link", { name: "بازبینی", exact: true }),
    ).toHaveCount(0);
    await expect(rail.getByRole("link", { name: "دوره‌ها", exact: true })).toBeVisible();
    await expect(
      rail.getByRole("link", { name: "پنل معلم", exact: true }),
    ).toBeVisible();
    await expect(
      rail.getByRole("link", { name: "پت من", exact: true }),
    ).toHaveCount(0);
    await expect(
      rail.getByRole("link", { name: "پیشرفت من", exact: true }),
    ).toHaveCount(0);
    // Learner XP/streak widgets stay out of teacher headers.
    await expect(page.getByTestId("header-xp")).toHaveCount(0);
    await expect(page.getByTestId("header-xp-mobile")).toHaveCount(0);
  });

  test("an admin gets the admin links and no learner-only pet entry", async ({ page }) => {
    await signIn(page, "admin@narm.dev");
    const rail = page.getByTestId("app-sidebar");

    for (const name of ["پنل معلم", "بازبینی", "مصرف AI", "تحلیل"]) {
      await expect(rail.getByRole("link", { name, exact: true })).toBeVisible();
    }
    await expect(
      rail.getByRole("link", { name: "پت من", exact: true }),
    ).toHaveCount(0);
    await expect(
      rail.getByRole("link", { name: "پیشرفت من", exact: true }),
    ).toHaveCount(0);
    await expect(page.getByTestId("header-xp")).toHaveCount(0);
    await expect(page.getByTestId("header-xp-mobile")).toHaveCount(0);
  });

  test("keeps the pet link in view on shorter desktop windows", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await signIn(page, "learner@narm.dev");

    const petLink = page
      .getByTestId("app-sidebar")
      .getByRole("link", { name: "پت من", exact: true });
    await expect(petLink).toBeVisible();
    await expect(petLink).toBeInViewport();
  });
});

test.describe("mobile drawer", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("opens from the right, closes on Escape and follows a link", async ({ page }) => {
    await signIn(page, "learner@narm.dev");

    await expect(page.getByTestId("app-sidebar")).toBeHidden();
    const trigger = page.getByTestId("app-menu-button");
    await expect(trigger).toBeVisible();

    await trigger.click();
    const drawer = page.getByTestId("app-mobile-drawer");
    await expect(drawer).toBeVisible();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(drawer.locator("svg[data-avatar]")).toHaveCount(0);

    const box = await drawer.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x + box!.width).toBeGreaterThanOrEqual(389);
    await expect(
      drawer.getByRole("link", { name: "پت من", exact: true }),
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(trigger).toBeFocused();

    await trigger.click();
    await drawer.getByRole("link", { name: "دوره‌ها", exact: true }).click();
    await expect(page).toHaveURL(/\/courses/);
    await expect(drawer).toHaveCount(0);
  });
});
