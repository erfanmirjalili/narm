import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "./auth";
import { attemptPayloadSchema, checkAnswerPayloadSchema } from "./attempt";

describe("registerSchema", () => {
  it("accepts a valid registration and normalises the email", () => {
    const result = registerSchema.safeParse({
      name: "  عرفان  ",
      email: "  Learner@NARM.dev ",
      password: "long-enough",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("عرفان");
      expect(result.data.email).toBe("learner@narm.dev");
    }
  });

  it("rejects a short password", () => {
    const result = registerSchema.safeParse({
      name: "Parsa",
      email: "p@example.com",
      password: "short",
    });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid email and a too-short name", () => {
    expect(
      registerSchema.safeParse({ name: "P", email: "a@b.co", password: "long-enough" }).success,
    ).toBe(false);
    expect(
      registerSchema.safeParse({ name: "Parsa", email: "not-an-email", password: "long-enough" })
        .success,
    ).toBe(false);
  });
});

describe("loginSchema", () => {
  it("requires a password", () => {
    expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(false);
  });

  it("lower-cases the email", () => {
    const result = loginSchema.safeParse({ email: "A@B.CO", password: "x" });
    expect(result.success && result.data.email).toBe("a@b.co");
  });
});

describe("attemptPayloadSchema", () => {
  const valid = {
    idempotencyKey: "abc-123-XYZ_9",
    answers: [{ questionId: "q1", optionId: "o1" }],
  };

  it("accepts a well-formed payload", () => {
    expect(attemptPayloadSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects a key with illegal characters or one that is too short", () => {
    expect(
      attemptPayloadSchema.safeParse({ ...valid, idempotencyKey: "short" }).success,
    ).toBe(false);
    expect(
      attemptPayloadSchema.safeParse({ ...valid, idempotencyKey: "bad key with spaces" }).success,
    ).toBe(false);
  });

  it("rejects duplicate answers for the same question", () => {
    const result = attemptPayloadSchema.safeParse({
      ...valid,
      answers: [
        { questionId: "q1", optionId: "o1" },
        { questionId: "q1", optionId: "o2" },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("rejects an answer without option or text", () => {
    expect(
      attemptPayloadSchema.safeParse({
        ...valid,
        answers: [{ questionId: "q1" }],
      }).success,
    ).toBe(false);
  });

  it("accepts a short-text answer", () => {
    expect(
      attemptPayloadSchema.safeParse({
        ...valid,
        answers: [{ questionId: "q1", textAnswer: "TTL" }],
      }).success,
    ).toBe(true);
  });

  it("rejects an empty answer list", () => {
    expect(attemptPayloadSchema.safeParse({ ...valid, answers: [] }).success).toBe(false);
  });
});

describe("checkAnswerPayloadSchema", () => {
  it("accepts an option or a text answer", () => {
    expect(
      checkAnswerPayloadSchema.safeParse({
        questionId: "q1",
        optionId: "o1",
        variant: 1,
      }).success,
    ).toBe(true);
    expect(
      checkAnswerPayloadSchema.safeParse({
        questionId: "q1",
        textAnswer: "TTL",
      }).success,
    ).toBe(true);
  });

  it("rejects a check without an answer", () => {
    expect(
      checkAnswerPayloadSchema.safeParse({
        questionId: "q1",
        optionId: null,
        textAnswer: "   ",
      }).success,
    ).toBe(false);
  });

  it("rejects an invalid variant or oversized text", () => {
    expect(
      checkAnswerPayloadSchema.safeParse({
        questionId: "q1",
        textAnswer: "x",
        variant: 0,
      }).success,
    ).toBe(false);
    expect(
      checkAnswerPayloadSchema.safeParse({
        questionId: "q1",
        textAnswer: "x".repeat(2001),
      }).success,
    ).toBe(false);
  });
});
