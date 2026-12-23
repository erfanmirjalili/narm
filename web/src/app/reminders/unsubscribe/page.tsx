import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageShell } from "@/components/public-shell";
import { unsubscribeStudyReminderAction } from "@/server/actions/study-reminders";
import { getReminderUnsubscribeTarget } from "@/server/services/study-reminders";

export const metadata: Metadata = {
  title: "لغو یادآور مطالعه | نارم",
  robots: { index: false, follow: false },
};

const primaryLinkClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong";
const secondaryLinkClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-5 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink";

type UnsubscribePageProps = {
  searchParams: Promise<{
    token?: string;
    done?: string;
    invalid?: string;
  }>;
};

export default async function ReminderUnsubscribePage({
  searchParams,
}: UnsubscribePageProps) {
  const { token = "", done, invalid } = await searchParams;

  if (done) {
    return (
      <PublicPageShell eyebrow="یادآور مطالعه" title="یادآور مطالعه خاموش شد">
        <p>
          از این به بعد ایمیل یادآور استریک برای این حساب فرستاده نمی‌شود. هر وقت
          خواستی می‌توانی از تنظیمات دوباره فعالش کنی.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/settings#study-reminder" className={primaryLinkClass}>
            تنظیمات یادآور
          </Link>
          <Link href="/" className={secondaryLinkClass}>
            صفحهٔ اصلی
          </Link>
        </div>
      </PublicPageShell>
    );
  }

  const target = invalid
    ? null
    : await getReminderUnsubscribeTarget(token);

  if (!target) {
    return (
      <PublicPageShell eyebrow="یادآور مطالعه" title="این لینک معتبر نیست">
        <p>
          این لینک لغو یادآور منقضی یا قبلاً استفاده شده است. می‌توانی از تنظیمات
          حساب، یادآور مطالعه را خاموش کنی.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/settings#study-reminder" className={primaryLinkClass}>
            رفتن به تنظیمات
          </Link>
          <Link href="/" className={secondaryLinkClass}>
            صفحهٔ اصلی
          </Link>
        </div>
      </PublicPageShell>
    );
  }

  return (
    <PublicPageShell eyebrow="یادآور مطالعه" title="یادآور مطالعه خاموش شود؟">
      <p>
        با تأیید این گزینه، ایمیل یادآور استریک برای{" "}
        <strong className="text-ink-soft">{target.name}</strong> خاموش می‌شود و
        دیگر ارسال نخواهد شد. هر وقت خواستی می‌توانی از تنظیمات دوباره فعالش کنی.
      </p>
      <form action={unsubscribeStudyReminderAction}>
        <input type="hidden" name="token" value={token} />
        <button
          type="submit"
          data-testid="confirm-unsubscribe-reminder"
          className={primaryLinkClass}
        >
          خاموش کردن یادآور مطالعه
        </button>
      </form>
    </PublicPageShell>
  );
}
