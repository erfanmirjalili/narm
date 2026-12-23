import { displayStreak } from "@/domain/gamification/daily";
import { daysBetween } from "@/domain/local-day";

/**
 * Pure rules for optional streak reminder emails (FR-38 / UC-15).
 *
 * Reminders are strictly opt-in, fire at the learner's chosen local hour,
 * respect quiet hours, send at most once per local day and only when there is
 * a live streak that today's activity could still save. No scoring, XP or
 * access decision depends on this module.
 */

export const DEFAULT_STUDY_REMINDER_HOUR = 20;
export const STUDY_REMINDER_UNSUBSCRIBE_TOKEN_LENGTH = 43;

/** True when `hour` falls inside the local quiet window (which may wrap). */
export function isQuietHour(
  hour: number,
  quietStart: number,
  quietEnd: number,
): boolean {
  if (quietStart === quietEnd) return false;
  if (quietStart > quietEnd) {
    return hour >= quietStart || hour < quietEnd;
  }
  return hour >= quietStart && hour < quietEnd;
}

/** A live streak that has not yet been extended today. */
export function isStreakAtRisk(input: {
  lastActiveDay: Date | null;
  today: Date;
  currentStreak: number;
  graceCards?: number;
}): boolean {
  if (!input.lastActiveDay || input.currentStreak <= 0) return false;
  if (daysBetween(input.lastActiveDay, input.today) <= 0) return false;
  return (
    displayStreak({
      lastActiveDay: input.lastActiveDay,
      today: input.today,
      currentStreak: input.currentStreak,
      graceCards: input.graceCards,
    }) > 0
  );
}

export function shouldSendStudyReminder(input: {
  enabled: boolean;
  localHour: number;
  reminderHour: number;
  quietHoursStart: number;
  quietHoursEnd: number;
  lastReminderSentOn: Date | null;
  lastActiveDay: Date | null;
  today: Date;
  currentStreak: number;
  graceCards?: number;
}): boolean {
  if (!input.enabled) return false;
  if (input.localHour !== input.reminderHour) return false;
  if (
    isQuietHour(input.localHour, input.quietHoursStart, input.quietHoursEnd)
  ) {
    return false;
  }
  if (
    input.lastReminderSentOn &&
    daysBetween(input.lastReminderSentOn, input.today) <= 0
  ) {
    return false;
  }
  return isStreakAtRisk({
    lastActiveDay: input.lastActiveDay,
    today: input.today,
    currentStreak: input.currentStreak,
    graceCards: input.graceCards,
  });
}

/** Shape check for 32 random bytes encoded as base64url (43 characters). */
export function isReminderUnsubscribeToken(value: string): boolean {
  return new RegExp(
    `^[A-Za-z0-9_-]{${STUDY_REMINDER_UNSUBSCRIBE_TOKEN_LENGTH}}$`,
  ).test(value);
}
