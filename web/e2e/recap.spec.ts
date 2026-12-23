import "dotenv/config";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

/**
 * Weekly recap end to end: an authenticated learner opens the dashboard entry,
 * sees only their own private recap, and the card image renders on demand.
 * Nothing is public and there is no share URL created by visiting the page.
 */
const prisma = new PrismaClient();
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const email = `e2e-recap-${suffix}@narm.test`;

test.afterAll(async () => {
  await prisma.user.deleteMany({ where: { email } });
  await prisma.$disconnect();
});

test("a learner opens the private weekly recap and downloads its card image", async ({
  page,
}) => {
  await page.goto("/register");
  await page.getByLabel("نام نمایشی").fill("کاربر هفته");
  await page.getByLabel("ایمیل", { exact: true }).fill(email);
  await page.getByLabel("رمز عبور", { exact: true }).fill("playwright-1405");
  await page.getByRole("button", { name: "ساخت حساب" }).click();
  await expect(page).toHaveURL(/\/courses/);

  // Give the learner an adopted companion so the recap card must rasterize it.
  const user = await prisma.user.findUniqueOrThrow({
    where: { email },
    select: { id: true },
  });
  await prisma.pet.create({
    data: { userId: user.id, name: "مهر", species: "DOG" },
  });

  await page.goto("/dashboard");
  await page.getByTestId("dashboard-recap-link").click();
  await expect(page).toHaveURL(/\/recap$/);
  await expect(page.getByTestId("weekly-recap")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "کارت هفتهٔ تو" }),
  ).toBeVisible();
  await expect(page.getByTestId("recap-download-square")).toHaveAttribute(
    "href",
    "/recap/card?format=square&download=1",
  );
  await expect(page.getByTestId("recap-download-story")).toHaveAttribute(
    "href",
    "/recap/card?format=story&download=1",
  );

  for (const [format, width, height] of [
    ["square", 1080, 1080],
    ["story", 1080, 1920],
    ["og", 1200, 630],
  ] as const) {
    const response = await page.request.get(
      new URL(`/recap/card?format=${format}&download=1`, page.url()).toString(),
    );
    expect(response.status(), `recap card ${format}`).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/png");
    expect(response.headers()["content-disposition"]).toContain("attachment");
    const body = await response.body();
    expect(body.length).toBeGreaterThan(10_000);
    expect(body.readUInt32BE(16)).toBe(width);
    expect(body.readUInt32BE(20)).toBe(height);
  }

  // No public share page or link is created just by generating the card.
  expect(page.url()).not.toContain("/r/");
});
