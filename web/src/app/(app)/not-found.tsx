import Link from "next/link";

export default function AppNotFound() {
  return (
    <div className="mx-auto max-w-lg">
      <div className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-8 text-center shadow-card sm:p-10">
        <div
          aria-hidden="true"
          className="arcade-grid pointer-events-none absolute inset-0 opacity-25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-16 -top-20 size-48 rounded-full bg-brand/15 blur-3xl"
        />
        <span className="relative mx-auto grid size-16 place-items-center rounded-2xl bg-brand-soft text-3xl ring-1 ring-inset ring-brand/25">
          🧭
        </span>
        <h1 className="relative mt-4 text-xl font-black text-ink">
          این صفحه پیدا نشد
        </h1>
        <p className="relative mx-auto mt-2 max-w-sm text-sm leading-7 text-muted">
          ممکن است دوره یا درس حذف شده باشد، یا نشانی را اشتباه وارد کرده باشی.
        </p>
        <Link
          href="/courses"
          className="relative mt-6 inline-flex items-center gap-2 rounded-2xl bg-brand px-5 py-2.5 text-sm font-black text-on-brand shadow-sm transition hover:bg-brand-strong"
        >
          بازگشت به دوره‌ها
          <span aria-hidden="true">←</span>
        </Link>
      </div>
    </div>
  );
}
