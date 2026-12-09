import Link from "next/link";

export default function RootNotFound() {
  return (
    <main className="mx-auto grid min-h-screen w-full max-w-2xl place-items-center px-4 py-16">
      <div className="w-full rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-6xl" aria-hidden>
          🧭
        </p>
        <h1 className="mt-5 text-2xl font-bold text-slate-900">این صفحه پیدا نشد</h1>
        <p className="mt-3 text-sm leading-7 text-slate-500">
          نشانی را اشتباه وارد کرده‌ای یا این صفحه حذف شده است. از خانه شروع کن؛
          مسیر یادگیری همان‌جاست.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href="/"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
          >
            صفحهٔ اصلی
          </Link>
          <Link
            href="/courses"
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            دوره‌ها
          </Link>
        </div>
      </div>
    </main>
  );
}
