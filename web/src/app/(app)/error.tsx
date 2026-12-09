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
    <div className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
      <h1 className="text-lg font-bold text-rose-900">مشکلی پیش آمد</h1>
      <p className="mt-2 text-sm leading-7 text-rose-800">
        این بخش بارگذاری نشد. می‌توانی دوباره تلاش کنی؛ اگر ادامه داشت، صفحه را
        تازه کن.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-5 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-500"
      >
        تلاش دوباره
      </button>
    </div>
  );
}
