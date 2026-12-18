"use client";

import { useState, useTransition } from "react";
import { shareAttemptAction } from "@/server/actions/result-share";

/**
 * Opt-in sharing for one quiz result. The public page is created only when
 * this button is pressed. The checkbox hides the first name; the default
 * shows the first name only.
 */
export function ShareResult({ attemptId }: { attemptId: string }) {
  const [hideName, setHideName] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleShare() {
    setError(null);
    startTransition(async () => {
      const result = await shareAttemptAction(attemptId, !hideName);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div className="mt-5 rounded-2xl border border-dashed border-line-strong bg-surface/75 p-4">
      <p className="text-sm font-black text-ink">نتیجه‌ات را به اشتراک بگذار</p>
      <p className="mt-1.5 text-xs leading-6 text-muted">
        این صفحهٔ نتیجه عمومی است و هر کسی با لینک آن را می‌بیند. به‌طور پیش‌فرض
        فقط نام کوچک تو نشان داده می‌شود و لینک بعد از ۳۰ روز خودش بسته می‌شود.
      </p>

      <label className="mt-3 flex w-fit cursor-pointer items-center gap-2 rounded-full bg-surface-2 px-3 py-1.5 text-xs font-semibold text-ink-soft ring-1 ring-inset ring-line">
        <input
          type="checkbox"
          checked={hideName}
          onChange={(event) => setHideName(event.target.checked)}
          className="size-4 accent-brand"
        />
        نامم را در صفحه و تصویر نشان نده
      </label>

      {error ? (
        <p role="alert" className="mt-3 rounded-xl bg-danger-soft px-3 py-2 text-xs text-danger-ink">
          {error}
        </p>
      ) : null}

      <button
        type="button"
        onClick={handleShare}
        disabled={pending}
        data-testid="share-result-button"
        className="mt-3 rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "در حال ساخت لینک…" : "اشتراک‌گذاری نتیجه"}
      </button>
    </div>
  );
}
