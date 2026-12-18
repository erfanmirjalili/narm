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
      <div className="relative w-full overflow-hidden rounded-[2rem] border border-danger/35 bg-gradient-to-bl from-danger-soft via-surface to-surface p-8 text-center shadow-pop sm:p-10">
        <div
          aria-hidden="true"
          className="dot-grid pointer-events-none absolute inset-0 opacity-20"
        />
        <span className="relative mx-auto grid size-16 place-items-center rounded-2xl bg-danger-soft text-3xl ring-1 ring-inset ring-danger/25">
          ⚠️
        </span>
        <h1 className="relative mt-5 text-xl font-black text-danger-ink">
          مشکلی پیش آمد
        </h1>
        <p className="relative mx-auto mt-3 max-w-md text-sm leading-7 text-danger-ink/90">
          این صفحه بارگذاری نشد. دوباره تلاش کن؛ اگر ادامه داشت، اتصال شبکه یا وضعیت
          سرور را بررسی کن.
        </p>
        <button
          type="button"
          onClick={reset}
          className="relative mt-6 rounded-2xl bg-danger px-5 py-2.5 text-sm font-black text-on-danger shadow-sm transition hover:-translate-y-0.5 hover:brightness-105"
        >
          تلاش دوباره
        </button>
      </div>
    </main>
  );
}
