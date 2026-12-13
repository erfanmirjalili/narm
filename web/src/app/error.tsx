"use client";

import { useEffect } from "react";
import { ThemeSwitcher } from "@/components/theme-switcher";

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
    <main className="relative mx-auto grid min-h-screen w-full max-w-2xl place-items-center px-4 py-16">
      <div className="absolute end-4 top-4">
        <ThemeSwitcher />
      </div>
      <div className="w-full rounded-3xl border border-danger/40 bg-danger-soft p-8 text-center">
        <p className="text-5xl" aria-hidden>
          ⚠️
        </p>
        <h1 className="mt-5 text-xl font-bold text-danger-ink">مشکلی پیش آمد</h1>
        <p className="mt-3 text-sm leading-7 text-danger-ink/90">
          این صفحه بارگذاری نشد. دوباره تلاش کن؛ اگر ادامه داشت، اتصال شبکه یا وضعیت
          سرور را بررسی کن.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-xl bg-danger px-5 py-2.5 text-sm font-semibold text-on-danger transition hover:opacity-90"
        >
          تلاش دوباره
        </button>
      </div>
    </main>
  );
}
