import { describe, expect, it } from "vitest";
import {
  normalizeAnswer,
  scoreAttempt,
  type ScoringQuestion,
  type SubmittedAnswer,
} from "./scoring";

const choiceQuestion: ScoringQuestion = {
  id: "q1",
  type: "SINGLE_CHOICE",
  options: [
    { id: "a", isCorrect: false },
    { id: "b", isCorrect: true },
    { id: "c", isCorrect: false },
  ],
  acceptedAnswers: [],
};

const trueFalseQuestion: ScoringQuestion = {
  id: "q2",
  type: "TRUE_FALSE",
  options: [
    { id: "t", isCorrect: true },
    { id: "f", isCorrect: false },
  ],
  acceptedAnswers: [],
};

const shortQuestion: ScoringQuestion = {
  id: "q3",
  type: "SHORT_TEXT",
  options: [],
  acceptedAnswers: ["Load Balancer", "متعادل‌کننده بار"],
};

describe("normalizeAnswer", () => {
  it("ignores case, extra spaces and punctuation", () => {
    expect(normalizeAnswer("  Load   Balancer! ")).toBe("load balancer");
  });

  it("unifies Arabic and Persian letters", () => {
    expect(normalizeAnswer("کش")).toBe(normalizeAnswer("كش"));
    expect(normalizeAnswer("یادگیری")).toBe(normalizeAnswer("يادگيري"));
  });

  it("converts Persian and Arabic digits", () => {
    expect(normalizeAnswer("۲۰۰")).toBe("200");
    expect(normalizeAnswer("٢٠٠")).toBe("200");
  });

  it("handles zero-width joiners", () => {
    expect(normalizeAnswer("متعادل‌کننده")).toBe("متعادل کننده");
  });
});

describe("scoreAttempt", () => {
  it("scores a correct choice answer", () => {
    const answers: SubmittedAnswer[] = [{ questionId: "q1", optionId: "b" }];
    const result = scoreAttempt([choiceQuestion], answers);
    expect(result.score).toBe(1);
    expect(result.maxScore).toBe(1);
    expect(result.perAnswer[0].isCorrect).toBe(true);
    expect(result.perAnswer[0].correctOptionId).toBe("b");
  });

  it("scores a wrong choice answer", () => {
    const result = scoreAttempt([choiceQuestion], [{ questionId: "q1", optionId: "a" }]);
    expect(result.score).toBe(0);
    expect(result.perAnswer[0].isCorrect).toBe(false);
  });

  it("treats a missing answer as incorrect", () => {
    const result = scoreAttempt([choiceQuestion], []);
    expect(result.score).toBe(0);
    expect(result.perAnswer[0].givenOptionId).toBeNull();
  });

  it("rejects an option id that does not belong to the question", () => {
    const result = scoreAttempt([choiceQuestion], [{ questionId: "q1", optionId: "zzz" }]);
    expect(result.score).toBe(0);
  });

  it("scores true/false questions like choice questions", () => {
    const result = scoreAttempt([trueFalseQuestion], [{ questionId: "q2", optionId: "t" }]);
    expect(result.score).toBe(1);
  });

  it("scores short text with a normalised comparison", () => {
    const result = scoreAttempt(
      [shortQuestion],
      [{ questionId: "q3", textAnswer: "  load   balancer " }],
    );
    expect(result.score).toBe(1);
    expect(result.perAnswer[0].correctText).toBe("Load Balancer");
  });

  it("accepts a Persian short answer with Arabic characters", () => {
    const result = scoreAttempt(
      [shortQuestion],
      [{ questionId: "q3", textAnswer: "متعادل کننده بار" }],
    );
    expect(result.score).toBe(1);
  });

  it("marks an empty short answer incorrect", () => {
    const result = scoreAttempt([shortQuestion], [{ questionId: "q3", textAnswer: "   " }]);
    expect(result.score).toBe(0);
  });

  it("flags questions with more than one correct option", () => {
    const broken: ScoringQuestion = {
      id: "q4",
      type: "SINGLE_CHOICE",
      options: [
        { id: "a", isCorrect: true },
        { id: "b", isCorrect: true },
      ],
      acceptedAnswers: [],
    };

    const result = scoreAttempt([broken], [{ questionId: "q4", optionId: "a" }]);
    expect(result.invalidQuestionIds).toEqual(["q4"]);
    expect(result.score).toBe(0);
  });

  it("flags short-text questions without accepted answers", () => {
    const broken: ScoringQuestion = {
      id: "q5",
      type: "SHORT_TEXT",
      options: [],
      acceptedAnswers: ["   "],
    };

    const result = scoreAttempt([broken], [{ questionId: "q5", textAnswer: "anything" }]);
    expect(result.invalidQuestionIds).toEqual(["q5"]);
    expect(result.score).toBe(0);
  });

  it("counts the total questions, not the submitted answers", () => {
    const result = scoreAttempt(
      [choiceQuestion, trueFalseQuestion],
      [{ questionId: "q1", optionId: "b" }],
    );
    expect(result.maxScore).toBe(2);
    expect(result.score).toBe(1);
  });
});
