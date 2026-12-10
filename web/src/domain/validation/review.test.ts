import { describe, expect, it } from "vitest";
import { reviewPayloadSchema } from "./review";

const idempotencyKey = "review-key-1234";

function payload(overrides: Record<string, unknown> = {}) {
  return {
    idempotencyKey,
    questionIds: ["q1", "q2", "q3"],
    answers: [
      { questionId: "q1", optionId: "o1" },
      { questionId: "q2", optionId: "o2" },
      { questionId: "q3", optionId: "o3" },
    ],
    ...overrides,
  };
}

describe("reviewPayloadSchema", () => {
  it("accepts three to five matching answers", () => {
    expect(reviewPayloadSchema.safeParse(payload()).success).toBe(true);

    expect(
      reviewPayloadSchema.safeParse(
        payload({
          questionIds: ["q1", "q2", "q3", "q4", "q5"],
          answers: ["q1", "q2", "q3", "q4", "q5"].map((questionId) => ({
            questionId,
            optionId: "o1",
          })),
        }),
      ).success,
    ).toBe(true);
  });

  it("requires at least three questions", () => {
    const result = reviewPayloadSchema.safeParse(
      payload({
        questionIds: ["q1", "q2"],
        answers: [
          { questionId: "q1", optionId: "o1" },
          { questionId: "q2", optionId: "o2" },
        ],
      }),
    );
    expect(result.success).toBe(false);
  });

  it("rejects more than five questions", () => {
    const questionIds = ["q1", "q2", "q3", "q4", "q5", "q6"];
    const result = reviewPayloadSchema.safeParse(
      payload({
        questionIds,
        answers: questionIds.map((questionId) => ({
          questionId,
          optionId: "o1",
        })),
      }),
    );
    expect(result.success).toBe(false);
  });

  it("rejects duplicate question ids", () => {
    const result = reviewPayloadSchema.safeParse(
      payload({
        questionIds: ["q1", "q2", "q2"],
        answers: [
          { questionId: "q1", optionId: "o1" },
          { questionId: "q2", optionId: "o2" },
          { questionId: "q3", optionId: "o3" },
        ],
      }),
    );
    expect(result.success).toBe(false);
  });

  it("rejects an answer for a question that is not in the round", () => {
    const result = reviewPayloadSchema.safeParse(
      payload({
        answers: [
          { questionId: "q1", optionId: "o1" },
          { questionId: "q2", optionId: "o2" },
          { questionId: "q4", optionId: "o4" },
        ],
      }),
    );
    expect(result.success).toBe(false);
  });

  it("requires exactly one answer per question", () => {
    const result = reviewPayloadSchema.safeParse(
      payload({
        answers: [
          { questionId: "q1", optionId: "o1" },
          { questionId: "q2", optionId: "o2" },
        ],
      }),
    );
    expect(result.success).toBe(false);
  });

  it("rejects unsafe idempotency keys", () => {
    expect(
      reviewPayloadSchema.safeParse(payload({ idempotencyKey: "bad key!" })).success,
    ).toBe(false);
    expect(
      reviewPayloadSchema.safeParse(payload({ idempotencyKey: "short" })).success,
    ).toBe(false);
  });
});
