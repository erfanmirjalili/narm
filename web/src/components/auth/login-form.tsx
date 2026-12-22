"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, type AuthFormState } from "@/server/actions/auth";

const initialState: AuthFormState = {};

const inputClass =
  "mt-1.5 w-full rounded-2xl border border-line bg-surface-2/50 px-4 py-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15 disabled:bg-surface-2 disabled:text-muted";

export function LoginForm({
  next,
  registered,
  reset,
}: {
  next: string;
  registered?: boolean;
  reset?: boolean;
}) {
  const [state, formAction, isPending] = useActionState(loginAction, initialState);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {registered ? (
        <p className="rounded-2xl bg-accent-soft px-4 py-3 text-sm text-accent-ink ring-1 ring-inset ring-accent/25">
          حساب ساخته شد. حالا وارد شو.
        </p>
      ) : null}

      {state.error ? (
        <p role="alert" className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger-ink ring-1 ring-inset ring-danger/25">
          {state.error}
        </p>
      ) : null}

      {reset ? (
        <p
          role="status"
          data-testid="login-reset-success"
          className="rounded-2xl bg-accent-soft px-4 py-3 text-sm leading-6 text-accent-ink ring-1 ring-inset ring-accent/25"
        >
          رمز عبور تغییر کرد. حالا با رمز جدید وارد شو.
        </p>
      ) : null}

      <input type="hidden" name="next" value={next} />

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
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="password" className="text-xs font-bold text-ink-soft">
            رمز عبور
          </label>
          <Link
            href="/forgot-password"
            className="text-xs font-semibold text-brand-ink transition hover:text-brand"
          >
            رمز عبور را فراموش کردی؟
          </Link>
        </div>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className={inputClass}
          disabled={isPending}
        />
      </div>

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-2xl bg-brand px-4 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "در حال ورود…" : "ورود"}
      </button>

      <p className="text-center text-sm text-muted">
        حساب نداری؟{" "}
        <Link
          href={`/register?next=${encodeURIComponent(next)}`}
          className="font-semibold text-brand-ink hover:text-brand"
        >
          ثبت‌نام کن
        </Link>
      </p>
    </form>
  );
}
