import { expect, type Page } from "@playwright/test";

/**
 * Fill every question block in a lesson or placement quiz: pick the first
 * option for choice questions and type a sample answer for text questions.
 * Callers that care about exact answers should drive the blocks themselves.
 */
export async function answerAllQuestions(
  page: Page,
  text = "پاسخ آزمایشی",
): Promise<void> {
  const blocks = page.locator("fieldset");
  const count = await blocks.count();
  expect(count).toBeGreaterThan(0);

  for (let index = 0; index < count; index += 1) {
    const block = blocks.nth(index);
    const radio = block.locator('input[type="radio"]').first();
    if ((await radio.count()) > 0) {
      await radio.check();
    } else if ((await block.locator("textarea").count()) > 0) {
      await block.locator("textarea").first().fill(text);
    } else {
      await block.locator('input[type="text"]').first().fill(text);
    }
  }
}
