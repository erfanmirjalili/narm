import type { NextConfig } from "next";

const nextConfig: NextConfig = {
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
