import { describe, expect, it } from "vitest";
import { masteryFor } from "./mastery";
import { buildMasteryFeedback } from "./mastery-feedback";

const now = new Date("2026-12-21T12:00:00.000Z");

describe("buildMasteryFeedback", () => {
  it("describes a gaining attempt with Persian digits", () => {
    const before = masteryFor(
      [
        {
          kind: "APPLY",
          isCorrect: false,
          helpLevel: "NONE",
          occurredAt: new Date("2026-12-20T12:00:00.000Z"),
        },
      ],
      now,
    );
    const after = masteryFor(
      [
        {
          kind: "APPLY",
          isCorrect: false,
          helpLevel: "NONE",
          occurredAt: new Date("2026-12-20T12:00:00.000Z"),
        },
        {
          kind: "APPLY",
          isCorrect: true,
          helpLevel: "NONE",
          occurredAt: now,
        },
      ],
      now,
    );
    const feedback = buildMasteryFeedback(before, after);
    expect(feedback.direction).toBe("up");
    expect(feedback.title).toContain("جلوتر");
    expect(feedback.body).toContain("۰");
    expect(feedback.body).toContain("۶");
    expect(feedback.body).toContain("مشورتی");
  });

  it("never claims locking or XP changes", () => {
    const before = masteryFor([], now);
    const after = masteryFor(
      [
        {
          kind: "APPLY",
          isCorrect: true,
          helpLevel: "NONE",
          occurredAt: now,
        },
      ],
      now,
    );
    const feedback = buildMasteryFeedback(before, after);
    expect(feedback.after.status).toBe("practicing");
    expect(feedback.body).toContain("روی XP");
  });
});
