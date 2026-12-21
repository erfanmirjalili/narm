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

const fillQuestion: ScoringQuestion = {
  id: "q6",
  type: "FILL_BLANK",
  options: [],
  acceptedAnswers: ["Write Through", "نوشتن هم‌زمان"],
};

const conceptQuestion: ScoringQuestion = {
  id: "q7",
  type: "SHORT_TEXT",
  options: [],
  acceptedAnswers: [],
  keyConcepts: [
    "Stateless|بدون وضعیت|بی‌حالت",
    "نشست|session|حافظه محلی",
  ],
};

describe("fill-in-the-blank scoring", () => {
  it("matches accepted answers with normalisation", () => {
    const correct = scoreAttempt(
      [fillQuestion],
      [{ questionId: "q6", textAnswer: "  write-through! " }],
    );
    expect(correct.score).toBe(1);
    expect(correct.perAnswer[0].isCorrect).toBe(true);
    expect(correct.perAnswer[0].correctText).toBe("Write Through");

    const persian = scoreAttempt(
      [fillQuestion],
      [{ questionId: "q6", textAnswer: "نوشتن هم زمان" }],
    );
    expect(persian.score).toBe(1);
  });

  it("rejects a wrong or empty blank answer", () => {
    expect(
      scoreAttempt([fillQuestion], [{ questionId: "q6", textAnswer: "Cache Aside" }])
        .score,
    ).toBe(0);
    expect(
      scoreAttempt([fillQuestion], [{ questionId: "q6", textAnswer: "   " }]).score,
    ).toBe(0);
  });

  it("flags a fill-in-the-blank question without accepted answers", () => {
    const broken: ScoringQuestion = {
      id: "q8",
      type: "FILL_BLANK",
      options: [],
      acceptedAnswers: ["   "],
    };
    const result = scoreAttempt([broken], [{ questionId: "q8", textAnswer: "x" }]);
    expect(result.invalidQuestionIds).toEqual(["q8"]);
    expect(result.score).toBe(0);
  });
});

describe("concept-based short-answer scoring", () => {
  it("requires every key concept, accepting any synonym", () => {
    const result = scoreAttempt(
      [conceptQuestion],
      [
        {
          questionId: "q7",
          textAnswer: "چون سرور بدون وضعيت است و نشست روی حافظه محلی نمی‌ماند",
        },
      ],
    );
    expect(result.score).toBe(1);
    expect(result.perAnswer[0].isCorrect).toBe(true);
    expect(result.perAnswer[0].correctText).toBe("Stateless، نشست");
  });

  it("rejects an answer that misses a key concept", () => {
    const result = scoreAttempt(
      [conceptQuestion],
      [{ questionId: "q7", textAnswer: "سرور بدون وضعیت است" }],
    );
    expect(result.score).toBe(0);
    expect(result.perAnswer[0].isCorrect).toBe(false);
  });

  it("uses a boundary match for short Latin acronyms", () => {
    const acronym: ScoringQuestion = {
      id: "q9",
      type: "SHORT_TEXT",
      options: [],
      acceptedAnswers: [],
      keyConcepts: ["CP|سازگاری", "AP|دسترس پذیری"],
    };
    expect(
      scoreAttempt(
        [acronym],
        [{ questionId: "q9", textAnswer: "سیستم AP هنگام پارتیشن داده کهنه برمی‌گرداند" }],
      ).score,
    ).toBe(0);
    expect(
      scoreAttempt(
        [acronym],
        [{ questionId: "q9", textAnswer: "API برای سازگاری استفاده می‌شود" }],
      ).score,
    ).toBe(0);
    expect(
      scoreAttempt(
        [acronym],
        [{ questionId: "q9", textAnswer: "AP را برای سازگاری انتخاب می‌کنیم" }],
      ).score,
    ).toBe(1);
  });

  it("flags a malformed key concept configuration", () => {
    const broken: ScoringQuestion = {
      id: "q10",
      type: "SHORT_TEXT",
      options: [],
      acceptedAnswers: [],
      keyConcepts: ["|||"],
    };
    const result = scoreAttempt(
      [broken],
      [{ questionId: "q10", textAnswer: "هر پاسخی" }],
    );
    expect(result.invalidQuestionIds).toEqual(["q10"]);
    expect(result.score).toBe(0);
  });
});
