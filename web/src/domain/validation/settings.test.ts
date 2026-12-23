import { describe, expect, it } from "vitest";
import { changePasswordSchema, settingsSchema } from "./settings";

const valid = {
  name: "  نگار  ",
  avatar: "boy",
  timeZone: "America/Los_Angeles",
  soundEnabled: false,
  petMuted: true,
  quietHoursStart: "21",
  quietHoursEnd: "7",
  studyReminderEnabled: true,
  studyReminderHour: "20",
};

describe("settingsSchema", () => {
  it("trims the name and coerces the quiet-hour and reminder strings", () => {
    const parsed = settingsSchema.parse(valid);

    expect(parsed).toEqual({
      name: "نگار",
      avatar: "boy",
      timeZone: "America/Los_Angeles",
      soundEnabled: false,
      petMuted: true,
      quietHoursStart: 21,
      quietHoursEnd: 7,
      studyReminderEnabled: true,
      studyReminderHour: 20,
    });
  });

  it("rejects names shorter than 2 or longer than 40 characters", () => {
    expect(settingsSchema.safeParse({ ...valid, name: "x" }).success).toBe(false);
    expect(
      settingsSchema.safeParse({ ...valid, name: "x".repeat(41) }).success,
    ).toBe(false);
  });

  it("rejects an avatar outside the fixed allow-list", () => {
    expect(settingsSchema.safeParse({ ...valid, avatar: "dragon" }).success).toBe(
      false,
    );
  });

  it("rejects an unsupported or malformed timezone", () => {
    expect(
      settingsSchema.safeParse({ ...valid, timeZone: "Mars/Olympus" }).success,
    ).toBe(false);
    expect(settingsSchema.safeParse({ ...valid, timeZone: "" }).success).toBe(false);
  });

  it("rejects equal quiet-hour bounds", () => {
    const result = settingsSchema.safeParse({
      ...valid,
      quietHoursStart: "8",
      quietHoursEnd: "8",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["quietHoursEnd"]);
    }
  });

  it.each(["24", "-1", "7.5", "abc"])(
    "rejects an out-of-range quiet hour (%s)",
    (hour) => {
      expect(
        settingsSchema.safeParse({ ...valid, quietHoursEnd: hour }).success,
      ).toBe(false);
    },
  );

  it("rejects an out-of-range reminder hour", () => {
    expect(
      settingsSchema.safeParse({ ...valid, studyReminderHour: "24" }).success,
    ).toBe(false);
    expect(
      settingsSchema.safeParse({ ...valid, studyReminderHour: "-1" }).success,
    ).toBe(false);
  });

  it("refuses an enabled reminder inside quiet hours, but allows a disabled one", () => {
    const conflict = settingsSchema.safeParse({
      ...valid,
      studyReminderEnabled: true,
      studyReminderHour: "23",
    });
    expect(conflict.success).toBe(false);
    if (!conflict.success) {
      expect(conflict.error.issues[0]?.path).toEqual(["studyReminderHour"]);
    }

    expect(
      settingsSchema.safeParse({
        ...valid,
        studyReminderEnabled: false,
        studyReminderHour: "23",
      }).success,
    ).toBe(true);
  });
});

const passwordInput = {
  currentPassword: "old-password-1405",
  newPassword: "new-password-1405",
  confirmPassword: "new-password-1405",
};

describe("changePasswordSchema", () => {
  it("accepts a matching new password within bounds", () => {
    expect(changePasswordSchema.safeParse(passwordInput).success).toBe(true);
  });

  it("rejects a short new password", () => {
    const result = changePasswordSchema.safeParse({
      ...passwordInput,
      newPassword: "short",
      confirmPassword: "short",
    });
    expect(result.success).toBe(false);
  });

  it("rejects mismatched confirmation", () => {
    const result = changePasswordSchema.safeParse({
      ...passwordInput,
      confirmPassword: "another-password-1405",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["confirmPassword"]);
    }
  });

  it("rejects reusing the current password", () => {
    const result = changePasswordSchema.safeParse({
      ...passwordInput,
      newPassword: passwordInput.currentPassword,
      confirmPassword: passwordInput.currentPassword,
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(["newPassword"]);
    }
  });
});
