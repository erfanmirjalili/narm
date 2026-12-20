import { describe, expect, it } from "vitest";
import {
  CASE_CAUSE_KEYS,
  CASE_MAX_ACTIVE,
  CASE_XP,
  buildCauseStage,
  caseActiveKey,
  caseDelayDueAt,
  caseRewardRaw,
  effectiveCaseStatus,
  helpLevelForAttempt,
  isCaseActive,
  nextStatusAfterCause,
  nextStatusAfterCorrection,
  nextStatusAfterVerification,
  orderQuestionOptions,
  selectCorrectionQuestion,
  selectVerificationQuestion,
  type StageQuestion,
} from "./cases";
import { XP_REASONS } from "@/domain/gamification/rules";

const original: StageQuestion & { variant?: number } = {
  id: "q1",
  type: "SINGLE_CHOICE",
  order: 1,
  variant: 1,
  options: [
    { id: "o1", text: "A", isCorrect: true },
    { id: "o2", text: "B", isCorrect: false },
    { id: "o3", text: "C", isCorrect: false },
    { id: "o4", text: "D", isCorrect: false },
  ],
};

describe("case state helpers", () => {
  const due = new Date("2026-12-21T20:30:00.000Z");

  it("derives VERIFICATION only when WAITING's dueAt has arrived", () => {
    expect(
      effectiveCaseStatus("WAITING", due, new Date("2026-12-21T20:29:59.000Z")),
    ).toBe("WAITING");
    expect(effectiveCaseStatus("WAITING", due, due)).toBe("VERIFICATION");
    expect(
      effectiveCaseStatus("WAITING", due, new Date("2026-12-25T00:00:00.000Z")),
    ).toBe("VERIFICATION");
  });

  it("never expires an overdue case and never derives WAITING before dueAt", () => {
    expect(
      effectiveCaseStatus("WAITING", null, new Date("2026-12-30T00:00:00.000Z")),
    ).toBe("WAITING");
    expect(
      effectiveCaseStatus(
        "VERIFICATION",
        due,
        new Date("2026-12-20T00:00:00.000Z"),
      ),
    ).toBe("WAITING");
    expect(
      effectiveCaseStatus("WAITING", new Date("2026-12-20T00:00:00.000Z"), due),
    ).toBe("VERIFICATION");
  });

  it("keeps explicit statuses untouched", () => {
    expect(effectiveCaseStatus("CAUSE", due, new Date())).toBe("CAUSE");
    expect(effectiveCaseStatus("CORRECTION", due, new Date())).toBe(
      "CORRECTION",
    );
    expect(effectiveCaseStatus("CLOSED", due, new Date())).toBe("CLOSED");
    expect(effectiveCaseStatus("CLOSED", null, new Date())).toBe("CLOSED");
  });

  it("treats every non-closed status as active", () => {
    expect(isCaseActive("CAUSE")).toBe(true);
    expect(isCaseActive("CORRECTION")).toBe(true);
    expect(isCaseActive("WAITING")).toBe(true);
    expect(isCaseActive("VERIFICATION")).toBe(true);
    expect(isCaseActive("CLOSED")).toBe(false);
    expect(CASE_MAX_ACTIVE).toBe(3);
  });

  it("builds a per-user/question active key", () => {
    expect(caseActiveKey("u1", "q1")).toBe("u1:q1");
  });

  it("advances only on a correct cause answer", () => {
    expect(nextStatusAfterCause(true)).toBe("CORRECTION");
    expect(nextStatusAfterCause(false)).toBe("CAUSE");
    expect(nextStatusAfterCorrection(true)).toBe("WAITING");
    expect(nextStatusAfterCorrection(false)).toBe("CORRECTION");
    expect(nextStatusAfterVerification(true)).toBe("CLOSED");
    expect(nextStatusAfterVerification(false)).toBe("CORRECTION");
  });

  it("maps repeated stage attempts to HINT evidence", () => {
    expect(helpLevelForAttempt(1)).toBe("NONE");
    expect(helpLevelForAttempt(2)).toBe("HINT");
    expect(helpLevelForAttempt(5)).toBe("HINT");
  });

  it("uses the case_closed XP reason", () => {
    expect(XP_REASONS.caseClosed).toBe("case_closed");
    expect(CASE_XP.closed).toBe(12);
  });
});

