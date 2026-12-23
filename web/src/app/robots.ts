import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/arena", "/help", "/privacy", "/contact"],
      disallow: [
        "/api/",
        "/dashboard",
        "/courses",
        "/search",
        "/review",
        "/notebook",
        "/cases",
        "/mastery",
        "/insights",
        "/portfolio",
        "/calibration",
        "/leaderboard",
        "/friends",
        "/pet",
        "/settings",
        "/placement",
        "/teacher",
        "/admin",
        "/r/",
        "/invite/",
        "/reminders/",
      ],
    },
  };
}
