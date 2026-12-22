import "server-only";
import { prisma } from "@/lib/prisma";
import {
  isPasswordResetToken,
  passwordResetExpiryFrom,
  passwordResetTokenState,
  type PasswordResetTokenState,
} from "@/domain/auth/password-reset";
import { hashPassword } from "@/server/auth/password";
import {
  generatePasswordResetToken,
  hashPasswordResetToken,
} from "@/server/auth/password-reset-token";
import { sendEmail } from "@/server/email/mailer";
import { renderPasswordResetEmail } from "@/server/email/password-reset-email";

/**
 * Password recovery via emailed link. Requests are enumeration-safe: unknown
 * emails and accounts without a password hash are silently ignored. Tokens
 * are stored only as SHA-256 hashes, are single-use, expire after one hour,
 * and a new request invalidates any earlier active token for that account.
 * Resetting a password touches only `passwordHash` and `PasswordResetToken`.
 */

export class PasswordResetError extends Error {
  constructor(
    readonly code: "invalid" | "expired" | "used",
    message: string,
  ) {
    super(message);
    this.name = "PasswordResetError";
  }
}

export type PasswordResetRequestResult = { delivered: boolean };

export async function requestPasswordReset(input: {
  email: string;
  baseUrl: string;
  now?: Date;
}): Promise<PasswordResetRequestResult> {
  const now = input.now ?? new Date();
  const email = input.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true, email: true, name: true, passwordHash: true },
  });

  if (!user?.passwordHash) {
    return { delivered: false };
  }

  const token = generatePasswordResetToken();
  const expiresAt = passwordResetExpiryFrom(now);

  const created = await prisma.$transaction(async (tx) => {
    await tx.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: now },
    });
    return tx.passwordResetToken.create({
      data: { userId: user.id, tokenHash: token.hash, expiresAt },
      select: { id: true },
    });
  });

  const baseUrl = input.baseUrl.replace(/\/+$/, "");
  const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(token.raw)}`;
  const message = renderPasswordResetEmail({ name: user.name, resetUrl });

  try {
    await sendEmail({ to: user.email, ...message });
  } catch (error) {
    await prisma.passwordResetToken
      .update({ where: { id: created.id }, data: { usedAt: now } })
      .catch(() => undefined);
    throw error;
  }

  return { delivered: true };
}

export async function getPasswordResetTokenState(
  rawToken: string,
  now: Date = new Date(),
): Promise<PasswordResetTokenState | "invalid"> {
  if (!isPasswordResetToken(rawToken)) return "invalid";
  const row = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashPasswordResetToken(rawToken) },
    select: { expiresAt: true, usedAt: true },
  });
  if (!row) return "invalid";
  return passwordResetTokenState(row, now);
}

export async function resetPasswordWithToken(input: {
  token: string;
  newPassword: string;
  now?: Date;
}): Promise<void> {
  const now = input.now ?? new Date();
  if (!isPasswordResetToken(input.token)) {
    throw new PasswordResetError(
      "invalid",
      "این لینک بازیابی معتبر نیست. یک لینک تازه درخواست کن.",
    );
  }

  const row = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashPasswordResetToken(input.token) },
    select: {
      id: true,
      userId: true,
      expiresAt: true,
      usedAt: true,
    },
  });

  if (!row) {
    throw new PasswordResetError(
      "invalid",
      "این لینک بازیابی معتبر نیست. یک لینک تازه درخواست کن.",
    );
  }

  const state = passwordResetTokenState(row, now);
  if (state === "used") {
    throw new PasswordResetError(
      "used",
      "این لینک بازیابی قبلاً استفاده شده است. یک لینک تازه درخواست کن.",
    );
  }
  if (state === "expired") {
    throw new PasswordResetError(
      "expired",
      "این لینک بازیابی منقضی شده است. یک لینک تازه درخواست کن.",
    );
  }

  // Hash lazily after cheap token checks so invalid links cannot force bcrypt.
  const passwordHash = await hashPassword(input.newPassword);

  const changed = await prisma.$transaction(async (tx) => {
    const claimed = await tx.passwordResetToken.updateMany({
      where: { id: row.id, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    if (claimed.count !== 1) return false;

    await tx.user.update({
      where: { id: row.userId },
      data: { passwordHash },
    });
    await tx.passwordResetToken.updateMany({
      where: { userId: row.userId, usedAt: null },
      data: { usedAt: now },
    });
    return true;
  });

  if (!changed) {
    throw new PasswordResetError(
      "used",
      "این لینک بازیابی قبلاً استفاده شده است. یک لینک تازه درخواست کن.",
    );
  }
}
