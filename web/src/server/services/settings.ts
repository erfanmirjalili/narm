import "server-only";
import { prisma } from "@/lib/prisma";
import { avatarFor, type AvatarKey } from "@/domain/settings/options";
import type { SettingsInput } from "@/domain/validation/settings";

/**
 * Profile and preference persistence for S4-C.
 *
 * `User` keeps identity/timezone/avatar; `UserSetting` keeps pet-only
 * preferences. Saving is one transaction so a partial form can never leave the
 * two rows out of sync.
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
};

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
  };

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: {
        name: input.name,
        avatar: input.avatar,
        timeZone: input.timeZone,
      },
    }),
    prisma.userSetting.upsert({
      where: { userId },
      create: { userId, ...preferences },
      update: preferences,
    }),
  ]);
}
