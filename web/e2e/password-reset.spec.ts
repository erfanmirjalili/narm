import "dotenv/config";
import {
  expect,
  test,
  type Page,
} from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

/**
 * Password recovery via emailed link. The server writes reset emails to the
 * temp JSON outbox configured in playwright.config.ts, so the test can follow
 * the real link without touching a real inbox. Accounts are isolated and
 * removed afterwards; seeded demo accounts are never modified.
 */
const prisma = new PrismaClient();
const outboxDir = path.join(os.tmpdir(), "narm-e2e-outbox");
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const EMAIL = `e2e-reset-${suffix}@narm.test`;
const UNKNOWN_EMAIL = `e2e-reset-unknown-${suffix}@narm.test`;
const FIRST_PASSWORD = "first-pass-1405";
const NEW_PASSWORD = "second-pass-1405";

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

async function waitForResetToken(to: string): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const messages = await outboxMessages(to);
    const latest = messages.at(-1);
    const match = latest?.text.match(
      /reset-password\?token=([A-Za-z0-9_-]{43})/,
    );
    if (match?.[1]) return match[1];
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`No reset email was found for ${to}.`);
}

async function registerLearner(page: Page) {
  await page.goto("/register");
  await page.getByLabel("نام نمایشی").fill("کاربر بازیابی");
  await page.getByLabel("ایمیل", { exact: true }).fill(EMAIL);
  await page.getByLabel("رمز عبور", { exact: true }).fill(FIRST_PASSWORD);
  await page.getByRole("button", { name: "ساخت حساب" }).click();
  await expect(page).toHaveURL(/\/courses/);
}

async function signOut(page: Page) {
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "منوی حساب کاربری" }).click();
  await page.getByRole("button", { name: "خروج از حساب" }).click();
  await expect(page).toHaveURL("/");
}

async function signIn(page: Page, password: string) {
  await page.goto("/login");
  await page.getByLabel("ایمیل", { exact: true }).fill(EMAIL);
  await page.getByLabel("رمز عبور", { exact: true }).fill(password);
  await page.getByRole("button", { name: "ورود", exact: true }).click();
}

test.describe.configure({ timeout: 120_000 });

test.afterAll(async () => {
  await prisma.user.deleteMany({
    where: { email: { in: [EMAIL, UNKNOWN_EMAIL] } },
  });
  for (const to of [EMAIL, UNKNOWN_EMAIL]) {
    for (const file of await readdir(outboxDir)
      .then((names) => names.filter((name) => name.endsWith(".json")))
      .catch(() => [] as string[])) {
      try {
        const parsed = JSON.parse(
          await readFile(path.join(outboxDir, file), "utf8"),
        ) as OutboxEmail;
        if (parsed.to === to) {
          await rm(path.join(outboxDir, file), { force: true });
        }
      } catch {
        // Ignore files removed by another cleanup.
      }
    }
  }
  await prisma.$disconnect();
});

