import "dotenv/config";
import { spawn, type ChildProcess } from "node:child_process";
import path from "node:path";
import bcrypt from "bcryptjs";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { answerAllQuestions } from "./answer-questions";

/**
 * With all Sprint 6 flags turned off the old app still works, no new cases or
 * pet assignments are created, and existing XP/evidence/case rows stay intact.
 * This runs a second production server with the feature env vars disabled.
 */
const prisma = new PrismaClient();
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const password = "playwright-1405";
const port = 3199;
const base = `http://127.0.0.1:${port}`;
let server: ChildProcess | null = null;

async function waitForServer() {
  for (let attempt = 0; attempt < 160; attempt += 1) {
    try {
      const response = await fetch(`${base}/login`);
      if (response.status < 500) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error("flag-off server did not start in time");
}

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  const nextBin = path.resolve("node_modules/next/dist/bin/next");
  server = spawn(
    process.execPath,
    [nextBin, "start", "-p", String(port), "-H", "127.0.0.1"],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        // This second server listens on its own origin, so pin Auth.js to it
        // rather than letting it fall back to the NEXT_PUBLIC_APP_URL origin.
        AUTH_URL: base,
        FEATURE_CASE_FILES: "false",
        FEATURE_PET_MISTAKES: "0",
        FEATURE_CONCEPTUAL_FEEDBACK: "off",
        FEATURE_ARENA: "false",
        LLM_PROVIDER: "mock",
        TUTOR_PROVIDER: "mock",
        FEEDBACK_PROVIDER: "mock",
      },
      stdio: "ignore",
    },
  );
  await waitForServer();
});

test.afterAll(async () => {
  const child = server;
  server = null;
  if (child) {
    child.kill();
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 2000);
      child.once("exit", () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }
  await prisma.$disconnect();
});

