"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { EyeIcon, EyeOffIcon } from "@/components/icons";
import { registerAction, type AuthFormState } from "@/server/actions/auth";

const initialState: AuthFormState = {};

const inputClass =
  "mt-1.5 w-full rounded-2xl border border-line bg-surface-2/50 px-4 py-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15 disabled:bg-surface-2 disabled:text-muted";

export function RegisterForm({ next }: { next: string }) {
  const [state, formAction, isPending] = useActionState(registerAction, initialState);
  const [showPassword, setShowPassword] = useState(false);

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
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            required
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            className={`${inputClass} pe-12`}
            disabled={isPending}
          />
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? "پنهان کردن رمز عبور" : "نمایش رمز عبور"}
            aria-pressed={showPassword}
            aria-controls="password"
            className="absolute bottom-1.5 end-1.5 grid size-10 place-items-center rounded-xl text-muted transition hover:bg-surface-2 hover:text-ink focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/20"
          >
            {showPassword ? (
              <EyeOffIcon className="size-4.5" />
            ) : (
              <EyeIcon className="size-4.5" />
            )}
          </button>
        </div>
        <p className="mt-1 text-xs text-muted">حداقل ۸ کاراکتر.</p>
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