test.describe("password reset via email", () => {
  test("a learner requests a link, resets the password and signs in with it", async ({
    page,
  }) => {
    await registerLearner(page);
    await signOut(page);

    await page.goto("/login");
    await page
      .getByRole("link", { name: "رمز عبور را فراموش کردی؟" })
      .click();
    await expect(page).toHaveURL(/\/forgot-password$/);
    await expect(
      page.getByRole("heading", { name: "فراموشی رمز عبور" }),
    ).toBeVisible();

    await page.getByLabel("ایمیل", { exact: true }).fill(EMAIL);
    await page.getByRole("button", { name: "ارسال لینک بازیابی" }).click();
    const success = page.getByTestId("forgot-password-success");
    await expect(success).toBeVisible();
    await expect(success).toContainText(
      "اگر این ایمیل در نارم ثبت شده باشد، لینک بازیابی رمز برایت ارسال می‌شود.",
    );

    const rawToken = await waitForResetToken(EMAIL);
    const user = await prisma.user.findUniqueOrThrow({
      where: { email: EMAIL },
      select: { id: true },
    });
    const tokens = await prisma.passwordResetToken.findMany({
      where: { userId: user.id },
      select: { tokenHash: true, usedAt: true },
    });
    expect(tokens).toHaveLength(1);
    expect(tokens[0]!.usedAt).toBeNull();
    expect(tokens[0]!.tokenHash).not.toBe(rawToken);
    expect(tokens[0]!.tokenHash).toMatch(/^[a-f0-9]{64}$/);

    // The emailed link opens the set-password form without consuming it.
    await page.goto(`/reset-password?token=${rawToken}`);
    await expect(
      page.getByRole("heading", { name: "تعیین رمز جدید" }),
    ).toBeVisible();
    const stillUnused = await prisma.passwordResetToken.findUniqueOrThrow({
      where: { tokenHash: tokens[0]!.tokenHash },
      select: { usedAt: true },
    });
    expect(stillUnused.usedAt).toBeNull();

    await page.getByLabel("رمز عبور جدید").fill(NEW_PASSWORD);
    await page.getByLabel("تکرار رمز جدید").fill(NEW_PASSWORD);
    await page.getByRole("button", { name: "ذخیرهٔ رمز جدید" }).click();

    await expect(page).toHaveURL(/\/login\?reset=1$/);
    await expect(page.getByTestId("login-reset-success")).toContainText(
      "رمز عبور تغییر کرد. حالا با رمز جدید وارد شو.",
    );

    // Reusing the consumed link shows the already-used state.
    await page.goto(`/reset-password?token=${rawToken}`);
    const invalid = page.getByTestId("reset-password-invalid");
    await expect(invalid).toBeVisible();
    await expect(invalid).toHaveAttribute("data-state", "used");
    await expect(invalid).toContainText("قبلاً استفاده شده است");

    // The old password stops working; the new one signs in.
    await signIn(page, FIRST_PASSWORD);
    await expect(
      page.getByRole("alert").filter({
        hasText: "ایمیل یا رمز عبور اشتباه است.",
      }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/login/);

    await page.getByLabel("ایمیل", { exact: true }).fill(EMAIL);
    await page.getByLabel("رمز عبور", { exact: true }).fill(NEW_PASSWORD);
    await page.getByRole("button", { name: "ورود", exact: true }).click();
    await expect(page).toHaveURL(/\/courses/);
    await expect(page.getByRole("heading", { name: /سلام کاربر بازیابی/ })).toBeVisible();
  });

  test("an unknown email gets the same generic response and no email", async ({
    page,
  }) => {
    await page.goto("/forgot-password");
    await page.getByLabel("ایمیل", { exact: true }).fill("not-an-email");
    await page.getByRole("button", { name: "ارسال لینک بازیابی" }).click();
    await expect(
      page.getByTestId("forgot-password-form").getByRole("alert"),
    ).toContainText("ایمیل معتبر نیست.");

    await page.getByLabel("ایمیل", { exact: true }).fill(UNKNOWN_EMAIL);
    await page.getByRole("button", { name: "ارسال لینک بازیابی" }).click();
    const success = page.getByTestId("forgot-password-success");
    await expect(success).toBeVisible();
    await expect(success).toContainText(
      "اگر این ایمیل در نارم ثبت شده باشد، لینک بازیابی رمز برایت ارسال می‌شود.",
    );
    expect(await outboxMessages(UNKNOWN_EMAIL)).toHaveLength(0);
    expect(
      await prisma.user.count({ where: { email: UNKNOWN_EMAIL } }),
    ).toBe(0);
  });

  test("a missing or malformed reset token is rejected safely", async ({
    page,
  }) => {
    await page.goto("/reset-password?token=malformed");
    const invalid = page.getByTestId("reset-password-invalid");
    await expect(invalid).toBeVisible();
    await expect(invalid).toHaveAttribute("data-state", "invalid");
    await expect(
      page.getByRole("link", { name: "درخواست لینک جدید" }),
    ).toBeVisible();
  });
});
