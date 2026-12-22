import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import { hashPasswordResetToken } from "@/server/auth/password-reset-token";
import {
  PasswordResetError,
  getPasswordResetTokenState,
  requestPasswordReset,
  resetPasswordWithToken,
} from "./password-reset";

/**
 * Password reset integration coverage against PostgreSQL with the real outbox
 * mailer. Tokens travel only through the email file; the database stores their
 * SHA-256 hash. Accounts use an isolated suffix and are removed afterwards.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const NOW = new Date("2026-12-22T10:00:00.000Z");
const OLD_PASSWORD = "old-password-1405";
const NEW_PASSWORD = "new-password-1405";

let outboxDir = "";
const previousEnv = {
  provider: process.env.EMAIL_PROVIDER,
  outbox: process.env.EMAIL_OUTBOX_DIR,
};

const emails = {
  request: `pwreset-request-${suffix}@narm.test`,
  reset: `pwreset-reset-${suffix}@narm.test`,
  noPassword: `pwreset-no-password-${suffix}@narm.test`,
};
const ids = {
  request: "",
  reset: "",
  noPassword: "",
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

async function latestResetToken(email: string): Promise<string> {
  const messages = await readOutbox(email);
  const latest = messages.at(-1);
  if (!latest) throw new Error("No reset email was written to the outbox.");
  const match = latest.text.match(/reset-password\?token=([A-Za-z0-9_-]{43})/);
  if (!match?.[1]) throw new Error("Reset email has no token link.");
  return match[1];
}

describe.skipIf(!hasDatabase)("password reset service (integration)", () => {
  beforeAll(async () => {
    if (!hasDatabase) return;
    outboxDir = await mkdtemp(
      path.join(os.tmpdir(), `narm-pwreset-${suffix}-`),
    );
    process.env.EMAIL_PROVIDER = "outbox";
    process.env.EMAIL_OUTBOX_DIR = outboxDir;

    const passwordHash = await hashPassword(OLD_PASSWORD);
    const [requestUser, resetUser, noPasswordUser] = await Promise.all([
      prisma.user.create({
        data: {
          email: emails.request,
          name: "کاربر بازیابی",
          passwordHash,
        },
        select: { id: true },
      }),
      prisma.user.create({
        data: {
          email: emails.reset,
          name: "کاربر تغییر رمز",
          passwordHash,
        },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: emails.noPassword, name: "کاربر بدون رمز" },
        select: { id: true },
      }),
    ]);
    ids.request = requestUser.id;
    ids.reset = resetUser.id;
    ids.noPassword = noPasswordUser.id;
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

  it("stores only a token hash and emails a one-hour reset link", async () => {
    const baseUrl = "https://narm.example/";
    const result = await requestPasswordReset({
      email: `  ${emails.request.toUpperCase()}  `,
      baseUrl,
      now: NOW,
    });
    expect(result).toEqual({ delivered: true });

    const tokens = await prisma.passwordResetToken.findMany({
      where: { userId: ids.request },
      orderBy: { createdAt: "asc" },
    });
    expect(tokens).toHaveLength(1);
    const tokenRow = tokens[0]!;
    expect(tokenRow.usedAt).toBeNull();
    expect(tokenRow.expiresAt.toISOString()).toBe(
      new Date(NOW.getTime() + 60 * 60_000).toISOString(),
    );
    expect(tokenRow.tokenHash).toMatch(/^[a-f0-9]{64}$/);

    const messages = await readOutbox(emails.request);
    expect(messages).toHaveLength(1);
    const message = messages[0]!;
    expect(message.subject).toBe("بازیابی رمز عبور نارم");
    expect(message.html).toContain('dir="rtl"');
    expect(message.text).toContain("https://narm.example/reset-password?token=");

    const rawToken = await latestResetToken(emails.request);
    expect(tokenRow.tokenHash).not.toBe(rawToken);
    expect(tokenRow.tokenHash).toBe(hashPasswordResetToken(rawToken));
    expect(message.text).toContain(`token=${rawToken}`);
    expect(message.html).toContain(`token=${rawToken}`);

    await expect(
      getPasswordResetTokenState(rawToken, NOW),
    ).resolves.toBe("valid");

    // Ensure the two outbox files have distinct creation timestamps.
    await new Promise((resolve) => setTimeout(resolve, 15));

    // A second request invalidates the first link and creates a new one.
    const second = await requestPasswordReset({
      email: emails.request,
      baseUrl,
      now: new Date(NOW.getTime() + 5 * 60_000),
    });
    expect(second).toEqual({ delivered: true });
    await expect(
      getPasswordResetTokenState(rawToken, NOW),
    ).resolves.toBe("used");

    const active = await prisma.passwordResetToken.findMany({
      where: { userId: ids.request, usedAt: null },
    });
    expect(active).toHaveLength(1);
    const newRawToken = await latestResetToken(emails.request);
    expect(newRawToken).not.toBe(rawToken);
    expect(active[0]!.tokenHash).toBe(hashPasswordResetToken(newRawToken));
    await expect(
      getPasswordResetTokenState(newRawToken, NOW),
    ).resolves.toBe("valid");
  });

  it("silently ignores unknown emails and accounts without a password", async () => {
    const unknown = `unknown-${suffix}@narm.test`;
    await expect(
      requestPasswordReset({
        email: unknown,
        baseUrl: "https://narm.example",
        now: NOW,
      }),
    ).resolves.toEqual({ delivered: false });

    await expect(
      requestPasswordReset({
        email: emails.noPassword,
        baseUrl: "https://narm.example",
        now: NOW,
      }),
    ).resolves.toEqual({ delivered: false });

    expect(await readOutbox(unknown)).toHaveLength(0);
    expect(await readOutbox(emails.noPassword)).toHaveLength(0);
    expect(
      await prisma.passwordResetToken.count({
        where: { userId: ids.noPassword },
      }),
    ).toBe(0);
  });

  it("changes the password once, expires links and leaves progress untouched", async () => {
    const before = await prisma.user.findUniqueOrThrow({
      where: { id: ids.reset },
      select: { xp: true, level: true, currentStreak: true },
    });

    const requestedAt = new Date(NOW.getTime() + 10 * 60_000);
    await requestPasswordReset({
      email: emails.reset,
      baseUrl: "https://narm.example",
      now: requestedAt,
    });
    const rawToken = await latestResetToken(emails.reset);

    await expect(
      repairReject(() =>
        resetPasswordWithToken({
          token: "short",
          newPassword: NEW_PASSWORD,
          now: requestedAt,
        }),
      ),
    ).resolves.toBe("invalid");

    await expect(
      repairReject(() =>
        resetPasswordWithToken({
          token: rawToken,
          newPassword: NEW_PASSWORD,
          now: new Date(requestedAt.getTime() + 61 * 60_000),
        }),
      ),
    ).resolves.toBe("expired");

    const stillOld = await prisma.user.findUniqueOrThrow({
      where: { id: ids.reset },
      select: { passwordHash: true },
    });
    expect(await verifyPassword(OLD_PASSWORD, stillOld.passwordHash!)).toBe(
      true,
    );
    await expect(
      getPasswordResetTokenState(
        rawToken,
        new Date(requestedAt.getTime() + 61 * 60_000),
      ),
    ).resolves.toBe("expired");

    // Request a fresh token and successfully reset the password.
    const freshAt = new Date(requestedAt.getTime() + 65 * 60_000);
    await requestPasswordReset({
      email: emails.reset,
      baseUrl: "https://narm.example",
      now: freshAt,
    });
    const freshToken = await latestResetToken(emails.reset);
    expect(freshToken).not.toBe(rawToken);

    await resetPasswordWithToken({
      token: freshToken,
      newPassword: NEW_PASSWORD,
      now: new Date(freshAt.getTime() + 60_000),
    });

    const updated = await prisma.user.findUniqueOrThrow({
      where: { id: ids.reset },
      select: { passwordHash: true, xp: true, level: true, currentStreak: true },
    });
    expect(await verifyPassword(OLD_PASSWORD, updated.passwordHash!)).toBe(
      false,
    );
    expect(await verifyPassword(NEW_PASSWORD, updated.passwordHash!)).toBe(true);
    expect({
      xp: updated.xp,
      level: updated.level,
      currentStreak: updated.currentStreak,
    }).toEqual(before);
    expect(
      await prisma.xpEvent.count({ where: { userId: ids.reset } }),
    ).toBe(0);
    await expect(
      getPasswordResetTokenState(freshToken, freshAt),
    ).resolves.toBe("used");

    // Reusing the same link is rejected after it was consumed.
    await expect(
      repairReject(() =>
        resetPasswordWithToken({
          token: freshToken,
          newPassword: "third-password-1405",
          now: new Date(freshAt.getTime() + 120_000),
        }),
      ),
    ).resolves.toBe("used");

    const unchangedAfterReuse = await prisma.user.findUniqueOrThrow({
      where: { id: ids.reset },
      select: { passwordHash: true },
    });
    expect(
      await verifyPassword(NEW_PASSWORD, unchangedAfterReuse.passwordHash!),
    ).toBe(true);
  });
});

/** Runs a failing reset and returns the PasswordResetError code. */
async function repairReject(
  action: () => Promise<void>,
): Promise<PasswordResetError["code"]> {
  try {
    await action();
  } catch (error) {
    if (error instanceof PasswordResetError) return error.code;
    throw error;
  }
  throw new Error("Expected the password reset to be rejected.");
}
