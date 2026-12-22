import { describe, expect, it } from "vitest";
import { buildWeeklyRecapText } from "./weekly-recap";

describe("buildWeeklyRecapText", () => {
  it("summarises the week with Persian digits", () => {
    const text = buildWeeklyRecapText({
      name: "سارا",
      activeDays: 4,
      answers: 32,
      lessons: 3,
      accuracy: 75,
      xpEarned: 180,
      streak: 6,
      focusLesson: "کش",
    });
    expect(text).toContain("سارا · هفتهٔ من در نارم");
    expect(text).toContain("۴ روز فعال از ۷ روز");
    expect(text).toContain("۳۲ پاسخ");
    expect(text).toContain("۱۸۰ XP");
    expect(text).toContain("تمرکز بعدی: کش");
  });

  it("works anonymously and without a focus lesson", () => {
    const text = buildWeeklyRecapText({
      name: null,
      activeDays: 0,
      answers: 0,
      lessons: 0,
      accuracy: 0,
      xpEarned: 0,
      streak: 0,
      focusLesson: null,
    });
    expect(text.startsWith("هفتهٔ من در نارم")).toBe(true);
    expect(text).not.toContain("تمرکز بعدی");
  });
});
