import { describe, expect, it } from "vitest";
import {
  createCaseSchema,
  submitCaseStepSchema,
} from "./cases";
import { submitPetMistakeSchema } from "./pet-mistakes";

describe("createCaseSchema", () => {
  it("accepts and trims a question id", () => {
    const result = createCaseSchema.safeParse({ questionId: "  q-1  " });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.questionId).toBe("q-1");
  });

  it("rejects empty, oversized and missing ids", () => {
    expect(createCaseSchema.safeParse({ questionId: "   " }).success).toBe(false);
    expect(createCaseSchema.safeParse({ questionId: "x".repeat(65) }).success).toBe(false);
    expect(createCaseSchema.safeParse({}).success).toBe(false);
  });
});

describe("submitCaseStepSchema", () => {
  const requestId = "request-12345678";

  it("accepts a cause step with a selected key only", () => {
    expect(
      submitCaseStepSchema.safeParse({
        stage: "CAUSE",
        requestId,
        selectedKey: "A",
      }).success,
    ).toBe(true);
  });

  it("rejects a cause step without a key or with an option id", () => {
    expect(
      submitCaseStepSchema.safeParse({ stage: "CAUSE", requestId }).success,
    ).toBe(false);
    expect(
      submitCaseStepSchema.safeParse({
        stage: "CAUSE",
        requestId,
        selectedKey: "A",
        optionId: "option-1",
      }).success,
    ).toBe(false);
  });

  it("accepts correction and verification steps with an option id only", () => {
    for (const stage of ["CORRECTION", "VERIFICATION"] as const) {
      expect(
        submitCaseStepSchema.safeParse({
          stage,
          requestId,
          optionId: "option-1",
        }).success,
      ).toBe(true);
      expect(
        submitCaseStepSchema.safeParse({ stage, requestId }).success,
      ).toBe(false);
      expect(
        submitCaseStepSchema.safeParse({
          stage,
          requestId,
          optionId: "option-1",
          selectedKey: "A",
        }).success,
      ).toBe(false);
    }
  });

  it("rejects unknown stages and weak request keys", () => {
    expect(
      submitCaseStepSchema.safeParse({
        stage: "WAITING",
        requestId,
        optionId: "option-1",
      }).success,
    ).toBe(false);
    expect(
      submitCaseStepSchema.safeParse({
        stage: "CORRECTION",
        requestId: "short",
        optionId: "option-1",
      }).success,
    ).toBe(false);
    expect(
      submitCaseStepSchema.safeParse({
        stage: "CORRECTION",
        requestId: "bad key with spaces",
        optionId: "option-1",
      }).success,
    ).toBe(false);
    expect(
      submitCaseStepSchema.safeParse({
        stage: "CORRECTION",
        requestId: "x".repeat(101),
        optionId: "option-1",
      }).success,
    ).toBe(false);
  });
});

describe("submitPetMistakeSchema", () => {
  it("accepts and trims both ids", () => {
    const result = submitPetMistakeSchema.safeParse({
      mistakeId: "  m-1 ",
      optionId: " o-2 ",
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ mistakeId: "m-1", optionId: "o-2" });
    }
  });

  it("rejects empty or oversized ids", () => {
    expect(
      submitPetMistakeSchema.safeParse({ mistakeId: "", optionId: "o-1" }).success,
    ).toBe(false);
    expect(
      submitPetMistakeSchema.safeParse({
        mistakeId: "m-1",
        optionId: "x".repeat(65),
      }).success,
    ).toBe(false);
    expect(
      submitPetMistakeSchema.safeParse({ mistakeId: "m-1" }).success,
    ).toBe(false);
  });
});
