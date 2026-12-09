import Link from "next/link";

export default function AppNotFound() {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-line bg-surface p-8 text-center shadow-card">
      <p className="text-5xl" aria-hidden>
        🧭
      </p>
      <h1 className="mt-4 text-xl font-bold text-ink">این صفحه پیدا نشد</h1>
      <p className="mt-2 text-sm leading-7 text-muted">
        ممکن است دوره یا درس حذف شده باشد، یا نشانی را اشتباه وارد کرده باشی.
      </p>
      <Link
        href="/courses"
        className="mt-6 inline-block rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand-strong"
      >
        بازگشت به دوره‌ها
      </Link>
    </div>
  );
}
