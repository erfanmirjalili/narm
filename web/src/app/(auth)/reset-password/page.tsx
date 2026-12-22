import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { getPasswordResetTokenState } from "@/server/services/password-reset";

export const metadata: Metadata = {
  title: "تعیین رمز جدید | نارم",
  robots: { index: false, follow: false },
};

const stateMessages = {
  invalid: "این لینک بازیابی معتبر نیست. ممکن است کامل کپی نشده باشد.",
  expired: "این لینک بازیابی منقضی شده است. لینک تازه‌ای درخواست کن.",
  used: "این لینک بازیابی قبلاً استفاده شده است. لینک تازه‌ای درخواست کن.",
} as const;

type ResetPasswordPageProps = {
  searchParams: Promise<{ token?: string | string[] }>;
};

export default async function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  const params = await searchParams;
  const token = typeof params.token === "string" ? params.token : "";
  // GET only inspects the token; it is consumed on POST so link scanners and
  // prefetchers cannot burn a valid one-time link.
  const state = token ? await getPasswordResetTokenState(token) : "invalid";

  if (state !== "valid") {
    return (
      <AuthShell
        title="تعیین رمز جدید"
        subtitle="این لینک برای تغییر رمز قابل استفاده نیست."
      >
        <div
          data-testid="reset-password-invalid"
          data-state={state}
          className="space-y-4"
        >
          <p
            role="alert"
            className="rounded-2xl bg-danger-soft px-4 py-3 text-sm leading-6 text-danger-ink ring-1 ring-inset ring-danger/25"
          >
            {stateMessages[state]}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/forgot-password"
              className="inline-flex rounded-2xl bg-brand px-4 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
            >
              درخواست لینک جدید
            </Link>
            <Link
              href="/login"
              className="inline-flex rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:text-brand-ink"
            >
              بازگشت به ورود
            </Link>
          </div>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="تعیین رمز جدید"
      subtitle="یک رمز تازه انتخاب کن؛ بعد از ذخیره با همان رمز وارد حساب شو."
    >
      <ResetPasswordForm token={token} />
    </AuthShell>
  );
}
