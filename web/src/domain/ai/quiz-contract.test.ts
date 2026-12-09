import { describe, expect, it } from "vitest";
import {
  generatedQuizSchema,
  quizGenerationInputSchema,
} from "./quiz-contract";

function option(text: string, isCorrect: boolean, order: number) {
  return { text, isCorrect, order };
}

function singleChoice(order: number) {
  return {
    type: "SINGLE_CHOICE" as const,
    prompt: `Generated question ${order}?`,
    explanation: `Generated explanation for question ${order}.`,
    order,
    options: [
      option("Correct", true, 1),
      option("Wrong A", false, 2),
      option("Wrong B", false, 3),
    ],
  };
}

function trueFalse(order: number) {
  return {
    type: "TRUE_FALSE" as const,
    prompt: `Generated true/false question ${order}?`,
    explanation: `Generated explanation for true/false question ${order}.`,
    order,
    options: [option("True", true, 1), option("False", false, 2)],
  };
}

function validQuiz() {
  return {
    lessonSlug: "caching",
    variants: [
      { variant: 1, questions: [singleChoice(1), trueFalse(2)] },
      { variant: 2, questions: [singleChoice(1), trueFalse(2)] },
    ],
  };
}

describe("quizGenerationInputSchema", () => {
  it("applies safe defaults", () => {
    const parsed = quizGenerationInputSchema.parse({
      lessonSlug: "caching",
      lessonTitle: "Caching",
      lessonContent: "A long enough lesson body for the generator contract.",
    });

    expect(parsed).toMatchObject({
      variants: 2,
      questionsPerVariant: 2,
      difficulty: "intermediate",
    });
  });

  it("rejects unsafe slugs and too-short content", () => {
    expect(
      quizGenerationInputSchema.safeParse({
        lessonSlug: "Caching Lesson",
        lessonTitle: "Caching",
        lessonContent: "short",
      }).success,
    ).toBe(false);
  });

  it("caps variants and questions", () => {
    expect(
      quizGenerationInputSchema.safeParse({
        lessonSlug: "caching",
        lessonTitle: "Caching",
        lessonContent: "A long enough lesson body for the generator contract.",
        variants: 5,
      }).success,
    ).toBe(false);

    expect(
      quizGenerationInputSchema.safeParse({
        lessonSlug: "caching",
        lessonTitle: "Caching",
        lessonContent: "A long enough lesson body for the generator contract.",
        questionsPerVariant: 11,
      }).success,
    ).toBe(false);
  });
});

describe("generatedQuizSchema", () => {
  it("accepts equivalent variants", () => {
    expect(generatedQuizSchema.safeParse(validQuiz()).success).toBe(true);
  });

  it("rejects a question without exactly one correct option", () => {
    const quiz = validQuiz();
    quiz.variants[0].questions[0].options[1].isCorrect = true;

    expect(generatedQuizSchema.safeParse(quiz).success).toBe(false);
  });

  it("rejects TRUE_FALSE questions with more than two options", () => {
    const quiz = validQuiz();
    quiz.variants[0].questions[1] = {
      ...quiz.variants[0].questions[1],
      type: "TRUE_FALSE",
      options: [
        option("True", true, 1),
        option("False", false, 2),
        option("Maybe", false, 3),
      ],
    } as never;

    expect(generatedQuizSchema.safeParse(quiz).success).toBe(false);
  });

  it("rejects duplicate or non-sequential option orders", () => {
    const quiz = validQuiz();
    quiz.variants[0].questions[0].options[2].order = 2;

    expect(generatedQuizSchema.safeParse(quiz).success).toBe(false);
  });

  it("rejects variants with different question counts", () => {
    const quiz = validQuiz();
    quiz.variants[1].questions = [singleChoice(1)];

    expect(generatedQuizSchema.safeParse(quiz).success).toBe(false);
  });

  it("rejects variants with different type mixes", () => {
    const quiz = validQuiz();
    quiz.variants[1].questions = [singleChoice(1), singleChoice(2)];

    expect(generatedQuizSchema.safeParse(quiz).success).toBe(false);
  });

  it("rejects duplicate or non-sequential variant numbers", () => {
    const quiz = validQuiz();
    quiz.variants[1].variant = 3;

    expect(generatedQuizSchema.safeParse(quiz).success).toBe(false);
  });
});
