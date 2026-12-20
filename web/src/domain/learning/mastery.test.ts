import { describe, expect, it } from "vitest";
import {
  MASTERY_LABEL,
  MASTERY_WINDOW_DAYS,
  evidenceInWindow,
  masteryByLesson,
  masteryFor,
  type MasteryEvidenceRow,
} from "./mastery";

const now = new Date("2026-12-19T12:00:00.000Z");
const dayMs = 24 * 60 * 60 * 1000;

function row(
  overrides: Partial<MasteryEvidenceRow> & { daysAgo?: number } = {},
): MasteryEvidenceRow {
  const { daysAgo = 1, ...rest } = overrides;
  return {
    kind: "APPLY",
    isCorrect: true,
    helpLevel: "NONE",
    occurredAt: new Date(now.getTime() - daysAgo * dayMs),
    ...rest,
  };
}

describe("evidenceInWindow", () => {
  it("keeps at most the last 30 days up to now and sorts oldest first", () => {
    const rows = [
      row({ daysAgo: 1, kind: "APPLY" }),
      row({ daysAgo: MASTERY_WINDOW_DAYS + 1, kind: "APPLY" }),
      row({ daysAgo: 5, kind: "DIAGNOSE" }),
      { ...row(), occurredAt: new Date(now.getTime() + dayMs) },
    ];
    const inWindow = evidenceInWindow(rows, now);
    expect(inWindow.map((item) => item.kind)).toEqual(["DIAGNOSE", "APPLY"]);
  });
});

describe("masteryFor", () => {
  it("returns an empty new state without evidence or with only stale evidence", () => {
    expect(masteryFor([], now)).toEqual({
      status: "new",
      score: 0,
      evidenceCount: 0,
      delayedCorrect: 0,
      lastEvidenceAt: null,
    });
    const stale = masteryFor(
      [row({ kind: "DELAYED", isCorrect: true, daysAgo: 31 })],
      now,
    );
    expect(stale.status).toBe("new");
    expect(stale.evidenceCount).toBe(0);
  });

  it("never marks a lesson secure without a correct delayed verification", () => {
    const correctOnly = masteryFor(
      [row({ kind: "APPLY", isCorrect: true }), row({ kind: "DIAGNOSE", isCorrect: true })],
      now,
    );
    expect(correctOnly.status).toBe("practicing");
    expect(correctOnly.delayedCorrect).toBe(0);
    expect(correctOnly.score).toBeGreaterThan(0);
  });

  it("marks secure after a correct delayed verification with no later mistake", () => {
    const summary = masteryFor(
      [
        row({ kind: "APPLY", isCorrect: false, daysAgo: 4 }),
        row({ kind: "DELAYED", isCorrect: true, daysAgo: 1 }),
      ],
      now,
    );
    expect(summary.status).toBe("secure");
    expect(summary.delayedCorrect).toBe(1);
    // net = -0.5 + 2 = 1.5 -> 18.75 -> 19
    expect(summary.score).toBe(19);
    expect(summary.evidenceCount).toBe(2);
  });

  it("returns to practicing when a later mistake follows a delayed success", () => {
    const summary = masteryFor(
      [
        row({ kind: "DELAYED", isCorrect: true, daysAgo: 3 }),
        row({ kind: "APPLY", isCorrect: false, daysAgo: 1 }),
      ],
      now,
    );
    expect(summary.status).toBe("practicing");
    expect(summary.delayedCorrect).toBe(1);
  });

  it("weights delayed evidence double and discounts hints", () => {
    const delayed = masteryFor([row({ kind: "DELAYED", isCorrect: true })], now);
    expect(delayed.score).toBe(25);

    const hinted = masteryFor(
      [row({ kind: "APPLY", isCorrect: true, helpLevel: "HINT" })],
      now,
    );
    expect(hinted.score).toBe(6); // 0.5 * 12.5 = 6.25 -> 6

    const fullHelp = masteryFor(
      [row({ kind: "DELAYED", isCorrect: true, helpLevel: "FULL" })],
      now,
    );
    expect(fullHelp.score).toBe(0);
    expect(fullHelp.status).toBe("practicing");
  });

  it("clamps the score to 0..100", () => {
    const manyWrong = Array.from({ length: 20 }, (_, index) =>
      row({ kind: "APPLY", isCorrect: false, daysAgo: 1 + index * 0.1 }),
    );
    expect(masteryFor(manyWrong, now).score).toBe(0);

    const manyDelayed = Array.from({ length: 8 }, (_, index) =>
      row({ kind: "DELAYED", isCorrect: true, daysAgo: 5 + index * 0.1 }),
    );
    const summary = masteryFor(manyDelayed, now);
    expect(summary.score).toBe(100);
    expect(summary.status).toBe("secure");
  });

  it("ignores confidence rows in the score while still requiring real evidence", () => {
    const onlyConfidence = masteryFor(
      [row({ kind: "CONFIDENCE", isCorrect: true })],
      now,
    );
    expect(onlyConfidence.score).toBe(0);
    expect(onlyConfidence.status).toBe("practicing");
    expect(onlyConfidence.delayedCorrect).toBe(0);
  });

  it("is deterministic for the same input", () => {
    const rows = [
      row({ kind: "APPLY", isCorrect: false }),
      row({ kind: "DELAYED", isCorrect: true, daysAgo: 2 }),
    ];
    expect(masteryFor(rows, now)).toEqual(masteryFor(rows, now));
  });
});

describe("masteryByLesson", () => {
  it("groups by lesson id and skips rows without a lesson", () => {
    const map = masteryByLesson(
      [
        row({ lessonId: "l1", kind: "DELAYED", isCorrect: true, daysAgo: 2 }),
        row({ lessonId: "l1", kind: "APPLY", isCorrect: false, daysAgo: 1 }),
        row({ lessonId: "l2", kind: "APPLY", isCorrect: true }),
        row({ kind: "APPLY", isCorrect: true }),
      ],
      now,
    );
    expect(map.size).toBe(2);
    expect(map.get("l1")?.status).toBe("practicing");
    expect(map.get("l2")?.status).toBe("practicing");
    expect(map.get("l2")?.evidenceCount).toBe(1);
  });

  it("has stable Persian labels", () => {
    expect(MASTERY_LABEL.new).toBe("شواهدی ثبت نشده");
    expect(MASTERY_LABEL.practicing).toBe("در حال تمرین");
    expect(MASTERY_LABEL.secure).toBe("تثبیت‌شده");
  });
});
