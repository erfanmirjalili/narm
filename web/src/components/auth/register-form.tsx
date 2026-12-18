"use client";

import Link from "next/link";
import { useActionState } from "react";
import { registerAction, type AuthFormState } from "@/server/actions/auth";

const initialState: AuthFormState = {};

const inputClass =
  "mt-1.5 w-full rounded-2xl border border-line bg-surface-2/50 px-4 py-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15 disabled:bg-surface-2 disabled:text-muted";

export function RegisterForm({ next }: { next: string }) {
  const [state, formAction, isPending] = useActionState(registerAction, initialState);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state.error ? (
        <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger-ink ring-1 ring-inset ring-danger/25">
          {state.error}
        </p>
      ) : null}

      <input type="hidden" name="next" value={next} />

      <div>
        <label htmlFor="name" className="text-xs font-bold text-ink-soft">
          نام نمایشی
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          minLength={2}
          maxLength={60}
          autoComplete="name"
          placeholder="مثلاً عرفان"
          className={inputClass}
          disabled={isPending}
        />
      </div>

      <div>
        <label htmlFor="email" className="text-xs font-bold text-ink-soft">
          ایمیل
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          dir="ltr"
          placeholder="you@example.com"
          className={`${inputClass} text-left`}
          disabled={isPending}
        />
      </div>

      <div>
        <label htmlFor="password" className="text-xs font-bold text-ink-soft">
          رمز عبور
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
          className={inputClass}
          disabled={isPending}
        />
        <p className="mt-1 text-xs text-muted">حداقل ۸ کاراکتر.</p>
      </div>

      <div>
        <label htmlFor="confirmPassword" className="text-xs font-bold text-ink-soft">
          تکرار رمز عبور
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          required
          minLength={8}
          maxLength={72}
          autoComplete="new-password"
          className={inputClass}
          disabled={isPending}
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-2xl bg-brand px-4 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "در حال ساخت حساب…" : "ساخت حساب"}
      </button>

      <p className="text-center text-sm text-muted">
        قبلاً ثبت‌نام کرده‌ای؟{" "}
        <Link
          href={`/login?next=${encodeURIComponent(next)}`}
          className="font-semibold text-brand-ink hover:text-brand"
        >
          وارد شو
        </Link>
      </p>
    </form>
  );
}
