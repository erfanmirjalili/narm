/**
 * Password reset domain rules (pure). The emailed token is 32 random bytes in
 * base64url form; only its SHA-256 hash is stored, it expires after one hour
 * and can be used once. Requesting a reset never reveals whether the email
 * exists.
 */

export const PASSWORD_RESET_TTL_MINUTES = 60;
export const PASSWORD_RESET_TOKEN_BYTES = 32;
/** 32 bytes encode to 43 base64url characters without padding. */
export const PASSWORD_RESET_TOKEN_LENGTH = 43;

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const PASSWORD_RESET_REQUEST_SUCCESS =
  "اگر این ایمیل در نارم ثبت شده باشد، لینک بازیابی رمز برایت ارسال می‌شود. صندوق ورودی و هرزنامه را بررسی کن.";

export const PASSWORD_RESET_RATE_LIMIT_ERROR =
  "درخواست‌های زیادی ثبت شده است. کمی بعد دوباره تلاش کن.";

export type PasswordResetTokenState = "valid" | "expired" | "used";

/** Cheap format check before touching the database. */
export function isPasswordResetToken(value: string): boolean {
  return (
    value.length === PASSWORD_RESET_TOKEN_LENGTH && TOKEN_PATTERN.test(value)
  );
}

export function passwordResetExpiryFrom(now: Date): Date {
  return new Date(now.getTime() + PASSWORD_RESET_TTL_MINUTES * 60 * 1000);
}

export function passwordResetTokenState(
  token: { expiresAt: Date; usedAt: Date | null },
  now: Date = new Date(),
): PasswordResetTokenState {
  if (token.usedAt !== null) return "used";
  if (token.expiresAt.getTime() <= now.getTime()) return "expired";
  return "valid";
}
