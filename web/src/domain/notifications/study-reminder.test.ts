import { describe, expect, it } from "vitest";
import {
  isQuietHour,
  isReminderUnsubscribeToken,
  isStreakAtRisk,
  shouldSendStudyReminder,
} from "./study-reminder";

const TODAY = new Date("2026-12-23T00:00:00.000Z");
const YESTERDAY = new Date("2026-12-22T00:00:00.000Z");
const TWO_DAYS_AGO = new Date("2026-12-21T00:00:00.000Z");

const base = {
  enabled: true,
  localHour: 20,
  reminderHour: 20,
  quietHoursStart: 22,
  quietHoursEnd: 8,
  lastReminderSentOn: null as Date | null,
  lastActiveDay: YESTERDAY as Date | null,
  today: TODAY,
  currentStreak: 5,
  graceCards: 0,
};

describe("study reminder rules", () => {
  it("handles quiet windows that wrap midnight and ordinary ranges", () => {
    expect(isQuietHour(23, 22, 8)).toBe(true);
    expect(isQuietHour(3, 22, 8)).toBe(true);
    expect(isQuietHour(8, 22, 8)).toBe(false);
    expect(isQuietHour(14, 8, 22)).toBe(true);
    expect(isQuietHour(22, 8, 22)).toBe(false);
    expect(isQuietHour(12, 12, 12)).toBe(false);
  });

  it("treats only a live streak without activity today as at risk", () => {
    expect(isStreakAtRisk({ ...base, lastActiveDay: TODAY })).toBe(false);
    expect(isStreakAtRisk({ ...base, lastActiveDay: YESTERDAY })).toBe(true);
    expect(isStreakAtRisk({ ...base, currentStreak: 0 })).toBe(false);
    expect(isStreakAtRisk({ ...base, lastActiveDay: null })).toBe(false);
    // Two missed days are covered when a grace card keeps the streak alive.
    expect(
      isStreakAtRisk({
        ...base,
        lastActiveDay: TWO_DAYS_AGO,
        graceCards: 1,
      }),
    ).toBe(true);
    expect(
      isStreakAtRisk({
        ...base,
        lastActiveDay: TWO_DAYS_AGO,
        graceCards: 0,
      }),
    ).toBe(false);
  });

  it("sends only when enabled, due, awake and not already sent today", () => {
    expect(shouldSendStudyReminder(base)).toBe(true);
    expect(shouldSendStudyReminder({ ...base, enabled: false })).toBe(false);
    expect(shouldSendStudyReminder({ ...base, localHour: 19 })).toBe(false);
    expect(shouldSendStudyReminder({ ...base, reminderHour: 23 })).toBe(false);
    expect(shouldSendStudyReminder({ ...base, lastReminderSentOn: TODAY })).toBe(
      false,
    );
    expect(
      shouldSendStudyReminder({ ...base, lastReminderSentOn: YESTERDAY }),
    ).toBe(true);
    expect(shouldSendStudyReminder({ ...base, lastActiveDay: TODAY })).toBe(
      false,
    );
  });

  it("accepts only 43-character base64url unsubscribe tokens", () => {
    expect(isReminderUnsubscribeToken("a".repeat(43))).toBe(true);
    expect(isReminderUnsubscribeToken("A".repeat(42))).toBe(false);
    expect(isReminderUnsubscribeToken("a".repeat(44))).toBe(false);
    expect(isReminderUnsubscribeToken(`${"a".repeat(42)}+`)).toBe(false);
  });
});
