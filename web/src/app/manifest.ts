import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "نارم | یادگیری بازی‌وار طراحی سیستم",
    short_name: "نارم",
    description:
      "یادگیری کوتاه و بازی‌وار طراحی سیستم با درس، کوییز، XP، استریک، کوئست و Study Pet.",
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
    shortcuts: [
      {
        name: "آرنای نارم",
        short_name: "آرنا",
        description: "بحران طراحی سیستم را بدون ثبت‌نام مدیریت کن",
        url: "/arena",
      },
      {
        name: "پیشرفت من",
        short_name: "داشبورد",
        description: "قدم بعدی و پیشرفت هفته را ببین",
        url: "/dashboard",
      },
      {
        name: "مرور اشتباه‌ها",
        short_name: "مرور",
        description: "اشتباه‌های اخیر را دوباره تمرین کن",
        url: "/review",
      },
    ],
  };
}
