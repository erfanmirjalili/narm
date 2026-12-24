import "dotenv/config";
import bcrypt from "bcryptjs";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { answerAllQuestions } from "./answer-questions";

/**
 * Companion-that-remembers through the real UI: one-time named adoption,
 * growth from persisted activity, shared memory timeline, study-driven
 * personality and daily wish, milestone keepsakes, one bubble per cooldown,
 * absence warmth and mute handling. None of these interactions write XP.
 */
const prisma = new PrismaClient();
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const password = "narm-dev-1405";

const users = {
  learner: `e2e-companion-learner-${suffix}@narm.test`,
  muted: `e2e-companion-muted-${suffix}@narm.test`,
  away: `e2e-companion-away-${suffix}@narm.test`,
};

const ids = { learner: "", muted: "", away: "" };

function tehranHour(): number {
  return Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Tehran",
      hourCycle: "h23",
      hour: "2-digit",
    }).format(new Date()),
  );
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

async function createUser(email: string, name: string): Promise<string> {
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { email, name, passwordHash, timeZone: "Asia/Tehran" },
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
  ids.learner = await createUser(users.learner, "همراه‌دار");
  ids.muted = await createUser(users.muted, "همراه ساکت");
  ids.away = await createUser(users.away, "برگشتی");

  const hour = tehranHour();
  const nonQuiet = {
    quietHoursStart: (hour + 1) % 24,
    quietHoursEnd: (hour + 2) % 24,
  };

  // Three past/modern local days with one lesson each = 3 × (10 + 4) = 42
  // growth points, enough for SMALL. No XP rows are created.
  await prisma.streakDay.createMany({
    data: [0, 1, 2].map((offset) => ({
      userId: ids.learner,
      day: localDayMarker(offset),
      lessonsCompleted: 1,
      totalAnswers: 2,
      correctAnswers: 2,
    })),
  });

  await prisma.user.update({
    where: { id: ids.away },
    data: { lastActiveDay: localDayMarker(4) },
  });
  await prisma.pet.createMany({
    data: [
      {
        userId: ids.muted,
        name: "ساکت",
        species: "CAT",
        adoptedAt: new Date(),
      },
      {
        userId: ids.away,
        name: "خفته",
        species: "CAT",
        adoptedAt: localDayMarker(6),
      },
    ],
  });
  await prisma.userSetting.createMany({
    data: [
      {
        userId: ids.learner,
        petMuted: false,
        ...nonQuiet,
      },
      {
        userId: ids.muted,
        petMuted: true,
        ...nonQuiet,
      },
      {
        userId: ids.away,
        petMuted: false,
        ...nonQuiet,
      },
    ],
  });
});

test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { contains: suffix } } });
  await prisma.$disconnect();
});

test("adopts one named companion, grows, talks and persists a keepsake without XP", async ({
  page,
}) => {
  await signIn(page, users.learner);
  await page.goto("/pet");

  const studio = page.getByTestId("pet-studio");
  await expect(page.getByRole("heading", { name: "اتاق پت" })).toBeVisible();
  await expect(studio.getByTestId("pet-adoption")).toBeVisible();
  await expect(studio.getByTestId("pet-name")).toHaveCount(0);

  await studio.getByTestId("pet-name-input").fill("نارنج");
  await studio.getByTestId("pet-adopt-species-CAT").click();
  await studio.getByTestId("pet-adopt-submit").click();

  await expect(studio.getByTestId("pet-name")).toHaveText("نارنج");
  await expect(studio.getByTestId("pet-avatar").first()).toHaveAttribute(
    "data-species",
    "CAT",
  );
  await expect(studio).toContainText("مرحلهٔ کوچک");
  await expect(studio.getByTestId("pet-growth-score")).toHaveText("۴۲");
  await expect(studio.getByTestId("pet-daily-wish")).toBeVisible();
  await expect(studio.getByTestId("pet-personality")).toBeVisible();
  await expect(studio.getByTestId("pet-memory-ADOPTION")).toContainText("نارنج");

  // One bubble appears immediately; a second click respects the cooldown.
  await page.getByRole("button", { name: "یک حرف بزن" }).click();
  await expect(studio.getByTestId("pet-speech")).toBeVisible();
  const firstBubble = (await studio.getByTestId("pet-speech").textContent()) ?? "";
  expect(firstBubble.trim().length).toBeGreaterThan(0);

  await page.getByRole("button", { name: "یک حرف بزن" }).click();
  await expect(studio.getByTestId("pet-studio-note")).toContainText(
    "حرف تازه‌ای ندارد",
  );

  // At SMALL the bookmark keepsake unlocks; the scarf stays locked.
  await expect(studio.getByTestId("pet-accessory-bookmark")).toBeEnabled();
  await expect(studio.getByTestId("pet-accessory-scarf")).toBeDisabled();
  await studio.getByTestId("pet-accessory-bookmark").click();
  await expect(studio.getByTestId("pet-equipped-accessory")).toContainText(
    "نشان کتاب",
  );

  await page.reload();
  await expect(studio.getByTestId("pet-name")).toHaveText("نارنج");
  await expect(studio.getByTestId("pet-avatar").first()).toHaveAttribute(
    "data-species",
    "CAT",
  );
  await expect(studio.getByTestId("pet-equipped-accessory")).toContainText(
    "نشان کتاب",
  );
  await expect(studio.getByTestId("pet-memory-ADOPTION")).toContainText("نارنج");
  await expect(studio.getByTestId("pet-adoption")).toHaveCount(0);

  const user = await prisma.user.findUniqueOrThrow({
    where: { id: ids.learner },
    select: { xp: true },
  });
  expect(user.xp).toBe(0);
  const pet = await prisma.pet.findUniqueOrThrow({
    where: { userId: ids.learner },
    select: { name: true, species: true, accessoryKey: true },
  });
  expect(pet).toEqual({ name: "نارنج", species: "CAT", accessoryKey: "bookmark" });
  expect(
    await prisma.petMemory.count({ where: { userId: ids.learner } }),
  ).toBe(1);
});

