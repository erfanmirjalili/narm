import { describe, expect, it } from "vitest";
import { attemptPayloadSchema, submittedAnswerSchema } from "./attempt";

const base = {
  idempotencyKey: "key-12345678",
  answers: [{ questionId: "q1", optionId: "o1" }],
};

describe("attempt confidence validation", () => {
  it("treats confidence as optional", () => {
    expect(attemptPayloadSchema.safeParse(base).success).toBe(true);
    expect(
      attemptPayloadSchema.safeParse({
        ...base,
        answers: [{ questionId: "q1", optionId: "o1", confidence: null }],
      }).success,
    ).toBe(true);
  });

  it("accepts only integer confidence levels 1..3", () => {
    for (const confidence of [1, 2, 3]) {
      expect(submittedAnswerSchema.safeParse({ questionId: "q1", optionId: "o1", confidence }).success).toBe(true);
    }
    for (const confidence of [0, 4, 1.5, -1, "2"]) {
      expect(submittedAnswerSchema.safeParse({ questionId: "q1", optionId: "o1", confidence }).success).toBe(false);
    }
  });

  it("still requires either an option or a text answer", () => {
    expect(submittedAnswerSchema.safeParse({ questionId: "q1" }).success).toBe(false);
    expect(
      submittedAnswerSchema.safeParse({ questionId: "q1", textAnswer: "متن" }).success,
    ).toBe(true);
  });
});
