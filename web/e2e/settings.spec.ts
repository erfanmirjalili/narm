import "dotenv/config";
import bcrypt from "bcryptjs";
import { expect, test, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * S4-C through the real UI: a learner edits their profile and preferences, the
 * header picks the new name/avatar up immediately, values survive a reload, and
 * invalid input is rejected by the server action rather than persisted.
 */
const prisma = new PrismaClient();
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const email = `e2e-settings-${suffix}@narm.test`;
const password = "narm-dev-1405";
const displayName = "نگار تنظیمات";

let userId = "";

async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill(password);
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page).toHaveURL(/\/courses/);
}

test.beforeAll(async () => {
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { email, name: "E2E Settings", passwordHash },
    select: { id: true },
  });
  userId = user.id;
});

test.afterAll(async () => {
  if (userId) {
    await prisma.user.deleteMany({ where: { id: userId } });
  }
  await prisma.$disconnect();
});

test("saves profile, avatar, timezone and pet preferences", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings");

  await expect(page.getByRole("heading", { name: "تنظیمات", exact: true })).toBeVisible();
  const nameInput = page.locator("#name");
  await expect(nameInput).toHaveValue("E2E Settings");
  await expect(page.locator("#timeZone")).toHaveValue("Asia/Tehran");

  await nameInput.fill(displayName);
  await page.locator('label:has(input[name="avatar"][value="girl"])').click();
  await page.locator("#timeZone").selectOption("America/Los_Angeles");
  await page.getByRole("checkbox", { name: /صدای پت/ }).uncheck();
  await page.getByRole("checkbox", { name: /بی‌صدا کردن پت/ }).check();
  await page.locator("#quietHoursStart").selectOption("21");
  await page.locator("#quietHoursEnd").selectOption("7");

  await page.getByRole("button", { name: "ذخیرهٔ تنظیمات" }).click();
  await expect(page).toHaveURL(/\/settings\?saved=1/);
  await expect(page.getByRole("status")).toContainText("تنظیمات ذخیره شد");

  const accountButton = page.getByRole("button", { name: "منوی حساب کاربری" });
  await expect(accountButton).toContainText(displayName);
  await expect(accountButton.locator('svg[data-avatar="girl"]')).toBeVisible();
  // The sidebar is navigation-only; the header owns the single profile avatar.
  await expect(
    page.getByTestId("app-sidebar").locator("svg[data-avatar]"),
  ).toHaveCount(0);

  await page.reload();
  await expect(page.locator("#name")).toHaveValue(displayName);
  await expect(page.locator("#timeZone")).toHaveValue("America/Los_Angeles");
  await expect(page.getByRole("radio", { name: /دختر/ })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: /صدای پت/ })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: /بی‌صدا کردن پت/ })).toBeChecked();
  await expect(page.locator("#quietHoursStart")).toHaveValue("21");
  await expect(page.locator("#quietHoursEnd")).toHaveValue("7");

  const [user, settings] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { name: true, avatar: true, timeZone: true },
    }),
    prisma.userSetting.findUniqueOrThrow({ where: { userId } }),
  ]);
  expect(user).toEqual({
    name: displayName,
    avatar: "girl",
    timeZone: "America/Los_Angeles",
  });
  expect(settings).toMatchObject({
    soundEnabled: false,
    petMuted: true,
    quietHoursStart: 21,
    quietHoursEnd: 7,
  });
});

test("rejects a too-short name on the server without saving", async ({ page }) => {
  await signIn(page);

  const before = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { name: true, timeZone: true },
  });

  await page.goto("/settings");

  const nameInput = page.locator("#name");
  // Bypass the browser's native minlength so the server-side Zod rule runs.
  await nameInput.evaluate((element) => element.removeAttribute("minlength"));
  await nameInput.fill("x");
  await page.getByRole("button", { name: "ذخیرهٔ تنظیمات" }).click();

  await expect(page).toHaveURL(/\/settings\?error=/);
  await expect(
    page.getByRole("alert").filter({ hasText: "نام باید حداقل ۲ حرف باشد" }),
  ).toBeVisible();

  const after = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { name: true, timeZone: true },
  });
  expect(after).toEqual(before);
});

test("changes the password after verifying the current one", async ({ page }) => {
  await signIn(page);
  await page.goto("/settings");

  const current = page.locator("#currentPassword");
  const next = page.locator("#newPassword");
  const confirm = page.locator("#confirmPassword");
  const submit = page.getByRole("button", { name: "تغییر رمز عبور" });

  await current.fill("wrong-password-1405");
  await next.fill("new-password-1405");
  await confirm.fill("new-password-1405");
  await submit.click();

  await expect(page).toHaveURL(/\/settings\?passwordError=/);
  await expect(
    page.getByRole("alert").filter({ hasText: "رمز فعلی درست نیست." }),
  ).toBeVisible();

  await current.fill(password);
  await next.fill("new-password-1405");
  await confirm.fill("new-password-1405");
  await submit.click();

  await expect(page).toHaveURL(/\/settings\?passwordChanged=1/);
  await expect(
    page.getByRole("status").filter({ hasText: "رمز عبور با موفقیت تغییر کرد." }),
  ).toBeVisible();

  const updated = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { passwordHash: true },
  });
  expect(updated.passwordHash).toBeTruthy();
  expect(updated.passwordHash).not.toBe("");
  expect(await bcrypt.compare("new-password-1405", updated.passwordHash!)).toBe(true);
  expect(await bcrypt.compare(password, updated.passwordHash!)).toBe(false);
});
