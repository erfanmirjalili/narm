import "server-only";
import { headers } from "next/headers";

/**
 * Canonical public origin for absolute URLs (Open Graph images, share links).
 *
 * Production builds require `NEXT_PUBLIC_APP_URL` (enforced in `next.config.ts`),
 * so request headers are only a local-development fallback here. Request
 * headers are spoofable behind a proxy and must never be trusted in production.
 */
export function configuredAppUrl(): string | null {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!configured) return null;
  try {
    const url = new URL(configured);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return configured.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

export async function requestBaseUrl(): Promise<string> {
  const configured = configuredAppUrl();
  if (configured) return configured;

  if (process.env.NODE_ENV === "production") {
    // `next.config.ts` rejects production builds without NEXT_PUBLIC_APP_URL;
    // reaching this point means the deployment is misconfigured. Fail loudly
    // instead of emitting share/OG URLs built from a spoofable Host header.
    throw new Error(
      "NEXT_PUBLIC_APP_URL is required in production to build absolute URLs.",
    );
  }

  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-forwarded-host") ??
    requestHeaders.get("host") ??
    "localhost:3000";
  const forwardedProto = requestHeaders.get("x-forwarded-proto");
  const proto =
    forwardedProto ??
    (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}
