import Link from "next/link";
import { ThemeSwitcher } from "@/components/theme-switcher";

export default function RootNotFound() {
  return (
    <main className="relative mx-auto grid min-h-screen w-full max-w-2xl place-items-center px-4 py-16">
      <div className="absolute end-4 top-4">
        <ThemeSwitcher />
      </div>
      <div className="w-full rounded-3xl border border-line bg-surface p-8 text-center shadow-card">
        <p className="text-6xl" aria-hidden>
          🧭
        </p>
        <h1 className="mt-5 text-2xl font-bold text-ink">این صفحه پیدا نشد</h1>
        <p className="mt-3 text-sm leading-7 text-muted">
          نشانی را اشتباه وارد کرده‌ای یا این صفحه حذف شده است. از خانه شروع کن؛
          مسیر یادگیری همان‌جاست.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand-strong"
          >
            صفحهٔ اصلی
          </Link>
          <Link
            href="/courses"
            className="rounded-xl border border-line px-5 py-2.5 text-sm font-semibold text-ink-soft transition hover:bg-surface-2 hover:text-ink"
          >
            دوره‌ها
          </Link>
        </div>
      </div>
    </main>
  );
}
