import Link from "next/link";
import { ThemeSwitcher } from "@/components/theme-switcher";

export default function RootNotFound() {
  return (
    <main className="relative mx-auto grid min-h-screen w-full max-w-2xl place-items-center px-4 py-16">
      <div className="absolute end-4 top-4">
        <ThemeSwitcher />
      </div>
      <div className="relative w-full overflow-hidden rounded-[2rem] border border-line bg-surface p-8 text-center shadow-pop sm:p-10">
        <div
          aria-hidden="true"
          className="arcade-grid pointer-events-none absolute inset-0 opacity-25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-20 -top-24 size-56 rounded-full bg-brand/15 blur-3xl"
        />
        <span className="relative mx-auto grid size-20 place-items-center rounded-3xl bg-brand-soft text-4xl ring-1 ring-inset ring-brand/25">
          🧭
        </span>
        <h1 className="relative mt-5 text-2xl font-black text-ink">
          این صفحه پیدا نشد
        </h1>
        <p className="relative mx-auto mt-3 max-w-md text-sm leading-7 text-muted">
          نشانی را اشتباه وارد کرده‌ای یا این صفحه حذف شده است. از خانه شروع کن؛
          مسیر یادگیری همان‌جاست.
        </p>
        <div className="relative mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="rounded-2xl bg-brand px-5 py-2.5 text-sm font-black text-on-brand shadow-sm transition hover:bg-brand-strong"
          >
            صفحهٔ اصلی
          </Link>
          <Link
            href="/courses"
            className="rounded-2xl border border-line bg-surface-2/50 px-5 py-2.5 text-sm font-bold text-ink-soft transition hover:border-brand/35 hover:bg-brand-soft hover:text-brand-ink"
          >
            دوره‌ها
          </Link>
        </div>
      </div>
    </main>
  );
}
