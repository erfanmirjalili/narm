import { describe, expect, it } from "vitest";
import {
  nextPlacementQuestionId,
  normalizePlacementAnswers,
  placementAnsweredCount,
  recommendLessonIndex,
} from "./placement";

describe("placement answers", () => {
  it("normalises stored JSON and drops duplicates or malformed rows", () => {
    const answers = normalizePlacementAnswers([
      { questionId: "q1", optionId: "o1" },
      { questionId: "q1", optionId: "o2" },
      { questionId: "q2", optionId: null },
      { questionId: "", optionId: "o3" },
      { questionId: 42 },
      null,
    ]);

    expect(answers).toEqual([
      { questionId: "q1", optionId: "o1" },
      { questionId: "q2", optionId: null },
    ]);
    expect(placementAnsweredCount(answers)).toBe(2);
  });

  it("returns the first unanswered question so a test can resume", () => {
    const questions = [{ id: "q1" }, { id: "q2" }, { id: "q3" }];

    expect(nextPlacementQuestionId(questions, [])).toBe("q1");
    expect(
      nextPlacementQuestionId(questions, [
        { questionId: "q1", optionId: "o1" },
        { questionId: "q2", optionId: null },
      ]),
    ).toBe("q3");
    expect(
      nextPlacementQuestionId(questions, [
        { questionId: "q1", optionId: "o1" },
        { questionId: "q2", optionId: "o2" },
        { questionId: "q3", optionId: "o3" },
      ]),
    ).toBeNull();
  });
});

describe("recommendLessonIndex", () => {
  it("starts at the first lesson with zero correct answers", () => {
    expect(recommendLessonIndex(0, 8, 4)).toBe(0);
  });

  it("recommends later lessons as the score rises", () => {
    expect(recommendLessonIndex(2, 8, 4)).toBe(1);
    expect(recommendLessonIndex(4, 8, 4)).toBe(2);
    expect(recommendLessonIndex(6, 8, 4)).toBe(3);
    expect(recommendLessonIndex(8, 8, 4)).toBe(3);
  });

  it("clamps out-of-range and degenerate input", () => {
    expect(recommendLessonIndex(-3, 8, 4)).toBe(0);
    expect(recommendLessonIndex(99, 8, 4)).toBe(3);
    expect(recommendLessonIndex(3, 0, 4)).toBe(0);
    expect(recommendLessonIndex(3, 8, 0)).toBe(0);
  });

  it("scales to a longer course", () => {
    expect(recommendLessonIndex(0, 8, 10)).toBe(0);
    expect(recommendLessonIndex(4, 8, 10)).toBe(5);
    expect(recommendLessonIndex(8, 8, 10)).toBe(9);
  });
});
