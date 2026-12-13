import { expect, test, type Request } from "@playwright/test";

/**
 * S3-B: the daily quest loop.
 *
 * A fresh learner gets exactly three quests for the local day, reopening the
 * dashboard never plans a second set, finishing a lesson completes the
 * "finish a lesson" quest with a visible payout, and replaying the very same
 * attempt request must not pay that quest a second time.
 */
test.describe("daily quests", () => {
  test("three quests are planned once and a completion is paid once", async ({
    page,
  }) => {
    const email = `e2e-quest-${Date.now()}@narm.test`;

    await page.goto("/register");
    await page.getByLabel("نام نمایشی").fill("کاربر کوئست");
    await page.getByLabel("ایمیل", { exact: true }).fill(email);
    await page.getByLabel("رمز عبور", { exact: true }).fill("playwright-1405");
    await page.getByLabel("تکرار رمز عبور", { exact: true }).fill("playwright-1405");
    await page.getByRole("button", { name: "ساخت حساب" }).click();
    await expect(page).toHaveURL(/\/courses/);

    // 1. First dashboard load plans today's three quests, all pending.
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { name: "کوئست‌های امروز" })).toBeVisible();

    const focus = page.getByTestId("quest-focus");
    const practice = page.getByTestId("quest-practice");
    const variety = page.getByTestId("quest-variety");

    await expect(focus).toHaveAttribute("data-status", "pending");
    await expect(practice).toHaveAttribute("data-status", "pending");
    await expect(variety).toHaveAttribute("data-status", "pending");
    await expect(focus).toContainText("50 XP");
    await expect(practice).toContainText("30 XP");
    await expect(variety).toContainText("20 XP");

    const focusTitle = (await focus.locator("p").first().textContent()) ?? "";
    expect(focusTitle.length).toBeGreaterThan(0);

    // 2. Reopening the day returns the same set instead of a second copy.
    await page.reload();
    await expect(page.getByTestId("quest-focus")).toHaveCount(1);
    await expect(page.getByTestId("quest-practice")).toHaveCount(1);
    await expect(page.getByTestId("quest-variety")).toHaveCount(1);
    await expect(focus.locator("p").first()).toHaveText(focusTitle);

    // 3. Finish a lesson. Capture the attempt request so it can be replayed.
    await page.goto("/courses");
    await page.getByRole("link", { name: /مبانی طراحی سیستم/ }).click();
    await expect(page.getByRole("heading", { name: "مبانی طراحی سیستم" })).toBeVisible();
    await page.getByRole("link", { name: /مقیاس‌پذیری/ }).first().click();
    await expect(
      page.getByRole("heading", { name: "مقیاس‌پذیری (Scalability)" }),
    ).toBeVisible();

    const captured = { url: "", body: "" };
    page.on("request", (request: Request) => {
      if (request.method() === "POST" && request.url().includes("/attempt")) {
        captured.url = request.url();
        captured.body = request.postData() ?? "";
      }
    });

    const questionBlocks = page.locator("fieldset");
    const questionCount = await questionBlocks.count();
    expect(questionCount).toBeGreaterThan(0);
    for (let index = 0; index < questionCount; index += 1) {
      await questionBlocks.nth(index).locator('input[type="radio"]').first().check();
    }
    await page.getByRole("button", { name: "ارسال پاسخ‌ها" }).click();

    await expect(page.getByText(/نمرهٔ تو:/)).toBeVisible();
    const resultText = (await page.getByText(/نمرهٔ تو:/).textContent()) ?? "";
    const scoreMatch = resultText.match(/(\d+)\s*از\s*(\d+)/);
    expect(scoreMatch).not.toBeNull();
    const score = Number(scoreMatch![1]);
    const maxScore = Number(scoreMatch![2]);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(maxScore);

    // Finishing the quiz completes the "finish a lesson" quest and shows it.
    await expect(page.getByTestId("quest-done-practice")).toContainText("+30 XP");
    // Every quest this attempt moved is reported in the same result card:
    // finished ones as celebrations, the rest with their live counter.
    await expect(page.getByTestId(/quest-(done|progress)-/)).toHaveCount(3);

    // 4. The dashboard reflects the attempt: one quest done, the counting
    //    quests moved by exactly the number of correct answers.
    await page.goto("/dashboard");
    await expect(practice).toHaveAttribute("data-status", "completed");
    await expect(practice).toContainText("+30 XP");

    await expect(focus).toContainText(`${Math.min(score, 5)} از 5`);
    await expect(focus).toHaveAttribute(
      "data-status",
      score >= 5 ? "completed" : "pending",
    );
    await expect(variety).toContainText(`${Math.min(score, 3)} از 3`);
    await expect(variety).toHaveAttribute(
      "data-status",
      score >= 3 ? "completed" : "pending",
    );

    // The persisted total after this attempt (the lesson page header still
    // showed the pre-attempt value, so it is read here instead).
    const headerXpText =
      (await page
        .getByTestId("header-xp")
        .getByText(/^\d+ XP$/)
        .first()
        .textContent()) ?? "";
    expect(headerXpText).toMatch(/^\d+ XP$/);
    const headerXp = Number(headerXpText.replace(/\D/g, ""));

    // 5. Replaying the identical attempt is a duplicate: no second payout,
    //    no quest completions, no XP.
    expect(captured.url).toContain("/attempt");
    const replay = await page.request.fetch(captured.url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      data: captured.body,
    });
    expect(replay.ok()).toBe(true);

    const replayBody = (await replay.json()) as {
      duplicate: boolean;
      quests: { code: string; paidXp: number }[];
      xp: { total: number };
    };
    expect(replayBody.duplicate).toBe(true);
    expect(replayBody.quests).toEqual([]);
    expect(replayBody.xp.total).toBe(headerXp);

    await page.reload();
    await expect(
      page.getByTestId("header-xp").getByText(`${headerXp} XP`, { exact: true }),
    ).toBeVisible();
    await expect(practice).toHaveAttribute("data-status", "completed");
    await expect(practice).toContainText("+30 XP");
  });
});
