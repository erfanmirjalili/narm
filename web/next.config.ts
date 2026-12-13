import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// CSP without per-request nonces (Next.js docs, "Without Nonces"). All pages are
// dynamically rendered already, but the root layout also renders the static
// 404 shell, so a nonce-based policy would force every route dynamic just for
// this header. `'unsafe-inline'` keeps Next's hydration and the pre-paint theme
// script working; the policy still blocks foreign script origins, framing,
// plugins and `<base>` hijacking. A nonce or SRI rollout is the next step.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  isDev ? "connect-src 'self' ws: wss:" : "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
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
  // The floating corner pet lives at the bottom-left; move the dev-only
  // Next.js indicator to the other corner so they never overlap.
  devIndicators: {
    position: "bottom-right",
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
