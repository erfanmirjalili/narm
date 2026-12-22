import { describe, expect, it } from "vitest";
import {
  DAILY_REWARDS,
  dailyRewardXp,
  displayStreak,
  isDailyGoalReached,
  nextStreak,
} from "./daily";

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const base = {
  firstActivityToday: true,
  lastActiveDay: null,
  today: day("2026-12-09"),
  currentStreak: 0,
  lessonsToday: 0,
  answersToday: 0,
  goalAwarded: false,
  dailyXpSoFar: 0,
};

describe("nextStreak", () => {
  it("starts at one on the first active day", () => {
    expect(nextStreak({ lastActiveDay: null, today: base.today, currentStreak: 0 })).toBe(1);
  });

  it("increments on consecutive days", () => {
    expect(
      nextStreak({
        lastActiveDay: day("2026-12-08"),
        today: base.today,
        currentStreak: 4,
      }),
    ).toBe(5);
  });

  it("does not change on the same day", () => {
    expect(
      nextStreak({
        lastActiveDay: base.today,
        today: base.today,
        currentStreak: 4,
      }),
    ).toBe(4);
  });

  it("restarts after a missed day", () => {
    expect(
      nextStreak({
        lastActiveDay: day("2026-12-07"),
        today: base.today,
        currentStreak: 9,
      }),
    ).toBe(1);
  });

  it("never returns a streak below one for an active day", () => {
    expect(nextStreak({ lastActiveDay: null, today: base.today, currentStreak: -3 })).toBe(1);
    expect(
      nextStreak({ lastActiveDay: base.today, today: base.today, currentStreak: 0 }),
    ).toBe(1);
  });
});

describe("isDailyGoalReached", () => {
  it("is reached by one lesson", () => {
    expect(isDailyGoalReached({ lessonsToday: 1, answersToday: 0 })).toBe(true);
  });

  it("is reached by five answers, right or wrong", () => {
    expect(isDailyGoalReached({ lessonsToday: 0, answersToday: 5 })).toBe(true);
    expect(isDailyGoalReached({ lessonsToday: 0, answersToday: 4 })).toBe(false);
  });
});

describe("displayStreak", () => {
  it("is zero without any activity", () => {
    expect(displayStreak({ lastActiveDay: null, today: base.today, currentStreak: 4 })).toBe(0);
  });

  it("stays visible today and the day after", () => {
    expect(
      displayStreak({ lastActiveDay: base.today, today: base.today, currentStreak: 4 }),
    ).toBe(4);
    expect(
      displayStreak({
        lastActiveDay: day("2026-12-08"),
        today: base.today,
        currentStreak: 4,
      }),
    ).toBe(4);
  });

  it("hides a broken streak", () => {
    expect(
      displayStreak({
        lastActiveDay: day("2026-12-07"),
        today: base.today,
        currentStreak: 4,
      }),
    ).toBe(0);
  });
});

