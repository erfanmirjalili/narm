import "dotenv/config";
import bcrypt from "bcryptjs";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

/**
 * Optional streak reminder emails through the real UI and scheduler endpoint:
 * off by default, opt-in with a local hour, delivered once through the temp
 * outbox when the streak is at risk, then disabled from the emailed link.
 */
const prisma = new PrismaClient();
const outboxDir = path.join(os.tmpdir(), "narm-e2e-outbox");
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const EMAIL = `e2e-reminder-${suffix}@narm.test`;
const PASSWORD = "narm-dev-1405";
const NAME = "نگار یادآور";
const CRON_SECRET = "e2e-reminder-secret";

type OutboxEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
  createdAt: string;
};

async function outboxMessages(to: string): Promise<OutboxEmail[]> {
  let files: string[] = [];
  try {
    files = (await readdir(outboxDir)).filter((file) => file.endsWith(".json"));
  } catch {
    return [];
  }
  const messages: OutboxEmail[] = [];
  for (const file of files) {
    try {
      const parsed = JSON.parse(
        await readFile(path.join(outboxDir, file), "utf8"),
      ) as OutboxEmail;
      if (parsed.to === to) messages.push(parsed);
    } catch {
      // Ignore transient files while the server is still writing.
    }
  }
  return messages.sort((left, right) =>
    left.createdAt.localeCompare(right.createdAt),
  );
}

async function waitForReminder(to: string): Promise<OutboxEmail> {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const messages = await outboxMessages(to);
    if (messages.length > 0) return messages[0]!;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`No reminder email was found for ${to}.`);
}

async function runScheduler(page: Page) {
  const response = await page.request.post("/api/reminders/run", {
    headers: { Authorization: `Bearer ${CRON_SECRET}` },
  });
  expect(response.ok()).toBe(true);
  return (await response.json()) as {
    ok: boolean;
    due: number;
    sent: number;
    failed: number;
  };
}

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("ایمیل", { exact: true }).fill(EMAIL);
  await page.getByLabel("رمز عبور", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page).toHaveURL(/\/courses/);
}

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  const now = new Date();
  const yesterday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1),
  );
  await prisma.user.create({
    data: {
      email: EMAIL,
      name: NAME,
      passwordHash: await bcrypt.hash(PASSWORD, 10),
      timeZone: "UTC",
      currentStreak: 5,
      lastActiveDay: yesterday,
    },
  });
});

test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: EMAIL } });
  const files = await readdir(outboxDir)
    .then((names) => names.filter((name) => name.endsWith(".json")))
    .catch(() => [] as string[]);
  for (const file of files) {
    try {
      const parsed = JSON.parse(
        await readFile(path.join(outboxDir, file), "utf8"),
      ) as OutboxEmail;
      if (parsed.to === EMAIL) {
        await rm(path.join(outboxDir, file), { force: true });
      }
    } catch {
      // Ignore files removed by another cleanup.
    }
  }
  await prisma.$disconnect();
});

test.describe("study reminder emails", () => {
  test("stay silent until opt-in, arrive once at the chosen hour, and unsubscribe by link", async ({
    page,
  }) => {
    await signIn(page);

    // No opt-in yet: a scheduler pass must not email this learner.
    const before = await runScheduler(page);
    expect(before.failed).toBe(0);
    expect(await outboxMessages(EMAIL)).toHaveLength(0);

    await page.goto("/settings");
    const hour = new Date().getUTCHours();
    const quietStart = (hour + 2) % 24;
    const quietEnd = (hour + 3) % 24;

    await page.locator("#quietHoursStart").selectOption(String(quietStart));
    await page.locator("#quietHoursEnd").selectOption(String(quietEnd));
    await page.getByRole("checkbox", { name: /یادآور ایمیلی استریک/ }).check();
    await page.locator("#studyReminderHour").selectOption(String(hour));
    await page.getByRole("button", { name: "ذخیرهٔ تنظیمات" }).click();
    await expect(page).toHaveURL(/\/settings\?saved=1/);
    await expect(page.getByRole("status")).toContainText("تنظیمات ذخیره شد");

    const saved = await prisma.userSetting.findUniqueOrThrow({
      where: { userId: (await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } })).id },
      select: {
        studyReminderEnabled: true,
        studyReminderHour: true,
        reminderUnsubscribeToken: true,
      },
    });
    expect(saved.studyReminderEnabled).toBe(true);
    expect(saved.studyReminderHour).toBe(hour);
    expect(saved.reminderUnsubscribeToken).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const first = await runScheduler(page);
    expect(first.failed).toBe(0);
    expect(first.sent).toBeGreaterThanOrEqual(1);

    const message = await waitForReminder(EMAIL);
    expect(message.subject).toBe("استریکت در خطره | نارم");
    expect(message.text).toContain("استریک ۵ روزه‌ات");
    expect(message.html).toContain('dir="rtl"');
    const match = message.text.match(
      /(https?:\/\/[^\s]*\/reminders\/unsubscribe\?token=[A-Za-z0-9_-]{43})/,
    );
    expect(match?.[1]).toBeTruthy();

    // A second pass on the same local day sends no duplicate.
    await runScheduler(page);
    expect(await outboxMessages(EMAIL)).toHaveLength(1);

    // The emailed link opens a confirmation page and disables reminders.
    const unsubscribeUrl = new URL(match![1]!);
    await page.goto(`${unsubscribeUrl.pathname}${unsubscribeUrl.search}`);
    await expect(
      page.getByRole("heading", { name: "یادآور مطالعه خاموش شود؟" }),
    ).toBeVisible();
    await page.getByTestId("confirm-unsubscribe-reminder").click();
    await expect(
      page.getByRole("heading", { name: "یادآور مطالعه خاموش شد" }),
    ).toBeVisible();

    const disabled = await prisma.userSetting.findUniqueOrThrow({
      where: { userId: (await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } })).id },
      select: {
        studyReminderEnabled: true,
        reminderUnsubscribeToken: true,
      },
    });
    expect(disabled).toEqual({
      studyReminderEnabled: false,
      reminderUnsubscribeToken: null,
    });

    // Reusing the same link shows the invalid state.
    await page.goto(`${unsubscribeUrl.pathname}${unsubscribeUrl.search}`);
    await expect(
      page.getByRole("heading", { name: "این لینک معتبر نیست" }),
    ).toBeVisible();

    // The settings checkbox reflects the opt-out after a reload.
    await page.goto("/settings");
    await expect(
      page.getByRole("checkbox", { name: /یادآور ایمیلی استریک/ }),
    ).not.toBeChecked();
  });
});
