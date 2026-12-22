import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { PASSWORD_RESET_TOKEN_BYTES } from "@/domain/auth/password-reset";

/** Creates the raw emailed token and the hash that is safe to store. */
export function generatePasswordResetToken(): {
  raw: string;
  hash: string;
} {
  const raw = randomBytes(PASSWORD_RESET_TOKEN_BYTES).toString("base64url");
  return { raw, hash: hashPasswordResetToken(raw) };
}

export function hashPasswordResetToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}
