import { NextResponse, type NextRequest } from "next/server";
import {
  buildContentSecurityPolicy,
  CSP_HEADER,
  CSP_NONCE_HEADER,
} from "@/domain/security/csp";

/**
 * Generates a fresh CSP nonce for every document request. Next.js reads the
 * request CSP header, attaches the nonce to its hydration/flight scripts, and
 * the root layout reads `x-nonce` for the pre-paint theme bootstrap.
 */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const contentSecurityPolicy = buildContentSecurityPolicy({
    nonce,
    isDev: process.env.NODE_ENV === "development",
    isProduction: process.env.NODE_ENV === "production",
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(CSP_NONCE_HEADER, nonce);
  requestHeaders.set(CSP_HEADER, contentSecurityPolicy);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set(CSP_HEADER, contentSecurityPolicy);
  return response;
}

export const config = {
  matcher: [
    {
      // Skip prefetches and static assets; HTML documents and server actions
      // still receive a fresh nonce and policy.
      source:
        "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:png|jpe?g|gif|svg|ico|webp|avif|woff2?|ttf|webmanifest|xml|txt)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
