import "dotenv/config";
import bcrypt from "bcryptjs";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * The floating corner pet is intentionally gone. The pet now lives in the
 * dedicated /pet room, the dashboard Today card and a small sidebar avatar.
 * These checks guard that no overlay remains while the pet system stays intact.
 */
const prisma = new PrismaClient();
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const password = "narm-dev-1405";

const users = {
  learner: `e2e-presence-learner-${suffix}@narm.test`,
  teacher: `e2e-presence-teacher-${suffix}@narm.test`,
};

async function createUser(
  email: string,
  name: string,
  role: "LEARNER" | "TEACHER",
): Promise<string> {
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { email, name, passwordHash, role },
    select: { id: true },
  });
  return user.id;
}

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill(password);
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page).toHaveURL(/\/courses/);
}

test.beforeAll(async () => {
  const learnerId = await createUser(users.learner, "یادگیرنده بدون پت شناور", "LEARNER");
  await createUser(users.teacher, "معلم بدون پت شناور", "TEACHER");
  await prisma.pet.create({
    data: { userId: learnerId, species: "CRAB" },
  });
});

test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { contains: suffix } } });
  await prisma.$disconnect();
});

test("learner pages have no floating pet while the sidebar avatar and pet room remain", async ({
  page,
}) => {
  await signIn(page, users.learner);

  const rail = page.getByTestId("app-sidebar");
  const petLink = rail.getByRole("link", { name: "پت من", exact: true });
  await expect(petLink).toBeVisible();
  // The chosen pet replaces the generic paw icon inside the existing nav item.
  await expect(
    petLink.locator('svg[role="img"][aria-label="خرچنگ"]'),
  ).toHaveCount(1);

  for (const path of ["/dashboard", "/courses", "/cases", "/review"]) {
    await page.goto(path);
    await expect(page.getByTestId("corner-pet")).toHaveCount(0);
    await expect(page.getByTestId("pixel-panel")).toHaveCount(0);
    await expect(page.getByTestId("corner-pet-restore")).toHaveCount(0);
    await expect(page.locator(".corner-pet-anchor")).toHaveCount(0);
  }

  await page.goto("/pet");
  await expect(page.getByRole("heading", { name: "اتاق پت" })).toBeVisible();
  await expect(page.getByTestId("pet-studio")).toBeVisible();
  await expect(page.getByTestId("corner-pet")).toHaveCount(0);
});

test("the mobile layout never mounts the old floating panel", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await signIn(page, users.learner);
  await page.goto("/dashboard");
  await expect(page.getByTestId("corner-pet")).toHaveCount(0);
  await expect(page.getByTestId("corner-pet-restore")).toHaveCount(0);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
});

test("teachers keep a clean console with no pet overlay", async ({ page }) => {
  await signIn(page, users.teacher);
  await page.goto("/courses");
  await expect(page.getByTestId("corner-pet")).toHaveCount(0);
  await expect(page.getByTestId("corner-pet-restore")).toHaveCount(0);
});
