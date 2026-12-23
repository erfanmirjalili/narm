import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import {
  disableStudyReminderByToken,
  getReminderUnsubscribeTarget,
  runDueStudyReminders,
} from "./study-reminders";

/**
 * Streak reminder integration coverage against PostgreSQL and the real outbox
 * mailer: opt-in only, local-timezone hour matching, quiet hours, once-per-day
 * idempotency, at-risk streak filtering and tokenized unsubscribe.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const NOW = new Date("2026-12-23T16:30:00.000Z"); // 20:00 in Asia/Tehran
const TODAY = new Date("2026-12-23T00:00:00.000Z");
const YESTERDAY = new Date("2026-12-22T00:00:00.000Z");
const TWO_DAYS_AGO = new Date("2026-12-21T00:00:00.000Z");
const BASE_URL = "https://narm.example/";

let outboxDir = "";
const previousEnv = {
  provider: process.env.EMAIL_PROVIDER,
  outbox: process.env.EMAIL_OUTBOX_DIR,
};

const emails = {
  due: `reminder-due-${suffix}@narm.test`,
  grace: `reminder-grace-${suffix}@narm.test`,
  noOptIn: `reminder-no-opt-in-${suffix}@narm.test`,
  activeToday: `reminder-active-${suffix}@narm.test`,
  quiet: `reminder-quiet-${suffix}@narm.test`,
  alreadySent: `reminder-sent-${suffix}@narm.test`,
  wrongHour: `reminder-hour-${suffix}@narm.test`,
  broken: `reminder-broken-${suffix}@narm.test`,
};
const ids = Object.fromEntries(
  Object.keys(emails).map((key) => [key, ""]),
) as Record<keyof typeof emails, string>;
const tokens = {
  due: "d".repeat(43),
  grace: "g".repeat(43),
};

type OutboxEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
  createdAt: string;
};

async function readOutbox(to: string): Promise<OutboxEmail[]> {
  let files: string[];
  try {
    files = await readdir(outboxDir);
  } catch {
    return [];
  }
  const messages: OutboxEmail[] = [];
  for (const file of files.filter((name) => name.endsWith(".json"))) {
    try {
      const parsed = JSON.parse(
        await readFile(path.join(outboxDir, file), "utf8"),
      ) as OutboxEmail;
      if (parsed.to === to) messages.push(parsed);
    } catch {
      // Ignore a concurrently written/incomplete file.
    }
  }
  return messages.sort((left, right) =>
    left.createdAt.localeCompare(right.createdAt),
  );
}

describe.skipIf(!hasDatabase)("study reminders (integration)", () => {
  beforeAll(async () => {
    if (!hasDatabase) return;
    outboxDir = await mkdtemp(
      path.join(os.tmpdir(), `narm-reminders-${suffix}-`),
    );
    process.env.EMAIL_PROVIDER = "outbox";
    process.env.EMAIL_OUTBOX_DIR = outboxDir;

    const entries = Object.entries(emails);
    const users = await Promise.all(
      entries.map(([key, email]) =>
        prisma.user.create({
          data: {
            email,
            name: key === "due" ? "نگار یادآور" : `کاربر ${key}`,
            timeZone: "Asia/Tehran",
            currentStreak: key === "broken" ? 4 : 5,
            lastActiveDay:
              key === "activeToday"
                ? TODAY
                : key === "grace"
                  ? TWO_DAYS_AGO
                  : key === "broken"
                    ? new Date("2026-12-19T00:00:00.000Z")
                    : YESTERDAY,
            streakGraceCards: key === "grace" ? 1 : 0,
          },
          select: { id: true },
        }),
      ),
    );
    entries.forEach(([key], index) => {
      ids[key as keyof typeof emails] = users[index]!.id;
    });

    const baseSetting = {
      quietHoursStart: 22,
      quietHoursEnd: 8,
      studyReminderEnabled: true,
      studyReminderHour: 20,
    };
    await prisma.userSetting.createMany({
      data: [
        {
          userId: ids.due,
          ...baseSetting,
          reminderUnsubscribeToken: tokens.due,
        },
        {
          userId: ids.grace,
          ...baseSetting,
          reminderUnsubscribeToken: tokens.grace,
        },
        {
          userId: ids.noOptIn,
          ...baseSetting,
          studyReminderEnabled: false,
        },
        {
          userId: ids.activeToday,
          ...baseSetting,
        },
        {
          userId: ids.quiet,
          ...baseSetting,
          quietHoursStart: 19,
        },
        {
          userId: ids.alreadySent,
          ...baseSetting,
          lastReminderSentOn: TODAY,
        },
        {
          userId: ids.wrongHour,
          ...baseSetting,
          studyReminderHour: 19,
        },
        {
          userId: ids.broken,
          ...baseSetting,
        },
      ],
    });
  });

  afterAll(async () => {
    if (!hasDatabase) return;
    if (previousEnv.provider === undefined) {
      delete process.env.EMAIL_PROVIDER;
    } else {
      process.env.EMAIL_PROVIDER = previousEnv.provider;
    }
    if (previousEnv.outbox === undefined) {
      delete process.env.EMAIL_OUTBOX_DIR;
    } else {
      process.env.EMAIL_OUTBOX_DIR = previousEnv.outbox;
    }
    await prisma.user.deleteMany({ where: { email: { contains: suffix } } });
    if (outboxDir) await rm(outboxDir, { recursive: true, force: true });
  });

  it("emails only opted-in, due, at-risk learners and is idempotent per day", async () => {
    const first = await runDueStudyReminders({ now: NOW, baseUrl: BASE_URL });
    expect(first).toEqual({ due: 2, sent: 2, failed: 0 });

    const dueMessages = await readOutbox(emails.due);
    expect(dueMessages).toHaveLength(1);
    expect(dueMessages[0]!.subject).toBe("استریکت در خطره | نارم");
    expect(dueMessages[0]!.html).toContain('dir="rtl"');
    expect(dueMessages[0]!.text).toContain("سلام نگار یادآور،");
    expect(dueMessages[0]!.text).toContain("استریک ۵ روزه‌ات");
    expect(dueMessages[0]!.text).toContain(
      "https://narm.example/dashboard",
    );
    expect(dueMessages[0]!.text).toContain(
      `https://narm.example/reminders/unsubscribe?token=${tokens.due}`,
    );
    expect(dueMessages[0]!.text).toContain(
      "https://narm.example/settings#study-reminder",
    );

    const graceMessages = await readOutbox(emails.grace);
    expect(graceMessages).toHaveLength(1);
    expect(graceMessages[0]!.text).toContain("استریک ۵ روزه‌ات");

    for (const key of [
      "noOptIn",
      "activeToday",
      "quiet",
      "alreadySent",
      "wrongHour",
      "broken",
    ] as const) {
      expect(await readOutbox(emails[key]), key).toHaveLength(0);
    }

    const dueSetting = await prisma.userSetting.findUniqueOrThrow({
      where: { userId: ids.due },
      select: { lastReminderSentOn: true },
    });
    expect(dueSetting.lastReminderSentOn?.toISOString()).toBe(
      TODAY.toISOString(),
    );

    // A second run on the same local day sends nothing new.
    const second = await runDueStudyReminders({ now: NOW, baseUrl: BASE_URL });
    expect(second).toEqual({ due: 0, sent: 0, failed: 0 });
    expect(await readOutbox(emails.due)).toHaveLength(1);

    // Next day, after the due learner stayed active today, a fresh reminder is due.
    await prisma.user.update({
      where: { id: ids.due },
      data: { lastActiveDay: TODAY },
    });
    const nextDay = new Date(NOW.getTime() + 24 * 60 * 60 * 1000);
    const third = await runDueStudyReminders({
      now: nextDay,
      baseUrl: BASE_URL,
    });
    expect(third).toEqual({ due: 2, sent: 2, failed: 0 });
    expect(await readOutbox(emails.due)).toHaveLength(2);
    expect(await readOutbox(emails.activeToday)).toHaveLength(1);
    expect(await readOutbox(emails.grace)).toHaveLength(1);
  });

  it("unsubscribes by token once and invalidates the link", async () => {
    await expect(
      getReminderUnsubscribeTarget(tokens.due),
    ).resolves.toEqual({ name: "نگار یادآور" });
    await expect(
      getReminderUnsubscribeTarget("short"),
    ).resolves.toBeNull();
    await expect(
      getReminderUnsubscribeTarget("x".repeat(43)),
    ).resolves.toBeNull();

    await expect(disableStudyReminderByToken("short")).resolves.toBe(false);
    await expect(disableStudyReminderByToken(tokens.due)).resolves.toBe(true);
    await expect(disableStudyReminderByToken(tokens.due)).resolves.toBe(false);
    await expect(
      getReminderUnsubscribeTarget(tokens.due),
    ).resolves.toBeNull();

    const setting = await prisma.userSetting.findUniqueOrThrow({
      where: { userId: ids.due },
      select: {
        studyReminderEnabled: true,
        reminderUnsubscribeToken: true,
      },
    });
    expect(setting).toEqual({
      studyReminderEnabled: false,
      reminderUnsubscribeToken: null,
    });
  });
});
