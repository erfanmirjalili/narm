import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageShell } from "@/components/public-shell";

export const metadata: Metadata = {
  title: "حریم خصوصی",
  description:
    "چه داده‌هایی در نارم ذخیره می‌شود، چرا ذخیره می‌شود و چطور می‌توانی آن‌ها را مدیریت کنی.",
};

export default function PrivacyPage() {
  return (
    <PublicPageShell eyebrow="حریم خصوصی" title="داده‌های تو، شفاف و حداقلی">
      <p>
        نارم برای کار کردن به چند دادهٔ ساده نیاز دارد. این صفحه خلاصه می‌گوید چه
        چیزی ذخیره می‌شود، چرا و چطور می‌توانی آن را مدیریت کنی.
      </p>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-ink">چه داده‌هایی ذخیره می‌شود؟</h2>
        <ul className="list-inside list-disc space-y-2 text-muted">
          <li>
            <strong className="text-ink-soft">حساب:</strong> نام نمایشی، ایمیل، نقش
            (یادگیرنده/معلم/مدیر) و در صورت انتخاب، گونهٔ پت و تنظیمات ظاهری.
          </li>
          <li>
            <strong className="text-ink-soft">پیشرفت یادگیری:</strong> پاسخ‌های کوییز،
            نمره، XP، سطح، استریک، نشان‌ها، کوئست‌ها، شواهد تسلط و پرونده‌های اشتباه.
          </li>
          <li>
            <strong className="text-ink-soft">تنظیمات:</strong> منطقهٔ زمانی، ترجیح
            صدای پت و در صورت فعال‌کردن، ترجیح یادآور استریک (ساعت محلی، تاریخ آخرین
            ارسال و توکن لغو).
          </li>
          <li>
            <strong className="text-ink-soft">آرنا:</strong> نتیجه‌های آرنا فقط وقتی در
            حساب ذخیره می‌شوند که خودت دکمهٔ ذخیره را بزنی. امتیازهای تجمیعی هفتگی
            ناشناس و بدون شناسهٔ حساب شمرده می‌شوند.
          </li>
          <li>
            <strong className="text-ink-soft">لیگ‌های هفتگی:</strong> اگر برای
            هفته‌ای وارد لیگ شوی، نام نمایشی، سطح و XP همان هفته‌ات فقط برای
            اعضای گروه هم‌سطح تو نمایش داده می‌شود؛ با خروج از لیگ این عضویت حذف
            می‌شود.
          </li>
          <li>
            <strong className="text-ink-soft">لینک اشتراک:</strong> لینک نتیجهٔ کوییز
            فقط با اقدام خودت ساخته می‌شود، زمان انقضا دارد و هر وقت بخواهی قابل لغو
            است.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-ink">چرا این داده‌ها را داریم؟</h2>
        <p className="text-muted">
          برای نمایش پیشرفت واقعی، محاسبهٔ پاداش‌ها، ساخت کوئست‌ها و پیشنهادهای مشورتی
          و جلوگیری از سوءاستفاده. نمره‌دهی کوییز سمت سرور انجام می‌شود و کلید پاسخ‌ها
          پیش از ارسال به مرورگر فرستاده نمی‌شود.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-ink">هوش مصنوعی و سرویس‌های بیرونی</h2>
        <p className="text-muted">
          اگر مربی هوشمند یا بازخورد نوشتاری فعال باشد، فقط متن سؤال و پاسخ تو (بدون
          پاسخ درست) برای مدل ارسال می‌شود تا توضیح ساخته شود. در صورت خطا یا نبود
          سرویس، توضیح امن از محتوای درس نمایش داده می‌شود. ایمیل‌های حساب (مثل
          بازیابی رمز و یادآور استریک در صورت فعال‌سازی) فقط از طریق سرویس ایمیل
          تنظیم‌شده ارسال می‌شوند.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-ink">دسترسی و کنترل تو</h2>
        <p className="text-muted">
          می‌توانی از صفحهٔ تنظیمات نام، ایمیل، منطقهٔ زمانی، پت، یادآور مطالعه و رمز
          عبور را تغییر بدهی. یادآور مطالعه پیش‌فرض خاموش است و از همان تنظیمات یا
          لینک لغو ایمیل خاموش می‌شود. لینک‌های اشتراک را می‌توانی از همان صفحهٔ نتیجه
          لغو کنی. برای درخواست حذف حساب یا هر پرسش دیگری به{" "}
          <Link href="/contact" className="font-semibold text-brand-ink hover:text-brand">
            صفحهٔ تماس با ما
          </Link>{" "}
          سر بزن.
        </p>
      </section>

      <p className="text-xs leading-7 text-muted">
        این صفحه توضیح سادهٔ عملکرد فعلی محصول است و جای متن حقوقی رسمی را نمی‌گیرد.
      </p>
    </PublicPageShell>
  );
}
