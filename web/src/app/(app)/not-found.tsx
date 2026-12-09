import Link from "next/link";

export default function AppNotFound() {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center">
      <p className="text-5xl" aria-hidden>
        🧭
      </p>
      <h1 className="mt-4 text-xl font-bold text-slate-900">این صفحه پیدا نشد</h1>
      <p className="mt-2 text-sm leading-7 text-slate-500">
        ممکن است دوره یا درس حذف شده باشد، یا نشانی را اشتباه وارد کرده باشی.
      </p>
      <Link
        href="/courses"
        className="mt-6 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
      >
        بازگشت به دوره‌ها
      </Link>
    </div>
  );
}
