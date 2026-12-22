"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  requestPasswordResetAction,
  type ForgotPasswordState,
} from "@/server/actions/password-reset";

const initialState: ForgotPasswordState = {};

const inputClass =
  "mt-1.5 w-full rounded-2xl border border-line bg-surface-2/50 px-4 py-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15 disabled:bg-surface-2 disabled:text-muted";

export function ForgotPasswordForm() {
  const [state, formAction, isPending] = useActionState(
    requestPasswordResetAction,
    initialState,
  );

  return (
    <form
      action={formAction}
      className="space-y-4"
      noValidate
      data-testid="forgot-password-form"
    >
      {state.error ? (
        <p
          role="alert"
          className="rounded-2xl bg-danger-soft px-4 py-3 text-sm leading-6 text-danger-ink ring-1 ring-inset ring-danger/25"
        >
          {state.error}
        </p>
      ) : null}

      {state.success ? (
        <p
          role="status"
          data-testid="forgot-password-success"
          className="rounded-2xl bg-accent-soft px-4 py-3 text-sm leading-6 text-accent-ink ring-1 ring-inset ring-accent/25"
        >
          {state.success}
        </p>
      ) : null}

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

      <button
        type="submit"
        disabled={isPending}
        className="w-full rounded-2xl bg-brand px-4 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "در حال ارسال…" : "ارسال لینک بازیابی"}
      </button>

      <p className="text-center text-sm text-muted">
        <Link
          href="/login"
          className="font-semibold text-brand-ink hover:text-brand"
        >
          بازگشت به ورود
        </Link>
      </p>
    </form>
  );
}
