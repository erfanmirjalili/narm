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

/**
 * Best-effort client address. Deployments must ensure the proxy sets
 * `x-forwarded-for`/`x-real-ip` to a trusted value; see docs/architecture.md.
 */
export async function clientAddress(): Promise<string> {
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get("x-forwarded-for");
  return (
    forwarded?.split(",")[0]?.trim() ||
    requestHeaders.get("x-real-ip") ||
    "local"
  );
}

export async function loginThrottleKey(email: string): Promise<string> {
  const ip = await clientAddress();
  return `${email.trim().toLowerCase()}|${ip}`;
}