describe("caseDelayDueAt", () => {
  it("uses local calendar days, not a 48-hour offset", () => {
    // 2026-12-19 20:30Z is 2026-12-20 00:00 in Tehran (UTC+3:30).
    const lateNight = caseDelayDueAt(
      new Date("2026-12-19T20:30:00.000Z"),
      "Asia/Tehran",
    );
    expect(lateNight.toISOString()).toBe("2026-12-21T20:30:00.000Z");

    // 23:59Z is already 03:29 the next local day; 2 local days later is
    // 2026-12-22 00:00 local = 2026-12-21 20:30Z (less than 48h away).
    const almostMidnight = caseDelayDueAt(
      new Date("2026-12-19T23:59:00.000Z"),
      "Asia/Tehran",
    );
    expect(almostMidnight.toISOString()).toBe("2026-12-21T20:30:00.000Z");

    // Just before local midnight: 2026-12-19 20:29Z is 23:59 on Dec 19.
    const beforeMidnight = caseDelayDueAt(
      new Date("2026-12-19T20:29:00.000Z"),
      "Asia/Tehran",
    );
    expect(beforeMidnight.toISOString()).toBe("2026-12-20T20:30:00.000Z");
  });

  it("works for a western timezone around UTC midnight", () => {
    // 2026-12-20 02:00Z is 2026-12-19 21:00 in New York (UTC-5).
    const due = caseDelayDueAt(
      new Date("2026-12-20T02:00:00.000Z"),
      "America/New_York",
    );
    // 2026-12-21 00:00 local = 2026-12-21 05:00Z.
    expect(due.toISOString()).toBe("2026-12-21T05:00:00.000Z");
  });

  it("can be a few hours short of or longer than 48h depending on time of day", () => {
    const due = caseDelayDueAt(new Date("2026-12-19T10:00:00.000Z"), "Asia/Tehran");
    const hours = (due.getTime() - new Date("2026-12-19T10:00:00.000Z").getTime()) / 3_600_000;
    expect(hours).not.toBe(48);
    expect(hours).toBeGreaterThan(24);
    expect(hours).toBeLessThan(72);
  });
});

describe("question selection", () => {
  const sameVariantOther: StageQuestion & { variant?: number } = {
    id: "q2",
    type: "SINGLE_CHOICE",
    order: 2,
    variant: 1,
    options: [
      { id: "o1", text: "A", isCorrect: true },
      { id: "o2", text: "B", isCorrect: false },
    ],
  };
  const otherVariant: StageQuestion & { variant?: number } = {
    id: "q3",
    type: "SINGLE_CHOICE",
    order: 3,
    variant: 2,
    options: [
      { id: "o1", text: "A", isCorrect: true },
      { id: "o2", text: "B", isCorrect: false },
    ],
  };

  it("prefers another same-variant lesson question as TRANSFER", () => {
    const picked = selectVerificationQuestion({
      original,
      lessonQuestions: [original, otherVariant, sameVariantOther],
      variant: 1,
    });
    expect(picked.kind).toBe("TRANSFER");
    expect(picked.question.id).toBe("q2");
  });

  it("falls back to another lesson question of any variant as TRANSFER", () => {
    const picked = selectVerificationQuestion({
      original,
      lessonQuestions: [original, otherVariant],
      variant: 1,
    });
    expect(picked.kind).toBe("TRANSFER");
    expect(picked.question.id).toBe("q3");
  });

  it("falls back to the original as RECALL with reordered options", () => {
    const picked = selectVerificationQuestion({
      original,
      lessonQuestions: [original],
      variant: 1,
    });
    expect(picked.kind).toBe("RECALL");
    expect(picked.question.id).toBe("q1");
  });

  it("never selects a short-text or option-less question for a choice stage", () => {
    const shortText: StageQuestion & { variant?: number } = {
      id: "q-short",
      type: "SHORT_TEXT",
      order: 2,
      variant: 1,
      options: [],
    };
    const oneOption: StageQuestion & { variant?: number } = {
      id: "q-one",
      type: "TRUE_FALSE",
      order: 3,
      variant: 1,
      options: [{ id: "o1", text: "A", isCorrect: true }],
    };
    const picked = selectVerificationQuestion({
      original,
      lessonQuestions: [original, shortText, oneOption],
      variant: 1,
    });
    expect(picked.kind).toBe("RECALL");
    expect(picked.question.id).toBe("q1");
  });

  it("prefers a different question for correction when available", () => {
    const picked = selectCorrectionQuestion({
      original,
      lessonQuestions: [original, sameVariantOther],
      variant: 1,
    });
    expect(picked.isOriginal).toBe(false);
    expect(picked.question.id).toBe("q2");

    const fallback = selectCorrectionQuestion({
      original,
      lessonQuestions: [original],
      variant: 1,
    });
    expect(fallback.isOriginal).toBe(true);
    expect(fallback.question.id).toBe("q1");
  });

  it("orders options deterministically per seed without mutating input", () => {
    const input = original.options.map((option) => option.id);
    const first = orderQuestionOptions(original.options, "seed-a").map((o) => o.id);
    const second = orderQuestionOptions(original.options, "seed-a").map((o) => o.id);
    expect(first).toEqual(second);
    expect([...first].sort()).toEqual([...input].sort());
    expect(original.options.map((o) => o.id)).toEqual(input);
  });
});

