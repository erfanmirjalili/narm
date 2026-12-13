import "dotenv/config";
import bcrypt from "bcryptjs";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * The corner pet is a cosmetic panel: it follows the learner's chosen species,
 * shows their streak as five hearts, reacts to a click and to quiz outcomes,
 * stays still for reduced motion, hides permanently and is never shown inside
 * the pet room (or for teachers). It must never touch XP.
 */
const prisma = new PrismaClient();
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const password = "narm-dev-1405";

const users = {
  learner: `e2e-corner-learner-${suffix}@narm.test`,
  teacher: `e2e-corner-teacher-${suffix}@narm.test`,
};

const ids = { learner: "", teacher: "" };

function localDay(): Date {
  const key = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  return new Date(`${key}T00:00:00.000Z`);
}

async function createUser(
  email: string,
  name: string,
  role: "LEARNER" | "TEACHER",
): Promise<string> {
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      email,
      name,
      passwordHash,
      role,
      currentStreak: role === "LEARNER" ? 3 : 0,
      lastActiveDay: role === "LEARNER" ? localDay() : null,
    },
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
  ids.learner = await createUser(users.learner, "پت گوشه‌ای", "LEARNER");
  ids.teacher = await createUser(users.teacher, "معلم بدون پت", "TEACHER");

  // A chosen species is the single source of truth for the panel.
  await prisma.pet.create({
    data: { userId: ids.learner, species: "CRAB" },
  });
});

test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { contains: suffix } } });
  await prisma.$disconnect();
});

test("shows the chosen pet, streak hearts and answers a click", async ({ page }) => {
  await signIn(page, users.learner);
  await page.goto("/dashboard");

  const panel = page.getByTestId("corner-pet");
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute("data-pet", "CRAB");
  await expect(panel).toHaveAttribute("data-asleep", "false");
  await expect(page.getByTestId("pixel-panel")).toHaveAttribute(
    "data-scene",
    /^(day|evening|night)$/,
  );

  const hearts = page.getByTestId("streak-hearts");
  await expect(hearts).toHaveAttribute("data-filled", "3");
  await expect(hearts).toHaveAttribute("data-total", "5");
  await expect(hearts.locator("svg")).toHaveCount(5);

  await page.getByRole("button", { name: /بازی با پت/ }).click();
  await expect(panel).toHaveAttribute("data-reaction", "happy");

  // Cosmetic only: no XP, care or streak write.
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: ids.learner },
    select: { xp: true, currentStreak: true },
  });
  expect(user.xp).toBe(0);
  expect(user.currentStreak).toBe(3);
});

test("reacts to correct and wrong quiz answers, then to the total", async ({ page }) => {
  await signIn(page, users.learner);
  await page.goto("/courses");
  const panel = page.getByTestId("corner-pet");
  await expect(panel).toBeVisible();
  // The listen effect attaches after hydration; wait for it before dispatching.
  await expect(panel).toHaveAttribute("data-hydrated", "true");

  // Two right answers: per-answer happy poses, then a celebration.
  await page.evaluate(() => {
    window.dispatchEvent(
      new CustomEvent("narm:companion-reaction", {
        detail: { type: "quiz", answers: [true, true] },
      }),
    );
  });
  await expect(panel).toHaveAttribute("data-reaction", "happy");
  await expect(panel).toHaveAttribute("data-reaction", "celebrate", {
    timeout: 5_000,
  });

  // Two wrong answers end on the sad reaction.
  await page.evaluate(() => {
    window.dispatchEvent(
      new CustomEvent("narm:companion-reaction", {
        detail: { type: "quiz", answers: [false, false] },
      }),
    );
  });
  await expect(panel).toHaveAttribute("data-reaction", "sad");

  // One right and one wrong ends on the neutral happy pose.
  await page.evaluate(() => {
    window.dispatchEvent(
      new CustomEvent("narm:companion-reaction", {
        detail: { type: "quiz", answers: [true, false] },
      }),
    );
  });
  await expect(panel).toHaveAttribute("data-reaction", "happy", {
    timeout: 5_000,
  });
});

test("shows a quiz message as a bubble above the panel and closes it", async ({
  page,
}) => {
  await signIn(page, users.learner);
  await page.goto("/courses");
  const panel = page.getByTestId("corner-pet");
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute("data-hydrated", "true");

  await page.evaluate(() => {
    window.dispatchEvent(
      new CustomEvent("narm:companion-reaction", {
        detail: {
          type: "quiz",
          answers: [true, false],
          message: "پت می‌گوید ادامه بده.",
        },
      }),
    );
  });

  const bubble = page.getByTestId("corner-pet-bubble");
  await expect(bubble).toContainText("پت می‌گوید ادامه بده.");
  await page.getByRole("button", { name: "بستن پیام پت" }).click();
  await expect(bubble).toHaveCount(0);
});

test("hide persists across reloads and the pet room has no panel", async ({ page }) => {
  await signIn(page, users.learner);
  await page.goto("/dashboard");

  await page.getByTestId("corner-pet-hide").click();
  await expect(page.getByTestId("corner-pet")).toHaveCount(0);
  await expect(page.getByTestId("corner-pet-restore")).toBeVisible();

  await page.reload();
  await expect(page.getByTestId("corner-pet")).toHaveCount(0);
  await page.getByTestId("corner-pet-restore").click();
  await expect(page.getByTestId("corner-pet")).toBeVisible();

  await page.goto("/pet");
  await expect(page.getByRole("heading", { name: "اتاق پت" })).toBeVisible();
  await expect(page.getByTestId("corner-pet")).toHaveCount(0);

  await page.goto("/courses");
  await expect(page.getByTestId("corner-pet")).toBeVisible();
});

test("stays completely still with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page, users.learner);
  await page.goto("/dashboard");

  const panel = page.getByTestId("corner-pet");
  await expect(panel).toHaveAttribute("data-reduced-motion", "true");
  await expect(panel).toHaveAttribute("data-motion", "static");
});

test("teachers never see the learner panel", async ({ page }) => {
  await signIn(page, users.teacher);
  await page.goto("/courses");
  await expect(page.getByTestId("corner-pet")).toHaveCount(0);
});
