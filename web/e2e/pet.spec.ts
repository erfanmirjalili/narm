import "dotenv/config";
import bcrypt from "bcryptjs";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * S4-D through the real UI: the pet is derived from persisted activity, a bubble
 * appears once and then respects the ten-minute cooldown, care interactions add
 * care points but never write XP, the species choice persists, the pet room
 * animates the companion, and a muted pet stays silent.
 */
const prisma = new PrismaClient();
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const password = "narm-dev-1405";

const users = {
  learner: `e2e-pet-learner-${suffix}@narm.test`,
  muted: `e2e-pet-muted-${suffix}@narm.test`,
};

const ids = { learner: "", muted: "" };

function tehranHour(): number {
  return Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Tehran",
      hourCycle: "h23",
      hour: "2-digit",
    }).format(new Date()),
  );
}

async function createUser(email: string, name: string): Promise<string> {
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { email, name, passwordHash },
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
  ids.learner = await createUser(users.learner, "پت‌دار");
  ids.muted = await createUser(users.muted, "پت ساکت");

  // Eight active days = 40 care points, enough for the SMALL stage. No XP is
  // created: StreakDay rows alone only drive the derived care score.
  await prisma.streakDay.createMany({
    data: Array.from({ length: 8 }, (_, index) => ({
      userId: ids.learner,
      day: new Date(Date.UTC(2026, 10, 1 + index)),
      lessonsCompleted: 1,
    })),
  });

  const hour = tehranHour();
  await prisma.userSetting.createMany({
    data: [
      {
        userId: ids.learner,
        petMuted: false,
        quietHoursStart: (hour + 1) % 24,
        quietHoursEnd: (hour + 2) % 24,
      },
      {
        userId: ids.muted,
        petMuted: true,
        quietHoursStart: (hour + 1) % 24,
        quietHoursEnd: (hour + 2) % 24,
      },
    ],
  });
});

test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { contains: suffix } } });
  await prisma.$disconnect();
});

test("growth, one bubble per cooldown, care without XP and a persisted species", async ({
  page,
}) => {
  await signIn(page, users.learner);
  await page.goto("/pet");

  const studio = page.getByTestId("pet-studio");
  await expect(page.getByRole("heading", { name: "اتاق پت" })).toBeVisible();
  await expect(studio).toContainText("مرحلهٔ کوچک");
  await expect(page.getByTestId("pet-care-score")).toHaveText("۴۰");
  await expect(page.getByTestId("pet-avatar").first()).toHaveAttribute(
    "data-species",
    "DOG",
  );

  await page.getByRole("button", { name: "یک حرف بزن" }).click();
  await expect(page.getByTestId("pet-speech")).toBeVisible();
  const firstBubble = (await page.getByTestId("pet-speech").textContent()) ?? "";
  expect(firstBubble.trim().length).toBeGreaterThan(0);

  await page.getByRole("button", { name: "یک حرف بزن" }).click();
  await expect(page.getByTestId("pet-studio-note")).toContainText("حرف تازه‌ای ندارد");

  await page.getByRole("button", { name: "نوازش (+۲)" }).click();
  await expect(page.getByTestId("pet-care-score")).toHaveText("۴۲");

  await page.getByTestId("pet-species-CAT").click();
  await expect(page.getByTestId("pet-avatar").first()).toHaveAttribute(
    "data-species",
    "CAT",
  );

  await page.reload();
  await expect(page.getByTestId("pet-care-score")).toHaveText("۴۲");
  await expect(page.getByTestId("pet-avatar").first()).toHaveAttribute(
    "data-species",
    "CAT",
  );
  await expect(page.getByTestId("pet-species-CAT")).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: ids.learner },
    select: { xp: true },
  });
  expect(user.xp).toBe(0);
});

test("the pet room shows the animated companion, bond schedule and species gallery", async ({
  page,
}) => {
  await signIn(page, users.learner);
  await page.goto("/pet");

  await expect(page.getByRole("heading", { name: "اتاق پت" })).toBeVisible();

  const avatar = page.getByTestId("pet-avatar").first();
  const current = await avatar.getAttribute("data-species");
  expect(["DOG", "CAT", "CRAB"]).toContain(current);
  await expect(avatar).toHaveAttribute("data-reaction", "idle");

  // The live mode cycles a mood-driven idle behavior and can be paused.
  await expect(page.getByTestId("pet-mood")).toBeVisible();
  await expect(page.getByTestId("pet-activity")).toBeVisible();
  const liveToggle = page.getByTestId("pet-live-toggle");
  await expect(liveToggle).toHaveAttribute("aria-pressed", "true");
  await liveToggle.click();
  await expect(liveToggle).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByTestId("pet-activity")).toContainText("خاموش");
  await liveToggle.click();
  await expect(liveToggle).toHaveAttribute("aria-pressed", "true");

  // The gallery always lists all three species and reflects the active one.
  for (const key of ["DOG", "CAT", "CRAB"]) {
    await expect(page.getByTestId(`pet-species-${key}`)).toBeVisible();
  }
  await expect(page.getByTestId(`pet-species-${current}`)).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  // The pet is still SMALL here, so choosing another species is allowed and
  // updates the large animated preview.
  const next = current === "DOG" ? "CAT" : "DOG";
  await page.getByTestId(`pet-species-${next}`).click();
  await expect(page.getByTestId(`pet-species-${next}`)).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByTestId("pet-avatar").first()).toHaveAttribute(
    "data-species",
    next,
  );

  await expect(page.getByTestId("pet-bond-schedule")).toContainText("+۱ XP");
  await expect(page.getByTestId("pet-bond-schedule")).toContainText("+۵ XP");
});

test("a muted pet shows no bubble and disables the talk button", async ({ page }) => {
  await signIn(page, users.muted);
  await page.goto("/pet");

  await expect(page.getByTestId("pet-studio-note")).toContainText("بی‌صدا");
  await expect(page.getByRole("button", { name: "یک حرف بزن" })).toBeDisabled();
  await expect(page.getByTestId("pet-speech")).toHaveCount(0);
});
