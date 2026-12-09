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
    <div className="mx-auto max-w-xl rounded-2xl border border-danger/40 bg-danger-soft p-8 text-center">
      <h1 className="text-lg font-bold text-danger-ink">مشکلی پیش آمد</h1>
      <p className="mt-2 text-sm leading-7 text-danger-ink/90">
        این بخش بارگذاری نشد. می‌توانی دوباره تلاش کنی؛ اگر ادامه داشت، صفحه را
        تازه کن.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-5 rounded-xl bg-danger px-5 py-2.5 text-sm font-semibold text-on-danger transition hover:opacity-90"
      >
        تلاش دوباره
      </button>
    </div>
  );
}