describe("dailyRewardXp", () => {
  it("pays the first activity of the day", () => {
    const result = dailyRewardXp(base);
    expect(result.activityXp).toBe(DAILY_REWARDS.activityXp);
    expect(result.streakBonusXp).toBe(0);
    expect(result.goalXp).toBe(0);
    expect(result.streak).toBe(1);
    expect(result.awarded).toBe(10);
  });

  it("pays nothing extra on later activity in the same day", () => {
    const result = dailyRewardXp({
      ...base,
      firstActivityToday: false,
      lastActiveDay: base.today,
      currentStreak: 3,
      dailyXpSoFar: 50,
    });

    expect(result.awarded).toBe(0);
    expect(result.streak).toBe(3);
  });

  it("pays the daily goal once", () => {
    const reached = dailyRewardXp({
      ...base,
      firstActivityToday: false,
      lastActiveDay: base.today,
      currentStreak: 1,
      answersToday: 5,
      dailyXpSoFar: 40,
    });
    expect(reached.goalXp).toBe(DAILY_REWARDS.goalXp);
    expect(reached.goalPaid).toBe(true);
    expect(reached.goalReached).toBe(true);

    const already = dailyRewardXp({
      ...base,
      firstActivityToday: false,
      lastActiveDay: base.today,
      currentStreak: 1,
      answersToday: 9,
      goalAwarded: true,
      dailyXpSoFar: 60,
    });
    expect(already.goalXp).toBe(0);
    expect(already.goalPaid).toBe(false);
  });

  it("pays the seven-day milestone on the seventh consecutive day", () => {
    const result = dailyRewardXp({
      ...base,
      lastActiveDay: day("2026-12-08"),
      currentStreak: 6,
    });

    expect(result.streak).toBe(7);
    expect(result.streakBonusXp).toBe(DAILY_REWARDS.milestoneXp);
    expect(result.milestoneReached).toBe(true);
    expect(result.awarded).toBe(10 + 50);
  });

  it("does not pay a milestone on other days", () => {
    const result = dailyRewardXp({
      ...base,
      lastActiveDay: day("2026-12-08"),
      currentStreak: 7,
    });
    expect(result.streak).toBe(8);
    expect(result.streakBonusXp).toBe(0);
  });

  it("allocates the remaining daily cap in a fixed order", () => {
    const result = dailyRewardXp({
      ...base,
      lastActiveDay: day("2026-12-08"),
      currentStreak: 6,
      answersToday: 5,
      dailyXpSoFar: 295,
    });

    expect(result.raw).toBe(80);
    expect(result.activityXp).toBe(5);
    expect(result.streakBonusXp).toBe(0);
    expect(result.goalXp).toBe(0);
    expect(result.awarded).toBe(5);
    expect(result.capped).toBe(true);
  });

  it("never pays more than the remaining cap", () => {
    const result = dailyRewardXp({ ...base, dailyXpSoFar: 1000 });
    expect(result.awarded).toBe(0);
    expect(result.capped).toBe(true);
  });

  it("consumes one grace card per missed day and keeps the streak", () => {
    const result = dailyRewardXp({
      ...base,
      lastActiveDay: day("2026-12-07"),
      currentStreak: 4,
      graceCards: 1,
    });
    expect(result.streak).toBe(5);
    expect(result.graceUsed).toBe(1);
    expect(result.graceEarned).toBe(0);
    expect(result.graceCards).toBe(0);
  });

  it("can spend a grace card and earn a new one at the seven-day milestone", () => {
    const result = dailyRewardXp({
      ...base,
      lastActiveDay: day("2026-12-07"),
      currentStreak: 6,
      graceCards: 1,
    });
    expect(result.streak).toBe(7);
    expect(result.graceUsed).toBe(1);
    expect(result.graceEarned).toBe(1);
    expect(result.graceCards).toBe(1);
    expect(result.streakBonusXp).toBe(DAILY_REWARDS.milestoneXp);
  });

  it("restarts when missed days exceed available grace cards", () => {
    const result = dailyRewardXp({
      ...base,
      lastActiveDay: day("2026-12-06"),
      currentStreak: 9,
      graceCards: 1,
    });
    expect(result.streak).toBe(1);
    expect(result.graceUsed).toBe(0);
    expect(result.graceCards).toBe(1);
  });

  it("earns one grace card on a seven-day milestone up to the cap", () => {
    const earned = dailyRewardXp({
      ...base,
      lastActiveDay: day("2026-12-08"),
      currentStreak: 6,
      graceCards: 0,
    });
    expect(earned.streak).toBe(7);
    expect(earned.graceEarned).toBe(1);
    expect(earned.graceCards).toBe(1);

    const capped = dailyRewardXp({
      ...base,
      lastActiveDay: day("2026-12-08"),
      currentStreak: 6,
      graceCards: DAILY_REWARDS.graceMax,
    });
    expect(capped.graceEarned).toBe(0);
    expect(capped.graceCards).toBe(DAILY_REWARDS.graceMax);
  });

  it("keeps a one-day-missed streak visible while a grace card is available", () => {
    expect(
      displayStreak({
        lastActiveDay: day("2026-12-07"),
        today: base.today,
        currentStreak: 6,
        graceCards: 1,
      }),
    ).toBe(6);
    expect(
      displayStreak({
        lastActiveDay: day("2026-12-07"),
        today: base.today,
        currentStreak: 6,
        graceCards: 0,
      }),
    ).toBe(0);
  });
});
