import { describe, expect, it } from "vitest";
import {
  buildConceptNext,
  conceptMisconception,
  conceptTakeaway,
} from "./concept-feedback";

describe("conceptTakeaway", () => {
  it("prefers the seeded takeaway", () => {
    expect(
      conceptTakeaway({
        takeaway: "کش باید تازه نگه داشته شود.",
        explanation: "توضیح دیگر.",
      }),
    ).toBe("کش باید تازه نگه داشته شود.");
  });

  it("falls back to the first sentence of the existing explanation", () => {
    expect(
      conceptTakeaway({
        explanation: "کش نسخهٔ قدیمی را نگه می‌دارد. پس باید منقضی شود.",
      }),
    ).toBe("کش نسخهٔ قدیمی را نگه می‌دارد.");
  });

  it("falls back to the existing correct answer when no explanation exists", () => {
    const text = conceptTakeaway({ correctText: "گزینهٔ درست" });
    expect(text).toContain("گزینهٔ درست");
  });

  it("returns neutral generic copy with no fabricated subject claim", () => {
    const text = conceptTakeaway({});
    expect(text).toBe(
      "همین مفهوم را با یک مثال تازه دوباره بررسی کن تا شرط‌های اصلی‌اش روشن بماند.",
    );
  });

  it("treats blank seeded values as absent", () => {
    expect(
      conceptTakeaway({ takeaway: "  ", explanation: "توضیح واقعی." }),
    ).toBe("توضیح واقعی.");
  });
});

describe("conceptMisconception", () => {
  it("prefers the seeded misconception", () => {
    expect(
      conceptMisconception({
        misconception: "اشتباه رایج ثبت‌شده",
        correctText: "درست",
      }),
    ).toBe("اشتباه رایج ثبت‌شده");
  });

  it("falls back to neutral copy containing the existing correct answer", () => {
    const text = conceptMisconception({
      correctText: "گزینهٔ درست",
      explanation: "توضیح",
    });
    expect(text).toContain("گزینهٔ درست");
    expect(text).not.toContain("توضیح");
  });

  it("falls back to neutral copy without inventing a misconception", () => {
    const text = conceptMisconception({});
    expect(text).toContain("اشتباه رایج ثبت نشده");
  });
});

describe("buildConceptNext", () => {
  it("asks the learner to transfer a flawless result and hides any case link", () => {
    const next = buildConceptNext({
      correct: 4,
      total: 4,
      firstWrongQuestionId: "q1",
    });
    expect(next.title).toBe("الان می‌توانی…");
    expect(next.firstWrongQuestionId).toBeNull();
    expect(next.body).toContain("سناریوی تازه");
  });

  it("points at the first wrong question when there are mistakes", () => {
    const next = buildConceptNext({
      correct: 2,
      total: 4,
      firstWrongQuestionId: "q-wrong",
    });
    expect(next.firstWrongQuestionId).toBe("q-wrong");
    expect(next.body).toContain("۲");
    expect(next.body).toContain("۲");
  });

  it("has a neutral empty state when nothing was answered", () => {
    const next = buildConceptNext({ correct: 0, total: 0 });
    expect(next.firstWrongQuestionId).toBeNull();
    expect(next.body).toContain("هنوز پاسخی");
  });

  it("never returns a wrong-question link when correct equals total", () => {
    expect(
      buildConceptNext({
        correct: 3,
        total: 3,
        firstWrongQuestionId: "ignored",
      }).firstWrongQuestionId,
    ).toBeNull();
  });
});
