"use client";

import { useEffect } from "react";

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[root] unexpected error", error);
  }, [error]);

  return (
    <main className="mx-auto grid min-h-screen w-full max-w-2xl place-items-center px-4 py-16">
      <div className="w-full rounded-3xl border border-rose-200 bg-rose-50 p-8 text-center">
        <p className="text-5xl" aria-hidden>
          ⚠️
        </p>
        <h1 className="mt-5 text-xl font-bold text-rose-900">مشکلی پیش آمد</h1>
        <p className="mt-3 text-sm leading-7 text-rose-800">
          این صفحه بارگذاری نشد. دوباره تلاش کن؛ اگر ادامه داشت، اتصال شبکه یا وضعیت
          سرور را بررسی کن.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-500"
        >
          تلاش دوباره
        </button>
      </div>
    </main>
  );
}
