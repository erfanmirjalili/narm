import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageShell } from "@/components/public-shell";

export const metadata: Metadata = {
  title: "تماس با ما",
  description: "راه‌های ارتباط با تیم نارم برای پرسش، بازخورد یا گزارش مشکل.",
};

export default function ContactPage() {
  const supportEmail = process.env.SUPPORT_EMAIL?.trim() || "support@narm.dev";

  return (
    <PublicPageShell eyebrow="تماس با ما" title="حرفی داری؟ بشنویم">
      <p>
        برای گزارش مشکل، پیشنهاد یا پرسش دربارهٔ حساب و داده‌ها، از راه‌های زیر با ما در
        تماس باش. اگر مشکل فنی را گزارش می‌کنی، نام صفحه و مرورگرت کمک می‌کند سریع‌تر
        پیدایش کنیم.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-surface-2/50 p-4">
          <p className="text-xs font-bold text-brand-ink">ایمیل پشتیبانی</p>
          <a
            href={`mailto:${supportEmail}`}
            className="mt-2 inline-flex min-h-11 items-center rounded-xl bg-brand px-4 py-2 text-xs font-bold text-on-brand transition hover:bg-brand-strong"
            dir="ltr"
          >
            {supportEmail}
          </a>
          <p className="mt-2 text-xs leading-6 text-muted">
            معمولاً در روزهای کاری پاسخ می‌دهیم.
          </p>
        </div>

        <div className="rounded-2xl border border-line bg-surface-2/50 p-4">
          <p className="text-xs font-bold text-brand-ink">پیش از ایمیل زدن</p>
          <p className="mt-2 text-xs leading-6 text-muted">
            شاید پاسخ سؤالت در{" "}
            <Link href="/help" className="font-semibold text-brand-ink hover:text-brand">
              صفحهٔ راهنما
            </Link>{" "}
            یا{" "}
            <Link href="/privacy" className="font-semibold text-brand-ink hover:text-brand">
              حریم خصوصی
            </Link>{" "}
            باشد.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-line bg-surface-2/40 p-4 text-xs leading-7 text-muted">
        <p>
          <strong className="text-ink-soft">گزارش مشکل امنیتی:</strong> اگر آسیب‌پذیری
          امنیتی پیدا کردی، لطفاً جزئیات را عمومی منتشر نکن و مستقیم به ایمیل پشتیبانی
          با موضوع «امنیت» بنویس.
        </p>
      </div>
    </PublicPageShell>
  );
}
