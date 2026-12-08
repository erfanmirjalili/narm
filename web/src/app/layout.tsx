import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "نارم | یادگیری بازی‌وار طراحی سیستم",
  description:
    "اپلیکیشن یادگیری بازی‌وار با XP، استریک، کوئست و پت — پروژهٔ درس تحلیل و طراحی سیستم‌ها",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fa" dir="rtl">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