test("disabled flags hide Sprint 6 UI and APIs without deleting existing data", async ({
  page,
}) => {
  const email = `e2e-flag-off-${suffix}@narm.test`;
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { email, name: "کاربر پرچم خاموش", passwordHash, xp: 12 },
    select: { id: true },
  });
  const lesson = await prisma.lesson.findFirstOrThrow({
    where: {
      slug: "scalability",
      course: { slug: "system-design-basics" },
    },
    include: {
      questions: {
        where: { variant: 1 },
        orderBy: { order: "asc" },
        include: { options: { orderBy: { order: "asc" } } },
      },
    },
  });
  const first = lesson.questions.find((question) => question.order === 1);
  const second = lesson.questions.find((question) => question.order === 2);
  if (!first || !second) throw new Error("seeded scalability questions missing");

  const existingCase = await prisma.caseFile.create({
    data: {
      userId: user.id,
      lessonId: lesson.id,
      questionId: first.id,
      status: "CAUSE",
      activeKey: `${user.id}:${first.id}`,
      openedAt: new Date(),
      createdAt: new Date(),
    },
    select: { id: true },
  });
  const evidenceKey = `flag-off:${suffix}`;
  await prisma.learningEvidence.create({
    data: {
      userId: user.id,
      lessonId: lesson.id,
      questionId: first.id,
      kind: "APPLY",
      source: "QUIZ_ATTEMPT",
      sourceId: `seed-${suffix}`,
      eventKey: evidenceKey,
      isCorrect: true,
      occurredAt: new Date(),
    },
  });
  await prisma.xpEvent.create({
    data: {
      userId: user.id,
      amount: 12,
      reason: "flag_off_seed",
      sourceId: `seed-${suffix}`,
      createdAt: new Date(),
    },
  });

  await page.goto(`${base}/login`);
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill(password);
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page).toHaveURL(/\/courses/);

  const rail = page.getByTestId("app-sidebar");
  await expect(rail).toBeVisible();
  await expect(
    rail.getByRole("link", { name: "پرونده‌ها", exact: true }),
  ).toHaveCount(0);

  const arenaProfilePage = await page.goto(`${base}/arena/profile`);
  expect([200, 404]).toContain(arenaProfilePage?.status());
  await expect(
    page.getByRole("heading", { name: "این صفحه پیدا نشد" }),
  ).toBeVisible();
  await expect(page.getByTestId("arena-profile-page")).toHaveCount(0);

  const casesPage = await page.goto(`${base}/cases`);
  expect([200, 404]).toContain(casesPage?.status());
  await expect(
    page.getByRole("heading", { name: "این صفحه پیدا نشد" }),
  ).toBeVisible();
  await expect(page.getByTestId("case-panel")).toHaveCount(0);

  await page.goto(`${base}/dashboard`);
  await expect(page.getByText("عادت روزانه", { exact: true })).toBeVisible();
  await expect(page.getByTestId("next-step")).toBeVisible();
  await expect(page.getByTestId("today-rhythm-card")).toBeVisible();
  await expect(page.getByTestId("today-case-card")).toHaveCount(0);
  await expect(page.getByTestId("today-pet-card")).toHaveCount(0);

  await page.goto(`${base}/pet`);
  await expect(page.getByRole("heading", { name: "اتاق پت" })).toBeVisible();
  await expect(page.getByTestId("pet-mistake-card")).toHaveCount(0);
  expect(
    await prisma.petMistakeDay.count({ where: { userId: user.id } }),
  ).toBe(0);

  const casesApi = await page.request.post(`${base}/api/cases`, {
    data: { questionId: first.id },
  });
  expect(casesApi.status()).toBe(404);
  expect((await casesApi.json()).error).toContain("فعال نیست");

  const stepApi = await page.request.post(
    `${base}/api/cases/${existingCase.id}/step`,
    {
      data: {
        stage: "CAUSE",
        requestId: `flag-off-step-${suffix}`,
        selectedKey: "a",
      },
    },
  );
  expect(stepApi.status()).toBe(404);
  expect((await stepApi.json()).error).toContain("فعال نیست");

  const petApi = await page.request.post(`${base}/api/pet/mistake`, {
    data: { mistakeId: "pet_mistake_scale_out", optionId: "missing-option" },
  });
  expect(petApi.status()).toBe(404);
  expect((await petApi.json()).error).toContain("فعال نیست");

  // The lesson quiz still works, records base evidence/XP, but hides the
  // conceptual feedback block and case links.
  await page.goto(`${base}/courses/system-design-basics/lessons/scalability`);
  // The remaining questions are text questions; the server requires an answer
  // for every question of the served variant.
  await answerAllQuestions(page, "پاسخ آزمایشی", async ({ index, retry, block, fill }) => {
    if (retry) {
      await fill();
      return;
    }
    if (index === 0) {
      await block
        .locator(
          `input[type="radio"][value="${
            first.options.find((option) => option.isCorrect)!.id
          }"]`,
        )
        .check();
    } else if (index === 1) {
      await block
        .locator(
          `input[type="radio"][value="${
            second.options.find((option) => !option.isCorrect)!.id
          }"]`,
        )
        .check();
    } else {
      await fill();
    }
  });
  await page.getByRole("button", { name: "ارسال پاسخ‌ها" }).click();
  await expect(page.getByText(/نمرهٔ تو:/)).toBeVisible();
  await expect(page.getByText(/XP گرفتی/)).toBeVisible();
  await expect(page.getByTestId("concept-feedback")).toHaveCount(0);
  await expect(page.getByTestId("concept-next")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: /ساختن پرونده برای این اشتباه/ }),
  ).toHaveCount(0);

  expect(
    await prisma.learningEvidence.count({
      where: { userId: user.id, source: "QUIZ_ATTEMPT" },
    }),
  ).toBe(5);

  // Existing rows survived the disabled flag and no reverse migration was needed.
  expect(
    await prisma.caseFile.count({ where: { id: existingCase.id } }),
  ).toBe(1);
  expect(
    await prisma.learningEvidence.count({
      where: { userId: user.id, eventKey: evidenceKey },
    }),
  ).toBe(1);
  expect(
    await prisma.xpEvent.count({
      where: { userId: user.id, sourceId: `seed-${suffix}` },
    }),
  ).toBe(1);
  const after = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { xp: true },
  });
  expect(after.xp).toBeGreaterThanOrEqual(12);
});

test("disabled Arena flag hides the landing entry and returns 404 on every Arena route", async ({
  page,
}) => {
  await page.goto(`${base}/`);
  await expect(page.getByTestId("landing-arena")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "آرنای نارم" }),
  ).toHaveCount(0);

  for (const route of [
    "/arena",
    "/arena/last-ticket",
    "/arena/compare",
    "/arena/result/last-ticket/v1-0000",
    "/arena/result/last-ticket/v1-0000/card?format=og",
  ]) {
    const response = await page.goto(`${base}${route}`);
    expect(response?.status(), route).toBe(404);
    if (!route.includes("/card")) {
      await expect(
        page.getByRole("heading", { name: "این صفحه پیدا نشد" }),
      ).toBeVisible();
    }
  }

  // A valid result card is still blocked while the flag is off.
  const card = await page.request.get(
    `${base}/arena/result/last-ticket/v1-0000/card?format=og`,
  );
  expect(card.status()).toBe(404);

  const play = await page.request.post(`${base}/api/arena/plays`, {
    data: { scenarioSlug: "last-ticket", code: "v1-0000" },
  });
  expect(play.status()).toBe(404);
});
