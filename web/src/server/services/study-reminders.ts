import "server-only";
import { prisma } from "@/lib/prisma";
import { displayStreak } from "@/domain/gamification/daily";
import { localDayStart, localHour } from "@/domain/local-day";
import {
  isReminderUnsubscribeToken,
  shouldSendStudyReminder,
} from "@/domain/notifications/study-reminder";
import { sendEmail } from "@/server/email/mailer";
import { renderStudyReminderEmail } from "@/server/email/study-reminder-email";

/**
 * Optional streak reminder delivery (FR-38 / UC-15).
 *
 * The scheduler runs this on an hourly cadence. Each opted-in learner is
 * checked in their own timezone, receives at most one email per local day, and
 * only when a live streak is still savable today. Claims happen before delivery
 * so concurrent runs cannot double-send; a failed delivery releases the claim
 * for the next run. Quiet hours are respected defensively in addition to form
 * validation.
 */

export type StudyReminderRunResult = {
  /** Opted-in learners whose local hour, streak and day all match. */
  due: number;
  sent: number;
  failed: number;
};

export async function runDueStudyReminders(input: {
  baseUrl: string;
  now?: Date;
}): Promise<StudyReminderRunResult> {
  const now = input.now ?? new Date();
  const baseUrl = input.baseUrl.replace(/\/+$/, "");

  const settings = await prisma.userSetting.findMany({
    where: { studyReminderEnabled: true },
    select: {
      userId: true,
      studyReminderHour: true,
      quietHoursStart: true,
      quietHoursEnd: true,
      lastReminderSentOn: true,
      reminderUnsubscribeToken: true,
      user: {
        select: {
          email: true,
          name: true,
          timeZone: true,
          currentStreak: true,
          lastActiveDay: true,
          streakGraceCards: true,
        },
      },
    },
  });

  let due = 0;
  let sent = 0;
  let failed = 0;

  for (const setting of settings) {
    const user = setting.user;
    const today = localDayStart(now, user.timeZone);
    const hour = localHour(now, user.timeZone);

    const shouldSend = shouldSendStudyReminder({
      enabled: true,
      localHour: hour,
      reminderHour: setting.studyReminderHour,
      quietHoursStart: setting.quietHoursStart,
      quietHoursEnd: setting.quietHoursEnd,
      lastReminderSentOn: setting.lastReminderSentOn,
      lastActiveDay: user.lastActiveDay,
      today,
      currentStreak: user.currentStreak,
      graceCards: user.streakGraceCards,
    });
    if (!shouldSend) continue;
    due += 1;

    const claimed = await prisma.userSetting.updateMany({
      where: {
        userId: setting.userId,
        studyReminderEnabled: true,
        OR: [
          { lastReminderSentOn: null },
          { lastReminderSentOn: { not: today } },
        ],
      },
      data: { lastReminderSentOn: today },
    });
    if (claimed.count !== 1) continue;

    const streak = displayStreak({
      lastActiveDay: user.lastActiveDay,
      today,
      currentStreak: user.currentStreak,
      graceCards: user.streakGraceCards,
    });
    const settingsUrl = `${baseUrl}/settings#study-reminder`;
    const token = setting.reminderUnsubscribeToken;
    const message = renderStudyReminderEmail({
      name: user.name,
      streak,
      dashboardUrl: `${baseUrl}/dashboard`,
      settingsUrl,
      unsubscribeUrl: token
        ? `${baseUrl}/reminders/unsubscribe?token=${encodeURIComponent(token)}`
        : settingsUrl,
    });

    try {
      await sendEmail({ to: user.email, ...message });
      sent += 1;
    } catch (error) {
      failed += 1;
      console.error("[study-reminders] delivery failed", {
        userId: setting.userId,
        error,
      });
      await prisma.userSetting
        .updateMany({
          where: { userId: setting.userId, lastReminderSentOn: today },
          data: { lastReminderSentOn: setting.lastReminderSentOn },
        })
        .catch(() => undefined);
    }
  }

  return { due, sent, failed };
}

export type ReminderUnsubscribeTarget = { name: string };

/** Looks up the account behind an enabled reminder's unsubscribe token. */
export async function getReminderUnsubscribeTarget(
  rawToken: string,
): Promise<ReminderUnsubscribeTarget | null> {
  if (!isReminderUnsubscribeToken(rawToken)) return null;

  const setting = await prisma.userSetting.findFirst({
    where: {
      reminderUnsubscribeToken: rawToken,
      studyReminderEnabled: true,
    },
    select: { user: { select: { name: true } } },
  });
  if (!setting) return null;

  return { name: setting.user.name?.trim() || "حساب نارم" };
}

/** One-click email opt-out: disables reminders and invalidates the token. */
export async function disableStudyReminderByToken(
  rawToken: string,
): Promise<boolean> {
  if (!isReminderUnsubscribeToken(rawToken)) return false;

  const updated = await prisma.userSetting.updateMany({
    where: {
      reminderUnsubscribeToken: rawToken,
      studyReminderEnabled: true,
    },
    data: {
      studyReminderEnabled: false,
      reminderUnsubscribeToken: null,
    },
  });
  return updated.count === 1;
}
