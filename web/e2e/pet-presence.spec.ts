import "dotenv/config";
import bcrypt from "bcryptjs";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * The floating corner pet is intentionally gone. The pet now lives in the
 * dedicated /pet room and the dashboard Today card, while the sidebar links to
 * it with the same generic paw icon as every other nav item. These checks guard
 * that no overlay remains while the pet system stays intact.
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

/** UTC-midnight marker for the Tehran local calendar day `offset` days ago. */
function localDayMarker(offset = 0): Date {
  const key = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const base = Date.parse(`${key}T00:00:00.000Z`);
  return new Date(base - offset * 24 * 60 * 60 * 1000);
}

test.beforeAll(async () => {
  const learnerId = await createUser(users.learner, "یادگیرنده بدون پت شناور", "LEARNER");
  await createUser(users.teacher, "معلم بدون پت شناور", "TEACHER");
  await prisma.pet.create({
    data: { userId: learnerId, species: "CAT" },
  });
  // Four local days with two completed lessons each = 4 × 24 = 96 growth,
  // which reaches TEEN so the tests prove the exact stage is rendered.
  await prisma.streakDay.createMany({
    data: [0, 1, 2, 3].map((offset) => ({
      userId: learnerId,
      day: localDayMarker(offset),
      lessonsCompleted: 2,
      totalAnswers: 2,
      correctAnswers: 2,
    })),
  });
});

test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { contains: suffix } } });
  await prisma.$disconnect();
});

test("learner pages have no floating pet while the sidebar paw icon and pet room remain", async ({
  page,
}) => {
  await signIn(page, users.learner);

  const rail = page.getByTestId("app-sidebar");
  const petLink = rail.getByRole("link", { name: "پت من", exact: true });
  await expect(petLink).toBeVisible();
  // The sidebar stays uniform: no pet character sprite, just the standard icon.
  await expect(
    petLink.locator('svg[role="img"][data-pet-character]'),
  ).toHaveCount(0);
  const railIcon = petLink.locator("svg");
  await expect(railIcon).toHaveCount(1);
  await expect(railIcon).toHaveAttribute("aria-hidden", "true");

  for (const path of ["/dashboard", "/courses", "/cases", "/review"]) {
    await page.goto(path);
    await expect(page.getByTestId("corner-pet")).toHaveCount(0);
    await expect(page.getByTestId("pixel-panel")).toHaveCount(0);
    await expect(page.getByTestId("corner-pet-restore")).toHaveCount(0);
    await expect(page.locator(".corner-pet-anchor")).toHaveCount(0);
  }

  // The dashboard companion card still renders the exact pet stage.
  await page.goto("/dashboard");
  const cardAvatar = page
    .getByTestId("today-pet-card")
    .locator("svg[data-pet-character]");
  await expect(cardAvatar).toHaveCount(1);
  await expect(cardAvatar).toHaveAttribute("data-pet-character", "CAT");
  await expect(cardAvatar).toHaveAttribute("data-pet-stage", "TEEN");

  await page.goto("/pet");
  await expect(page.getByRole("heading", { name: "اتاق پت" })).toBeVisible();
  await expect(page.getByTestId("pet-avatar").first()).toHaveAttribute(
    "data-stage",
    "TEEN",
  );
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
