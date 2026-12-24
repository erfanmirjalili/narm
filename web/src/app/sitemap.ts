import type { MetadataRoute } from "next";
import { PUBLIC_ARENA_SCENARIOS } from "@/domain/arena/catalog";

function siteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      // Fall through to the local default.
    }
  }
  return "http://localhost:3000";
}

/**
 * Public routes only. Authenticated learning pages are intentionally excluded:
 * they redirect guests to login, so indexing them adds no value.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteOrigin();
  const now = new Date();
  const staticPaths: { path: string; priority: number }[] = [
    { path: "/", priority: 1 },
    { path: "/arena", priority: 0.9 },
    { path: "/help", priority: 0.4 },
    { path: "/privacy", priority: 0.2 },
    { path: "/contact", priority: 0.2 },
  ];
  return [
    ...staticPaths.map(({ path, priority }) => ({
      url: `${origin}${path}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority,
    })),
    ...PUBLIC_ARENA_SCENARIOS.map((scenario) => ({
      url: `${origin}/arena/${scenario.slug}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}
