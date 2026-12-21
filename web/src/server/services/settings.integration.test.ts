import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import type { SettingsInput } from "@/domain/validation/settings";
import { hashPassword, verifyPassword } from "@/server/auth/password";
import {
  changeUserPassword,
  getUserSettings,
  saveUserSettings,
} from "./settings";

/**
 * S4-C profile persistence against PostgreSQL: defaults for users without a
 * settings row, a transactional upsert that cannot duplicate `UserSetting`, and
 * cascade cleanup when the account is deleted.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const ids = { user: "", cleanUser: "" };

function input(overrides: Partial<SettingsInput> = {}): SettingsInput {
  return {
    name: "نگار تست",
    avatar: "girl",
    timeZone: "America/Los_Angeles",
    soundEnabled: false,
    petMuted: true,
    quietHoursStart: 21,
    quietHoursEnd: 7,
    ...overrides,
  };
}

describe.skipIf(!hasDatabase)("user settings (integration)", () => {
  beforeAll(async () => {
    if (!hasDatabase) return;

    const [user, cleanUser] = await Promise.all([
      prisma.user.create({
        data: { email: `settings-${suffix}@narm.test`, name: "قدیمی" },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: `settings-clean-${suffix}@narm.test` },
        select: { id: true },
      }),
    ]);
    ids.user = user.id;
    ids.cleanUser = cleanUser.id;
  });

  afterAll(async () => {
    if (!hasDatabase) return;

    await prisma.user.deleteMany({
      where: { email: { contains: suffix } },
    });
  });

  it("falls back to documented defaults when no settings row exists", async () => {
    const view = await getUserSettings(ids.cleanUser);

    expect(view).toMatchObject({
      name: "",
      avatar: "boy",
      timeZone: "Asia/Tehran",
      soundEnabled: true,
      petMuted: false,
      quietHoursStart: 22,
      quietHoursEnd: 8,
    });
    await expect(
      prisma.userSetting.findUnique({ where: { userId: ids.cleanUser } }),
    ).resolves.toBeNull();
  });

  it("returns null for a missing account", async () => {
    await expect(getUserSettings(`missing-${suffix}`)).resolves.toBeNull();
  });

  it("saves profile and preferences in one transaction", async () => {
    await saveUserSettings(ids.user, input());

    const view = await getUserSettings(ids.user);
    expect(view).toMatchObject({
      name: "نگار تست",
      avatar: "girl",
      timeZone: "America/Los_Angeles",
      soundEnabled: false,
      petMuted: true,
      quietHoursStart: 21,
      quietHoursEnd: 7,
    });

    const user = await prisma.user.findUniqueOrThrow({
      where: { id: ids.user },
      select: { name: true, avatar: true, timeZone: true },
    });
    expect(user).toEqual({
      name: "نگار تست",
      avatar: "girl",
      timeZone: "America/Los_Angeles",
    });
  });

  it("upserts instead of duplicating the one-to-one settings row", async () => {
    await saveUserSettings(
      ids.user,
      input({ name: "نگار دوم", timeZone: "UTC", soundEnabled: true }),
    );

    expect(
      await prisma.userSetting.count({ where: { userId: ids.user } }),
    ).toBe(1);

    const view = await getUserSettings(ids.user);
    expect(view).toMatchObject({
      name: "نگار دوم",
      timeZone: "UTC",
      soundEnabled: true,
      petMuted: true,
      quietHoursStart: 21,
      quietHoursEnd: 7,
    });
  });

  it("deletes the settings row with the account", async () => {
    await saveUserSettings(ids.cleanUser, input());

    await prisma.user.delete({ where: { id: ids.cleanUser } });

    await expect(
      prisma.userSetting.findUnique({ where: { userId: ids.cleanUser } }),
    ).resolves.toBeNull();
  });

  it("changes the password only after verifying the current one", async () => {
    const user = await prisma.user.create({
      data: {
        email: `settings-password-${suffix}@narm.test`,
        passwordHash: await hashPassword("old-password-1405"),
      },
      select: { id: true },
    });

    await expect(
      changeUserPassword({
        userId: user.id,
        currentPassword: "wrong-password-1405",
        newPassword: "new-password-1405",
      }),
    ).rejects.toMatchObject({ code: "invalid", message: "رمز فعلی درست نیست." });

    const unchanged = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { passwordHash: true },
    });
    expect(await verifyPassword("old-password-1405", unchanged.passwordHash!)).toBe(
      true,
    );

    await changeUserPassword({
      userId: user.id,
      currentPassword: "old-password-1405",
      newPassword: "new-password-1405",
    });

    const changed = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { passwordHash: true },
    });
    expect(await verifyPassword("new-password-1405", changed.passwordHash!)).toBe(
      true,
    );
    expect(await verifyPassword("old-password-1405", changed.passwordHash!)).toBe(
      false,
    );
  });

  it("rejects password changes for accounts without a credentials hash", async () => {
    await expect(
      changeUserPassword({
        userId: ids.user,
        currentPassword: "old-password-1405",
        newPassword: "new-password-1405",
      }),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});
