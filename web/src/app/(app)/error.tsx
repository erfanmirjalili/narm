"use client";

import { useEffect } from "react";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[app] unexpected error", error);
  }, [error]);

  return (
    <div className="mx-auto max-w-xl">
      <div className="relative overflow-hidden rounded-[2rem] border border-danger/35 bg-gradient-to-bl from-danger-soft via-surface to-surface p-8 text-center shadow-card sm:p-10">
        <div
          aria-hidden="true"
          className="dot-grid pointer-events-none absolute inset-0 opacity-20"
        />
        <span className="relative mx-auto grid size-14 place-items-center rounded-2xl bg-danger-soft text-2xl ring-1 ring-inset ring-danger/25">
          ⚠️
        </span>
        <h1 className="relative mt-4 text-xl font-black text-danger-ink">
          مشکلی پیش آمد
        </h1>
        <p className="relative mx-auto mt-2 max-w-md text-sm leading-7 text-danger-ink/90">
          این بخش بارگذاری نشد. می‌توانی دوباره تلاش کنی؛ اگر ادامه داشت، صفحه را
          تازه کن.
        </p>
        <button
          type="button"
          onClick={reset}
          className="relative mt-5 rounded-2xl bg-danger px-5 py-2.5 text-sm font-black text-on-danger shadow-sm transition hover:-translate-y-0.5 hover:brightness-105"
        >
          تلاش دوباره
        </button>
      </div>
    </div>
  );
}