test("the companion room shows live mood, bond schedule and milestone keepsakes", async ({
  page,
}) => {
  await signIn(page, users.learner);
  await page.goto("/pet");

  await expect(page.getByRole("heading", { name: "اتاق پت" })).toBeVisible();
  const avatar = page.getByTestId("pet-avatar").first();
  await expect(avatar).toHaveAttribute("data-species", "CAT");
  await expect(avatar).toHaveAttribute("data-reaction", "idle");

  await expect(page.getByTestId("pet-mood")).toBeVisible();
  await expect(page.getByTestId("pet-activity")).toHaveCount(0);
  await expect(page.getByTestId("pet-greeting")).toHaveCount(0);
  const liveToggle = page.getByTestId("pet-live-toggle");
  await expect(liveToggle).toHaveAttribute("aria-pressed", "true");
  await liveToggle.click();
  await expect(liveToggle).toHaveAttribute("aria-pressed", "false");
  await expect(avatar).toHaveAttribute("data-ambient", "none");
  await liveToggle.click();
  await expect(liveToggle).toHaveAttribute("aria-pressed", "true");
  await expect(avatar).not.toHaveAttribute("data-ambient", "none");

  await expect(page.getByTestId("pet-bond-schedule")).toContainText("+۱ XP");
  await expect(page.getByTestId("pet-bond-schedule")).toContainText("+۳ XP");
  await expect(page.getByTestId("pet-accessory-bookmark")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByTestId("pet-accessory-lamp")).toBeDisabled();
  await expect(page.getByTestId("pet-memories")).toContainText(
    "دفترچهٔ خاطره‌ها",
  );
});

test("a muted companion shows no bubble and disables the talk button", async ({
  page,
}) => {
  await signIn(page, users.muted);
  await page.goto("/pet");

  await expect(page.getByTestId("pet-name")).toHaveText("ساکت");
  await expect(page.getByTestId("pet-studio-note")).toContainText("بی‌صدا");
  await expect(page.getByRole("button", { name: "یک حرف بزن" })).toBeDisabled();
  await expect(page.getByTestId("pet-speech")).toHaveCount(0);
});

test("after quiet days the companion naps and greets warmly without guilt", async ({
  page,
}) => {
  await signIn(page, users.away);
  await page.goto("/pet");

  await expect(page.getByTestId("pet-name")).toHaveText("خفته");
  await expect(page.getByTestId("pet-absence-note")).toContainText("استراحت");
  await expect(page.getByTestId("pet-greeting")).toContainText("خوش برگشتی");
  await expect(page.getByTestId("pet-mood")).toContainText("خواب‌آلود");
  await expect(page.getByTestId("pet-memories")).toContainText(
    "هنوز خاطره‌ای ثبت نشده",
  );
});

test("completing a quiz centers the adopted companion and auto-dismisses the celebration", async ({
  page,
}) => {
  await signIn(page, users.learner);
  const pet = await prisma.pet.findUniqueOrThrow({
    where: { userId: ids.learner },
    select: { name: true },
  });
  const lesson = await prisma.lesson.findFirstOrThrow({
    where: { course: { status: "PUBLISHED" } },
    select: { slug: true, course: { select: { slug: true } } },
  });

  await page.goto(`/courses/${lesson.course.slug}/lessons/${lesson.slug}`);
  await answerAllQuestions(page);
  await page.getByTestId("quiz-submit").click();

  const celebration = page.getByTestId("pet-celebration");
  await expect(page.getByTestId("quiz-complete")).toBeVisible();
  await expect(celebration).toBeVisible();
  await expect(celebration).toHaveAttribute("data-species", "CAT");
  await expect(celebration).toHaveAttribute("data-stage", "SMALL");
  await expect(celebration).toContainText(pet.name);

  // A real click on a result control succeeds while the overlay is mounted:
  // the celebration must be pointer-events-none and never block retry.
  const retryButton = page.getByRole("button", {
    name: "تمرین با سؤال‌های تازه",
  });
  await expect(retryButton).toBeEnabled();
  await retryButton.click();
  await expect(celebration).toHaveCount(0);
  await expect(page.getByTestId("quiz-complete")).toHaveCount(0);
  await expect(page.getByTestId("quiz-question")).toBeVisible();

  // Finish another round: the celebration disappears on its own after a few
  // seconds while the result controls remain visible.
  await answerAllQuestions(page);
  await page.getByTestId("quiz-submit").click();
  await expect(page.getByTestId("quiz-complete")).toBeVisible();
  await expect(celebration).toBeVisible();
  await expect(celebration).toHaveCount(0, { timeout: 7000 });
  await expect(page.getByTestId("quiz-complete")).toBeVisible();
});
