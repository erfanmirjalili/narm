"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  resetPasswordAction,
  type ResetPasswordState,
} from "@/server/actions/password-reset";

const initialState: ResetPasswordState = {};

const inputClass =
  "mt-1.5 w-full rounded-2xl border border-line bg-surface-2/50 px-4 py-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15 disabled:bg-surface-2 disabled:text-muted";

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, isPending] = useActionState(
    resetPasswordAction,
    initialState,
  );

  return (
    <form
      action={formAction}
      className="space-y-4"
      noValidate
      data-testid="reset-password-form"
    >
      {state.error ? (
        <p
          role="alert"
          data-testid="reset-password-error"
          className="rounded-2xl bg-danger-soft px-4 py-3 text-sm leading-6 text-danger-ink ring-1 ring-inset ring-danger/25"
        >
          {state.error}
        </p>
      ) : null}

      <input type="hidden" name="token" value={token} />

      <div>
        <label htmlFor="password" className="text-xs font-bold text-ink-soft">
          رمز عبور جدید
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
        <label
          htmlFor="confirmPassword"
          className="text-xs font-bold text-ink-soft"
        >
          تکرار رمز جدید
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
        {isPending ? "در حال ذخیره…" : "ذخیرهٔ رمز جدید"}
      </button>

      <p className="text-center text-sm text-muted">
        <Link
          href="/forgot-password"
          className="font-semibold text-brand-ink hover:text-brand"
        >
          درخواست لینک جدید
        </Link>
      </p>
    </form>
  );
}
