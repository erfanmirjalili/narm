import { describe, expect, it } from "vitest";
import {
  aiDraftQuestionsSchema,
  courseInputSchema,
  lessonInputSchema,
  normaliseQuestion,
  questionInputSchema,
  reviewNoteSchema,
  slugSchema,
} from "./validation";

describe("authoring slugs", () => {
  it("accepts lower-case hyphenated slugs and rejects unsafe ones", () => {
    expect(slugSchema.safeParse("my-new-course-2").success).toBe(true);
    for (const bad of ["My-Course", "with space", "slash/inside", "-leading", "a"]) {
      expect(slugSchema.safeParse(bad).success, bad).toBe(false);
    }
  });
});

describe("course and lesson input", () => {
  it("trims fields and turns an empty description into null", () => {
    const parsed = courseInputSchema.parse({
      title: "  دورهٔ تازه  ",
      slug: " new-course ",
      description: "   ",
    });

    expect(parsed.title).toBe("دورهٔ تازه");
    expect(parsed.slug).toBe("new-course");
    expect(parsed.description).toBeNull();
  });

  it("coerces the lesson XP and rejects out-of-range values", () => {
    const parsed = lessonInputSchema.parse({
      title: "درس یک",
      slug: "lesson-one",
      content: "محتوای کافی برای درس.",
      xpReward: "12",
    });
    expect(parsed.xpReward).toBe(12);

    expect(
      lessonInputSchema.safeParse({
        title: "درس یک",
        slug: "lesson-one",
        content: "محتوای کافی برای درس.",
        xpReward: "999",
      }).success,
    ).toBe(false);
  });
});

describe("question input", () => {
  const single = {
    type: "SINGLE_CHOICE" as const,
    prompt: "کدام گزینه درست است؟",
    options: [{ text: "الف" }, { text: "ب" }],
    correctIndex: 1,
  };

  it("requires at least two options and an in-range correct answer", () => {
    expect(questionInputSchema.safeParse(single).success).toBe(true);
    expect(
      questionInputSchema.safeParse({ ...single, options: [{ text: "الف" }] }).success,
    ).toBe(false);
    expect(
      questionInputSchema.safeParse({ ...single, correctIndex: 2 }).success,
    ).toBe(false);
  });

  it("forces TRUE_FALSE to exactly two options", () => {
    expect(
      questionInputSchema.safeParse({
        ...single,
        type: "TRUE_FALSE",
      }).success,
    ).toBe(true);
    expect(
      questionInputSchema.safeParse({
        ...single,
        type: "TRUE_FALSE",
        options: [{ text: "الف" }, { text: "ب" }, { text: "ج" }],
      }).success,
    ).toBe(false);
  });

  it("requires accepted answers for short text and ignores options", () => {
    const parsed = questionInputSchema.parse({
      type: "SHORT_TEXT",
      prompt: "مخفف TTL چیست؟",
      acceptedAnswers: ["TTL", "Time To Live"],
      options: [{ text: "ignored" }],
    });

    const normalised = normaliseQuestion(parsed);
    expect(normalised.options).toEqual([]);
    expect(normalised.acceptedAnswers).toEqual(["TTL", "Time To Live"]);

    expect(
      questionInputSchema.safeParse({
        type: "SHORT_TEXT",
        prompt: "مخفف TTL چیست؟",
        acceptedAnswers: [],
      }).success,
    ).toBe(false);
  });

  it("requires a blank marker and accepted answers for fill-in-the-blank", () => {
    const parsed = questionInputSchema.parse({
      type: "FILL_BLANK",
      prompt: "در الگوی ______، نوشتن هم‌زمان در کش و دیتابیس انجام می‌شود.",
      acceptedAnswers: ["Write Through", "نوشتن همزمان"],
      keyConcepts: [],
      options: [{ text: "ignored" }],
    });

    const normalised = normaliseQuestion(parsed);
    expect(normalised.type).toBe("FILL_BLANK");
    expect(normalised.options).toEqual([]);
    expect(normalised.acceptedAnswers).toEqual(["Write Through", "نوشتن همزمان"]);
    expect(normalised.keyConcepts).toEqual([]);

    expect(
      questionInputSchema.safeParse({
        type: "FILL_BLANK",
        prompt: "متن بدون جای خالی",
        acceptedAnswers: ["پاسخ"],
      }).success,
    ).toBe(false);
    expect(
      questionInputSchema.safeParse({
        type: "FILL_BLANK",
        prompt: "جای خالی ______",
        acceptedAnswers: [],
      }).success,
    ).toBe(false);
  });

  it("accepts concept-based key concepts for short text", () => {
    const parsed = questionInputSchema.parse({
      type: "SHORT_TEXT",
      prompt: "چرا Stateless بودن سرورها مهم است؟",
      acceptedAnswers: [],
      keyConcepts: ["Stateless|بدون وضعیت", "نشست|session"],
    });
    const normalised = normaliseQuestion(parsed);
    expect(normalised.keyConcepts).toEqual([
      "Stateless|بدون وضعیت",
      "نشست|session",
    ]);
    expect(normalised.acceptedAnswers).toEqual([]);

    expect(
      questionInputSchema.safeParse({
        type: "SHORT_TEXT",
        prompt: "چرا Stateless بودن سرورها مهم است؟",
        acceptedAnswers: [],
        keyConcepts: ["A|ب"],
      }).success,
    ).toBe(false);
    expect(
      questionInputSchema.safeParse({
        type: "SHORT_TEXT",
        prompt: "چرا Stateless بودن سرورها مهم است؟",
        acceptedAnswers: [],
        keyConcepts: ["|||"],
      }).success,
    ).toBe(false);
  });

  it("marks exactly the chosen option as correct", () => {
    const normalised = normaliseQuestion(questionInputSchema.parse(single));

    expect(normalised.options.map((option) => option.isCorrect)).toEqual([
      false,
      true,
    ]);
    expect(normalised.options.map((option) => option.order)).toEqual([1, 2]);
  });
});

describe("AI draft proposals", () => {
  const proposal = {
    type: "SINGLE_CHOICE" as const,
    prompt: "پیشنهاد مدل برای این درس چیست؟",
    explanation: "",
    options: [
      { text: "درست", isCorrect: true },
      { text: "نادرست", isCorrect: false },
    ],
  };

  it("accepts a proposal with exactly one correct option", () => {
    expect(aiDraftQuestionsSchema.safeParse([proposal]).success).toBe(true);
  });

  it("rejects proposals with zero or two correct options", () => {
    expect(
      aiDraftQuestionsSchema.safeParse([
        { ...proposal, options: proposal.options.map((option) => ({ ...option, isCorrect: false })) },
      ]).success,
    ).toBe(false);
    expect(
      aiDraftQuestionsSchema.safeParse([
        { ...proposal, options: proposal.options.map((option) => ({ ...option, isCorrect: true })) },
      ]).success,
    ).toBe(false);
  });

  it("rejects a TRUE_FALSE proposal with more than two options", () => {
    expect(
      aiDraftQuestionsSchema.safeParse([
        {
          ...proposal,
          type: "TRUE_FALSE",
          options: [...proposal.options, { text: "سوم", isCorrect: false }],
        },
      ]).success,
    ).toBe(false);
  });
});

describe("review notes", () => {
  it("requires a short, non-empty note", () => {
    expect(reviewNoteSchema.safeParse("عنوان درس گنگ است.").success).toBe(true);
    expect(reviewNoteSchema.safeParse("").success).toBe(false);
    expect(reviewNoteSchema.safeParse("x".repeat(501)).success).toBe(false);
  });
});
