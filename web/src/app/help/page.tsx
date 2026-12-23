import type { Metadata } from "next";
import Link from "next/link";
import { PublicPageShell } from "@/components/public-shell";

export const metadata: Metadata = {
  title: "راهنما",
  description:
    "پاسخ پرسش‌های رایج دربارهٔ درس‌ها، کوییز، XP، استریک، آرنا، حریم خصوصی و حساب کاربری در نارم.",
};

const faqs = [
  {
    question: "نارم دقیقاً چه چیزی یاد می‌دهد؟",
    answer:
      "درس‌های کوتاه طراحی سیستم: از مقیاس‌پذیری، تعادل بار و کش تا صف پیام، پایگاه دادهٔ توزیع‌شده، امنیت و مشاهده‌پذیری. هر درس یک مفهوم را با یک کوییز کوتاه تمرین می‌کند.",
  },
  {
    question: "نمره و XP چطور محاسبه می‌شود؟",
    answer:
      "نمره‌دهی سمت سرور انجام می‌شود. هر پاسخ درست در دور اول کوییز XP دارد و برای کامل‌کردن درس و پاسخ‌های بی‌خطا پاداش جداگانه در نظر گرفته شده است. تمرین دوباره یا دور مرور نمرهٔ اصلی را تغییر نمی‌دهد و XP تکراری پرداخت نمی‌کند.",
  },
  {
    question: "استریک چگونه کار می‌کند و کارت مرخصی چیست؟",
    answer:
      "هر روزی که حداقل یک کوییز تمام کنی روز فعال حساب می‌شود. هر ۷ روز پیوسته یک کارت مرخصی استریک می‌گیری که یک روز غیبت را پوشش می‌دهد. روزها بر اساس منطقهٔ زمانی حساب تو محاسبه می‌شوند.",
  },
  {
    question: "آرنای نارم چیست؟",
    answer:
      "یک شبیه‌سازی کوتاه و بدون ثبت‌نام از بحران‌های واقعی طراحی سیستم. در هر سناریو چهار تصمیم می‌گیری و نتیجه‌ات را می‌بینی. آرنا روی XP، استریک یا پیشرفت دوره‌ات اثری ندارد.",
  },
  {
    question: "آیا می‌توانم بدون حساب کاربری امتحان کنم؟",
    answer:
      "بله. آرنای نارم بدون ثبت‌نام قابل بازی است. برای درس‌ها، کوییز، ذخیرهٔ پیشرفت و داشبورد به یک حساب رایگان نیاز داری.",
  },
  {
    question: "یادآور استریک چطور کار می‌کند و چطور خاموشش کنم؟",
    answer:
      "یادآور مطالعه پیش‌فرض خاموش است. اگر از تنظیمات فعالش کنی، فقط وقتی استریکت در خطر باشد و در ساعات آرام نباشی، در ساعت محلی انتخابی یک ایمیل یادآور می‌فرستیم. با برداشتن تیک در تنظیمات یا زدن لینک لغو داخل ایمیل، یادآور خاموش می‌شود.",
  },
  {
    question: "لیگ هفتگی چیست و چطور واردش شوم؟",
    answer:
      "لیگ هفتگی یک رقابت اختیاری بین یادگیرندگان هم‌سطح است. از صفحهٔ «لیگ هفتگی» وارد گروهی تا ۲۰ نفره می‌شوی و رتبه‌ات بر اساس XP همین هفته (شنبه تا جمعه به وقت تهران) حساب می‌شود. هر زمان بخواهی می‌توانی خارج شوی؛ ورود و خروج روی XP، استریک یا دسترسی‌ات اثری ندارد.",
  },
  {
    question: "داده‌های من کجا ذخیره می‌شوند؟",
    answer:
      "پیشرفت، پاسخ‌ها و پاداش‌ها در پایگاه دادهٔ سرور ذخیره می‌شوند. جزئیات بیشتر در صفحهٔ حریم خصوصی آمده است.",
  },
];

export default function HelpPage() {
  return (
    <PublicPageShell eyebrow="راهنما" title="پرسش‌های رایج">
      <p>
        اگر تازه شروع کرده‌ای، از صفحهٔ دوره‌ها یک دوره انتخاب کن و اولین درس را بخوان.
        هر جا سؤالی داشتی، این صفحه یا صفحهٔ{" "}
        <Link href="/contact" className="font-semibold text-brand-ink hover:text-brand">
          تماس با ما
        </Link>{" "}
        کمک می‌کند.
      </p>

      <div className="space-y-4">
        {faqs.map((item) => (
          <details
            key={item.question}
            className="group rounded-2xl border border-line bg-surface-2/50 p-4"
          >
            <summary className="cursor-pointer list-none text-sm font-bold text-ink marker:hidden">
              {item.question}
            </summary>
            <p className="mt-2 text-sm leading-8 text-muted">{item.answer}</p>
          </details>
        ))}
      </div>

      <div className="rounded-2xl border border-brand/25 bg-brand-soft/50 p-4">
        <p className="text-sm font-bold text-brand-ink">شروع سریع</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            href="/courses"
            className="inline-flex min-h-11 items-center rounded-xl bg-brand px-4 py-2 text-xs font-bold text-on-brand transition hover:bg-brand-strong"
          >
            دیدن دوره‌ها
          </Link>
          <Link
            href="/arena"
            className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface px-4 py-2 text-xs font-bold text-ink-soft transition hover:border-line-strong hover:text-ink"
          >
            ورود به آرنا
          </Link>
        </div>
      </div>
    </PublicPageShell>
  );
}
