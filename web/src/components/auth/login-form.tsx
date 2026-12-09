"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, type AuthFormState } from "@/server/actions/auth";

const initialState: AuthFormState = {};

const inputClass =
  "mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50";

export function LoginForm({
  next,
  registered,
}: {
  next: string;
  registered?: boolean;
}) {
  const [state, formAction, isPending] = useActionState(loginAction, initialState);

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {registered ? (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          حساب ساخته شد. حالا وارد شو.
        </p>
      ) : null}

      {state.error ? (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {state.error}
        </p>
      ) : null}

      <input type="hidden" name="next" value={next} />

      <div>
        <label htmlFor="email" className="text-sm font-medium text-slate-700">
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
        <label htmlFor="password" className="text-sm font-medium text-slate-700">
          رمز عبور
        </label>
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
        className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "در حال ورود…" : "ورود"}
      </button>

      <p className="text-center text-sm text-slate-500">
        حساب نداری؟{" "}
        <Link
          href={`/register?next=${encodeURIComponent(next)}`}
          className="font-semibold text-indigo-600 hover:text-indigo-500"
        >
          ثبت‌نام کن
        </Link>
      </p>
    </form>
  );
}