describe("buildCauseStage", () => {
  it("uses the seeded misconception as the correct cause", () => {
    const stage = buildCauseStage({
      seed: "case-1",
      misconception: "همیشه باید همه‌چیز را در کش نگه داشت.",
      explanation: "کش محدود است.",
      peerMisconceptions: [
        "کش هیچ‌وقت قدیمی نمی‌شود.",
        "همیشه باید همه‌چیز را در کش نگه داشت.",
      ],
    });
    expect(stage.prompt).toContain("برداشت");
    expect(stage.correctText).toBe("همیشه باید همه‌چیز را در کش نگه داشت.");
    expect(stage.options).toHaveLength(3);
    expect(stage.options.map((option) => option.key)).toEqual([...CASE_CAUSE_KEYS]);
    expect(new Set(stage.options.map((option) => option.text)).size).toBe(3);
    expect(stage.options.map((option) => option.text)).toContain(stage.correctText);
  });

  it("is deterministic for the same seed and differs across seeds", () => {
    const input = {
      misconception: "برداشت غلط اصلی",
      peerMisconceptions: ["برداشت غلط دوم", "برداشت غلط سوم"],
    };
    const a = buildCauseStage({ ...input, seed: "same" });
    const b = buildCauseStage({ ...input, seed: "same" });
    expect(a).toEqual(b);

    const orders = new Set(
      ["s1", "s2", "s3", "s4", "s5", "s6"].map((seed) =>
        buildCauseStage({ ...input, seed })
          .options.map((option) => option.text)
          .join("|"),
      ),
    );
    expect(orders.size).toBeGreaterThan(1);
  });

  it("falls back to existing explanation content when no misconception is seeded", () => {
    const stage = buildCauseStage({
      seed: "case-2",
      explanation: "توضیح موجود درس دربارهٔ خطا.",
    });
    expect(stage.correctText).toBe("توضیح موجود درس دربارهٔ خطا.");
    expect(stage.options).toHaveLength(3);
    expect(new Set(stage.options.map((option) => option.text)).size).toBe(3);
  });

  it("uses factual answer text rather than inventing a claim", () => {
    const stage = buildCauseStage({
      seed: "case-3",
      correctAnswerText: "گزینهٔ درست",
    });
    expect(stage.correctText).toContain("گزینهٔ درست");
    expect(stage.options).toHaveLength(3);
  });
});

describe("caseRewardRaw", () => {
  it("only pays a first closure", () => {
    expect(caseRewardRaw({ closing: true, alreadyClaimedForQuestion: false })).toBe(12);
    expect(caseRewardRaw({ closing: true, alreadyClaimedForQuestion: true })).toBe(0);
    expect(caseRewardRaw({ closing: false, alreadyClaimedForQuestion: false })).toBe(0);
  });
});
