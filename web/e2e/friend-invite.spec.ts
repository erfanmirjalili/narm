import { expect, test, type Page } from "@playwright/test";

/**
 * Friend invite links: a signed-in learner creates a link, a guest opens it,
 * registers through the invite CTA, accepts, and both sides see the new
 * friendship. Revoking the link makes the old URL invalid.
 */
const PASSWORD = "playwright-1405";

async function register(page: Page, name: string, email: string) {
  await page.goto("/register");
  await page.getByLabel("نام نمایشی").fill(name);
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "ساخت حساب" }).click();
  await expect(page).toHaveURL(/\/courses/);
}

async function signIn(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "ورود", exact: true }).click();
  await expect(page).toHaveURL(/\/courses/);
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "منوی حساب کاربری" }).click();
  await page.getByRole("button", { name: "خروج از حساب" }).click();
  await page.waitForURL((url) => url.pathname === "/");
}

test.describe("friend invite links", () => {
  test("create, share, accept as a new learner, and revoke", async ({ page }) => {
    const suffix = Date.now();
    const emailA = `e2e-invite-a-${suffix}@narm.test`;
    const emailB = `e2e-invite-b-${suffix}@narm.test`;
    const nameA = `دعوت‌کننده ${suffix}`;
    const nameB = `مهمان ${suffix}`;

    // 1. A creates the invite link from /friends.
    await register(page, nameA, emailA);
    await page.goto("/friends");
    const inviteSection = page.getByTestId("friend-invite-section");
    await expect(inviteSection).toBeVisible();
    await page.getByTestId("create-invite-link").click();
    await expect(page.getByRole("status")).toContainText("لینک دعوت ساخته شد");

    const inviteLink = page.getByTestId("invite-link");
    await expect(inviteLink).toBeVisible();
    const inviteUrl = await inviteLink.inputValue();
    const invitePath = new URL(inviteUrl).pathname;
    expect(invitePath).toMatch(/^\/invite\/[A-Za-z0-9_-]{32}$/);

    // The owner sees a self-invite message instead of an accept button.
    await page.goto(invitePath);
    await expect(
      page.getByRole("heading", { name: new RegExp(nameA) }),
    ).toBeVisible();
    await expect(page.getByText("این لینک دعوت خودت است")).toBeVisible();
    await expect(page.getByTestId("accept-invite-button")).toHaveCount(0);

    // 2. A guest sees the inviter and both auth choices, then registers.
    await page.goto("/friends");
    await signOut(page);
    await page.goto(invitePath);
    await expect(
      page.getByRole("heading", { name: new RegExp(nameA) }),
    ).toBeVisible();
    await page.getByRole("link", { name: "ساخت حساب جدید" }).click();
    await expect(page).toHaveURL(/\/register\?next=/);
    await page.getByLabel("نام نمایشی").fill(nameB);
    await page.getByLabel("ایمیل", { exact: true }).fill(emailB);
    await page.getByLabel("رمز عبور", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "ساخت حساب" }).click();

    // Registration returns to the invite page, where B accepts.
    await expect(page).toHaveURL(new RegExp(`${invitePath}$`));
    await page.getByTestId("accept-invite-button").click();
    await expect(page).toHaveURL(/\/friends\?ok=invite-accepted/);
    await expect(page.getByRole("status")).toContainText(
      "دعوت دوستی پذیرفته شد",
    );
    await expect(page.getByText(nameA).first()).toBeVisible();

    // 3. A sees B as a friend, then revokes the old link.
    await signOut(page);
    await signIn(page, emailA);
    await page.goto("/friends");
    await expect(page.getByText(nameB).first()).toBeVisible();
    await page.getByTestId("revoke-invite-link").click();
    await expect(page.getByRole("status")).toContainText("لینک دعوت لغو شد");

    await page.goto(invitePath);
    await expect(
      page.getByRole("heading", { name: "این لینک دعوت معتبر نیست" }),
    ).toBeVisible();
  });
});
