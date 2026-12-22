import { describe, expect, it } from "vitest";
import {
  WEEKLY_PLAN,
  buildWeeklyPlanView,
  isValidPlanTarget,
  planWeekBounds,
  planWeekKey,
  planWeekStart,
} from "./weekly-plan";

const AT_TEHRAN_MORNING = new Date("2026-12-22T10:00:00.000Z"); // Tuesday

describe("Saturday-based plan week", () => {
  it("starts on Saturday and ends seven days later", () => {
    // 2026-12-19 is Saturday.
    expect(planWeekStart(AT_TEHRAN_MORNING).toISOString()).toBe(
      "2026-12-19T00:00:00.000Z",
    );
    expect(planWeekKey(AT_TEHRAN_MORNING)).toBe("2026-12-19");
    const bounds = planWeekBounds(AT_TEHRAN_MORNING);
    expect(bounds.weekKey).toBe("2026-12-19");
    expect(bounds.weekEnd.toISOString()).toBe("2026-12-26T00:00:00.000Z");
    // Real instants: Tehran is UTC+03:30 in December.
    expect(bounds.startInstant.toISOString()).toBe("2026-12-18T20:30:00.000Z");
    expect(bounds.endInstant.toISOString()).toBe("2026-12-25T20:30:00.000Z");
  });

  it("keeps Friday in the same week and moves on Saturday", () => {
    const friday = new Date("2026-12-25T10:00:00.000Z");
    const saturday = new Date("2026-12-26T10:00:00.000Z");
    expect(planWeekKey(friday)).toBe("2026-12-19");
    expect(planWeekKey(saturday)).toBe("2026-12-26");
  });

  it("respects the learner timezone near midnight", () => {
    // 2026-12-25T21:00Z is Saturday 00:30 in Tehran but still Friday in UTC.
    const instant = new Date("2026-12-25T21:00:00.000Z");
    expect(planWeekKey(instant, "Asia/Tehran")).toBe("2026-12-26");
    expect(planWeekKey(instant, "UTC")).toBe("2026-12-19");
  });
});

describe("isValidPlanTarget", () => {
  it("accepts integers from min to max only", () => {
    expect(isValidPlanTarget(WEEKLY_PLAN.min)).toBe(true);
    expect(isValidPlanTarget(WEEKLY_PLAN.max)).toBe(true);
    expect(isValidPlanTarget(WEEKLY_PLAN.defaultTarget)).toBe(true);
    expect(isValidPlanTarget(0)).toBe(false);
    expect(isValidPlanTarget(15)).toBe(false);
    expect(isValidPlanTarget(2.5)).toBe(false);
    expect(isValidPlanTarget(Number.NaN)).toBe(false);
  });
});

describe("buildWeeklyPlanView", () => {
  it("returns a none view without a valid target", () => {
    for (const targetLessons of [null, 0, 99, 1.5]) {
      const view = buildWeeklyPlanView({
        weekKey: "2026-12-19",
        targetLessons,
        completedLessons: 4,
      });
      expect(view.status).toBe("none");
      expect(view.targetLessons).toBeNull();
      expect(view.percent).toBe(0);
    }
  });

  it("tracks progress below the target", () => {
    const view = buildWeeklyPlanView({
      weekKey: "2026-12-19",
      targetLessons: 4,
      completedLessons: 1,
    });
    expect(view.status).toBe("active");
    expect(view.remaining).toBe(3);
    expect(view.percent).toBe(25);
    expect(view.targetLessons).toBe(4);
  });

  it("caps progress at 100 and marks the target reached", () => {
    const view = buildWeeklyPlanView({
      weekKey: "2026-12-19",
      targetLessons: 3,
      completedLessons: 5,
    });
    expect(view.status).toBe("reached");
    expect(view.remaining).toBe(0);
    expect(view.percent).toBe(100);
    expect(view.body).toContain("XP");
  });
});
