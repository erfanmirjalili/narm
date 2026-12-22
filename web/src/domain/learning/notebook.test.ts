import { describe, expect, it } from "vitest";
import {
  PERSONAL_RULE_MAX,
  PERSONAL_RULE_MIN,
  buildErrorLedger,
  describeErrorLedger,
  normalizeRuleText,
  personalRuleSchema,
  summarizeErrorLedger,
} from "./notebook";

const at = (day: number) => new Date(Date.UTC(2026, 11, day, 10));

describe("normalizeRuleText / personalRuleSchema", () => {
  it("trims and collapses whitespace", () => {
    expect(normalizeRuleText("  قبل  از   انتخاب  ")).toBe("قبل از انتخاب");
  });

  it("accepts a trimmed rule within bounds", () => {
    const parsed = personalRuleSchema.safeParse({ text: "  یک دلیل مخالف پیدا کن  " });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.text).toBe("یک دلیل مخالف پیدا کن");
  });

  it("rejects too short or too long rules", () => {
    expect(personalRuleSchema.safeParse({ text: "a".repeat(PERSONAL_RULE_MIN - 1) }).success).toBe(false);
    expect(personalRuleSchema.safeParse({ text: "a".repeat(PERSONAL_RULE_MAX + 1) }).success).toBe(false);
    expect(personalRuleSchema.safeParse({ text: "   " }).success).toBe(false);
  });
});

describe("buildErrorLedger", () => {
  it("ignores questions that were never answered wrong", () => {
    const ledger = buildErrorLedger(
      [
        { questionId: "q1", isCorrect: true, answeredAt: at(1) },
        { questionId: "q1", isCorrect: true, answeredAt: at(2) },
      ],
      [],
    );
    expect(ledger).toEqual([]);
  });

  it("marks an entry open while the latest answer is wrong", () => {
    const ledger = buildErrorLedger(
      [
        { questionId: "q1", isCorrect: false, answeredAt: at(1) },
        { questionId: "q1", isCorrect: true, answeredAt: at(2) },
        { questionId: "q1", isCorrect: false, answeredAt: at(3) },
      ],
      [{ questionId: "q1", text: "قانون من", updatedAt: at(4) }],
    );
    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({
      questionId: "q1",
      status: "open",
      attempts: 3,
      wrongCount: 2,
      lastCorrectAt: at(2),
      lastWrongAt: at(3),
      ruleText: "قانون من",
    });
  });

  it("marks an entry recovered after a later correct answer", () => {
    const ledger = buildErrorLedger(
      [
        { questionId: "q1", isCorrect: false, answeredAt: at(1) },
        { questionId: "q1", isCorrect: true, answeredAt: at(5) },
      ],
      [],
    );
    expect(ledger[0]).toMatchObject({
      status: "recovered",
      lastCorrectAt: at(5),
      ruleText: null,
      ruleUpdatedAt: null,
    });
  });

  it("sorts open entries first, newest activity first", () => {
    const ledger = buildErrorLedger(
      [
        { questionId: "open-old", isCorrect: false, answeredAt: at(1) },
        { questionId: "recovered", isCorrect: false, answeredAt: at(2) },
        { questionId: "recovered", isCorrect: true, answeredAt: at(3) },
        { questionId: "open-new", isCorrect: false, answeredAt: at(5) },
      ],
      [],
    );
    expect(ledger.map((entry) => entry.questionId)).toEqual([
      "open-new",
      "open-old",
      "recovered",
    ]);
  });
});

describe("summarizeErrorLedger / describeErrorLedger", () => {
  it("counts totals, open, recovered and rules", () => {
    const entries = buildErrorLedger(
      [
        { questionId: "a", isCorrect: false, answeredAt: at(1) },
        { questionId: "b", isCorrect: false, answeredAt: at(2) },
        { questionId: "b", isCorrect: true, answeredAt: at(3) },
        { questionId: "c", isCorrect: true, answeredAt: at(4) },
      ],
      [{ questionId: "a", text: "قانون الف", updatedAt: at(5) }],
    );
    const summary = summarizeErrorLedger(entries);
    expect(summary).toEqual({ total: 2, open: 1, recovered: 1, withRule: 1 });
    expect(describeErrorLedger(summary)).toContain("قانون شخصی");
  });

  it("has a friendly empty description", () => {
    expect(describeErrorLedger(summarizeErrorLedger([]))).toContain("هنوز");
  });
});
