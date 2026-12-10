import { headers } from "next/headers";
import { createThrottleStore } from "@/domain/throttle";

/**
 * One process-wide store for failed logins.
 *
 * The key combines the normalised email with the client IP so an attacker
 * cannot lock out a victim by hammering their email from elsewhere. On a
 * multi-instance deployment this belongs in Redis; see docs/architecture.md.
 */
export const loginThrottle = createThrottleStore();

export async function loginThrottleKey(email: string): Promise<string> {
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get("x-forwarded-for");
  const ip =
    forwarded?.split(",")[0]?.trim() ||
    requestHeaders.get("x-real-ip") ||
    "local";

  return `${email.trim().toLowerCase()}|${ip}`;
}
