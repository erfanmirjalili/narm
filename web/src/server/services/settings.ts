import "server-only";
import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { avatarFor, type AvatarKey } from "@/domain/settings/options";
import type { SettingsInput } from "@/domain/validation/settings";
import { hashPassword, verifyPassword } from "@/server/auth/password";

/**
 * Profile and preference persistence for S4-C.
 *
 * `User` keeps identity/timezone/avatar; `UserSetting` keeps presentation and
 * reminder preferences. Saving is one transaction so a partial form can never
 * leave the two rows out of sync.
 */

export type UserSettingsView = {
  name: string;
  email: string;
  avatar: AvatarKey;
  timeZone: string;
  soundEnabled: boolean;
  petMuted: boolean;
  quietHoursStart: number;
  quietHoursEnd: number;
  studyReminderEnabled: boolean;
  studyReminderHour: number;
};

function generateReminderUnsubscribeToken(): string {
  return randomBytes(32).toString("base64url");
}

export async function getUserSettings(
  userId: string,
): Promise<UserSettingsView | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      email: true,
      avatar: true,
      timeZone: true,
      settings: {
        select: {
          soundEnabled: true,
          petMuted: true,
          quietHoursStart: true,
          quietHoursEnd: true,
          studyReminderEnabled: true,
          studyReminderHour: true,
        },
      },
    },
  });

  if (!user) return null;

  return {
    name: user.name ?? "",
    email: user.email,
    avatar: avatarFor(user.avatar).key,
    timeZone: user.timeZone,
    soundEnabled: user.settings?.soundEnabled ?? true,
    petMuted: user.settings?.petMuted ?? false,
    quietHoursStart: user.settings?.quietHoursStart ?? 22,
    quietHoursEnd: user.settings?.quietHoursEnd ?? 8,
    studyReminderEnabled: user.settings?.studyReminderEnabled ?? false,
    studyReminderHour: user.settings?.studyReminderHour ?? 20,
  };
}

export async function saveUserSettings(
  userId: string,
  input: SettingsInput,
): Promise<void> {
  const preferences = {
    soundEnabled: input.soundEnabled,
    petMuted: input.petMuted,
    quietHoursStart: input.quietHoursStart,
    quietHoursEnd: input.quietHoursEnd,
    studyReminderEnabled: input.studyReminderEnabled,
    studyReminderHour: input.studyReminderHour,
  };

  await prisma.$transaction(async (tx) => {
    const existing = await tx.userSetting.findUnique({
      where: { userId },
      select: { reminderUnsubscribeToken: true },
    });
    const reminderUnsubscribeToken = input.studyReminderEnabled
      ? (existing?.reminderUnsubscribeToken ??
        generateReminderUnsubscribeToken())
      : null;

    await tx.user.update({
      where: { id: userId },
      data: {
        name: input.name,
        avatar: input.avatar,
        timeZone: input.timeZone,
      },
    });
    await tx.userSetting.upsert({
      where: { userId },
      create: { userId, ...preferences, reminderUnsubscribeToken },
      update: { ...preferences, reminderUnsubscribeToken },
    });
  });
}

export class PasswordChangeError extends Error {
  constructor(
    readonly code: "not_found" | "invalid",
    message: string,
  ) {
    super(message);
    this.name = "PasswordChangeError";
  }
}

/**
 * Changes a credentials account's password after verifying the current one.
 * The session stays valid until it expires; hashing uses the shared bcrypt
 * helper so password policy stays in one place.
 */
export async function changeUserPassword(input: {
  userId: string;
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: input.userId },
    select: { passwordHash: true },
  });

  if (!user?.passwordHash) {
    throw new PasswordChangeError(
      "not_found",
      "این حساب رمز عبور قابل تغییر ندارد.",
    );
  }

  const currentValid = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!currentValid) {
    throw new PasswordChangeError("invalid", "رمز فعلی درست نیست.");
  }

  if (await verifyPassword(input.newPassword, user.passwordHash)) {
    throw new PasswordChangeError(
      "invalid",
      "رمز جدید نباید با رمز فعلی یکی باشد.",
    );
  }

  const passwordHash = await hashPassword(input.newPassword);
  await prisma.user.update({
    where: { id: input.userId },
    data: { passwordHash },
  });
}
