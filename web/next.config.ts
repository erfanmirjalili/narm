import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

// Absolute URLs (Open Graph cards, public share links, auth callbacks) must be
// built from a configured origin. Failing the production build when it is
// missing prevents shipping a deployment that would fall back to the spoofable
// request Host header. Local dev and the test mocks keep working without it.
if (isProduction) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  let validAppUrl = false;
  try {
    const parsed = new URL(appUrl ?? "");
    validAppUrl = parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    validAppUrl = false;
  }
  if (!validAppUrl) {
    throw new Error(
      "NEXT_PUBLIC_APP_URL must be set to an absolute http(s) URL for production builds (for example https://narm.example).",
    );
  }
}

// The nonce-based Content Security Policy is generated per request in
// `src/proxy.ts`; the remaining baseline headers apply to every path,
// including API routes and static assets.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
];

if (process.env.NODE_ENV === "production") {
  securityHeaders.push({
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  });
}

const nextConfig: NextConfig = {
  // Baseline browser hardening; see `docs/architecture.md` for the strict-CSP
  // follow-up. Applied to every path including API and static assets.
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  // Cache Components / PPR stays off during Sprint 1: every page is
  // session-dependent, and `cookies()` inside a prerendered shell adds
  // Suspense boundaries and subtle auth bugs we do not need yet.
  // Revisit in Sprint 4 (see docs/decisions.md, ADR-011).
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
