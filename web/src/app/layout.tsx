import type { Metadata, Viewport } from "next";
import { THEME_SCRIPT } from "@/domain/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: "نارم | یادگیری بازی‌وار طراحی سیستم",
  description:
    "اپلیکیشن یادگیری بازی‌وار با XP، استریک، کوئست و پت — پروژهٔ درس تحلیل و طراحی سیستم‌ها",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f2ec" },
    { media: "(prefers-color-scheme: dark)", color: "#070b18" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head>
        {/* Applies the saved theme before first paint (no white flash). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
