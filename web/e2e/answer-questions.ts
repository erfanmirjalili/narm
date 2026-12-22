import { expect, type Locator, type Page } from "@playwright/test";

export type QuizQuestionContext = {
  /** Zero-based index of the original question (stable across retries). */
  index: number;
  /** True during the practice round for a previously wrong answer. */
  retry: boolean;
  block: Locator;
  /** Fills the current question with the default answer. */
  fill: () => Promise<void>;
};

async function defaultFill(block: Locator, text: string): Promise<void> {
  const radio = block
    .locator('input[type="radio"]:not([name^="confidence-"])')
    .first();
  if ((await radio.count()) > 0) {
    await radio.check();
  } else if ((await block.locator("textarea").count()) > 0) {
    await block.locator("textarea").first().fill(text);
  } else {
    await block.locator('input[type="text"]').first().fill(text);
  }
}

/**
 * Drive the one-question-at-a-time quiz to its final submit screen.
 *
 * For each visible question it fills an answer, clicks "بررسی پاسخ", waits
 * for the immediate feedback and advances. Wrong answers are requeued by the
 * UI, so the loop keeps going through the practice round until the final
 * "ارسال پاسخ‌ها" button appears. Callers that need exact answers pass an
 * `onQuestion` callback; otherwise the first option / sample text is used.
 */
export async function answerAllQuestions(
  page: Page,
  text = "پاسخ آزمایشی",
  onQuestion?: (context: QuizQuestionContext) => Promise<void> | void,
): Promise<void> {
  for (let guard = 0; guard < 60; guard += 1) {
    const submit = page.getByRole("button", { name: "ارسال پاسخ‌ها" });
    if ((await submit.count()) > 0 && (await submit.first().isVisible())) {
      return;
    }

    const current = page.getByTestId("quiz-question");
    await expect(current).toBeVisible();
    const block = current.locator("fieldset");
    const index = Number((await current.getAttribute("data-question-index")) ?? "0");
    const retry = (await current.getAttribute("data-retry")) === "true";
    const fill = () => defaultFill(block, text);

    if (onQuestion) {
      await onQuestion({ index, retry, block, fill });
    } else {
      await fill();
    }

    await page.getByTestId("quiz-check").click();
    await expect(page.getByTestId("question-feedback")).toBeVisible();
    await page.getByTestId("quiz-next").click();
    await expect(page.getByTestId("quiz-next")).toHaveCount(0);
  }

  throw new Error("Quiz did not reach the final submit button.");
}

/** Opens the optional confidence disclosure and picks the highest rating. */
export async function rateConfidence(block: Locator): Promise<void> {
  await block.locator('[data-testid^="confidence-toggle-"]').click();
  await block
    .locator('[data-testid^="confidence-"] input[type="radio"]')
    .last()
    .check();
}
