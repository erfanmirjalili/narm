import { describe, expect, it } from "vitest";
import {
  PASSWORD_RESET_TTL_MINUTES,
  isPasswordResetToken,
  passwordResetExpiryFrom,
  passwordResetTokenState,
} from "./password-reset";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
} from "@/domain/validation/auth";

describe("password reset domain", () => {
  it("accepts only 43-character base64url tokens", () => {
    const valid = "a".repeat(43);
    expect(isPasswordResetToken(valid)).toBe(true);
    expect(isPasswordResetToken("a".repeat(42))).toBe(false);
    expect(isPasswordResetToken("a".repeat(44))).toBe(false);
    expect(isPasswordResetToken(`${"a".repeat(42)}!`)).toBe(false);
    expect(isPasswordResetToken("")).toBe(false);
  });

  it("expires exactly one hour after the request", () => {
    const now = new Date("2026-12-22T10:00:00.000Z");
    expect(passwordResetExpiryFrom(now).toISOString()).toBe(
      new Date(now.getTime() + PASSWORD_RESET_TTL_MINUTES * 60_000).toISOString(),
    );
    expect(PASSWORD_RESET_TTL_MINUTES).toBe(60);
  });

  it("marks used tokens before expiry checks and rejects expired ones", () => {
    const now = new Date("2026-12-22T10:00:00.000Z");
    const future = new Date(now.getTime() + 60_000);
    const past = new Date(now.getTime() - 1000);

    expect(passwordResetTokenState({ expiresAt: future, usedAt: null }, now)).toBe(
      "valid",
    );
    expect(passwordResetTokenState({ expiresAt: past, usedAt: null }, now)).toBe(
      "expired",
    );
    expect(
      passwordResetTokenState({ expiresAt: future, usedAt: past }, now),
    ).toBe("used");
    expect(
      passwordResetTokenState(
        { expiresAt: now, usedAt: null },
        now,
      ),
    ).toBe("expired");
  });

  it("validates and normalises forgot/reset password input", () => {
    expect(
      forgotPasswordSchema.parse({ email: "  User@NARM.dev " }).email,
    ).toBe("user@narm.dev");
    expect(forgotPasswordSchema.safeParse({ email: "not-email" }).success).toBe(
      false,
    );

    const token = "A".repeat(43);
    const parsed = resetPasswordSchema.safeParse({
      token,
      password: "new-password-1405",
      confirmPassword: "new-password-1405",
    });
    expect(parsed.success).toBe(true);

    expect(
      resetPasswordSchema.safeParse({
        token: "short",
        password: "new-password-1405",
        confirmPassword: "new-password-1405",
      }).success,
    ).toBe(false);
    expect(
      resetPasswordSchema.safeParse({
        token,
        password: "short",
        confirmPassword: "short",
      }).success,
    ).toBe(false);
    const mismatch = resetPasswordSchema.safeParse({
      token,
      password: "new-password-1405",
      confirmPassword: "different-1405",
    });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(mismatch.error.issues[0]?.message).toBe(
        "تکرار رمز جدید با رمز یکسان نیست.",
      );
    }
  });
});
