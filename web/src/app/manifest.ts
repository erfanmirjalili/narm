import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "نارم | یادگیری بازی‌وار طراحی سیستم",
    short_name: "نارم",
    description:
      "اپلیکیشن یادگیری بازی‌وار طراحی سیستم با درس‌های کوتاه، کوییز، XP، استریک و Study Pet.",
    lang: "fa",
    dir: "rtl",
    start_url: "/dashboard",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#070b18",
    theme_color: "#070b18",
    categories: ["education", "productivity"],
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
