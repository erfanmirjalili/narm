import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { headers } from "next/headers";
import { THEME_SCRIPT } from "@/domain/theme";
import "./globals.css";

const vazirmatn = localFont({
  src: [
    {
      path: "../assets/fonts/Vazirmatn-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../assets/fonts/Vazirmatn-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-vazirmatn",
  display: "swap",
  fallback: ["Segoe UI", "Tahoma", "system-ui", "sans-serif"],
});

export const metadata: Metadata = {
  applicationName: "نارم",
  title: "نارم | یادگیری بازی‌وار طراحی سیستم",
  description:
    "اپلیکیشن یادگیری بازی‌وار با XP، استریک، کوئست و پت — پروژهٔ درس تحلیل و طراحی سیستم‌ها",
  appleWebApp: {
    capable: true,
    title: "نارم",
    statusBarStyle: "black-translucent",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f2ec" },
    { media: "(prefers-color-scheme: dark)", color: "#070b18" },
  ],
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html
      lang="fa"
      dir="rtl"
      suppressHydrationWarning
      className={vazirmatn.variable}
    >
      <head>
        {/* Applies the saved theme before first paint (no white flash). */}
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }}
        />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
