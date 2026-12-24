import { defineArenaMetrics } from "../metrics";
import type { ArenaScenario } from "../types";

/**
 * Scenario 1 — «آخرین بلیت»
 * Concepts: concurrency, uniqueness constraints, transactions, admission
 * control and graceful degradation. Every option is a plausible engineering
 * trade-off; no single choice is labelled "correct".
 */
export const lastTicketScenario = {
  slug: "last-ticket",
  title: "آخرین بلیت",
  englishTitle: "THE LAST TICKET",
  hook: "۱۰۰ هزار کاربر و فقط یک صندلی خالی!",
  summary:
    "ساعت ۰۰:۰۰ است و فروش بلیت شروع شده. ۱۰۰ هزار نفر هم‌زمان وارد سایت شده‌اند. اگر جای مهندس این سیستم بودی، اول چه می‌کردی؟",
  durationLabel: "حدود ۳ دقیقه",
  metrics: defineArenaMetrics({
    latency: { label: "زمان پاسخ صفحه", initial: 8.4 },
    load: { label: "مصرف پردازنده", initial: 98 },
    errorRate: { label: "درخواست ناموفق", initial: 34 },
    integrity: { label: "درستی رزرو", initial: 84 },
    cost: { label: "هزینهٔ منابع", initial: 42 },
  }),
  steps: [
    {
      id: "first-move",
      prompt:
        "کاربران نمی‌توانند صفحهٔ فروش بلیت را باز کنند. اولین اقدام تو چیست؟",
      context:
        "هنوز نمی‌دانی گلوگاه در سرویس وب است، پایگاه داده، شبکه یا منطق پرداخت.",
      options: [
        {
          id: "investigate",
          label: "بررسی محل گلوگاه",
          description: "لاگ و متریک لایه‌ها را قبل از تغییر نگاه کن.",
          effects: { latency: -1, load: -8, errorRate: -4 },
          signals: { diagnosis: 4, architecture: 1 },
          outcome:
            "متریک‌ها نشان می‌دهند مصرف پردازندهٔ سرویس بلیت‌فروشی روی ۹۴٪ است و پایگاه داده فقط ۳۱٪ بار دارد. حالا می‌دانی باید کجا را درست کنی.",
        },
        {
          id: "add-server",
          label: "افزودن سرور",
          description: "چند نمونهٔ جدید پشت بارگذار بیاور.",
          effects: { latency: -1.4, load: -18, errorRate: -8, cost: 18 },
          signals: { execution: 2, architecture: 2 },
          outcome:
            "بار کمی پخش شد و خطاها کمتر شد، اما هنوز گلوگاه اصلی را ندیده‌ای؛ هزینهٔ منابع هم بالا رفت.",
        },
        {
          id: "enable-cache",
          label: "فعال‌کردن کش",
          description: "پاسخ‌های پرتکرار صفحهٔ فروش را موقتاً از حافظه بده.",
          effects: { latency: -2.2, load: -10, errorRate: -5, cost: 4 },
          signals: { architecture: 2, execution: 2 },
          outcome:
            "صفحه سریع‌تر باز شد، اما موجودی صندلی‌ها از کش می‌آید و ممکن است با واقعیت پایگاه داده فاصله بگیرد.",
        },
        {
          id: "restart",
          label: "راه‌اندازی مجدد سیستم",
          description: "همه‌چیز را خاموش و دوباره روشن کن.",
          effects: { latency: 0.4, load: -12, errorRate: 6, integrity: -3 },
          signals: { execution: 1 },
          outcome:
            "چند ثانیه سرویس برگشت، اما موج درخواست‌ها دوباره هجوم آورد و خطاها زودتر از قبل برگشتند.",
        },
      ],
    },
    {
      id: "double-booking",
      prompt:
        "سرعت بهتر شده، اما دو نفر توانسته‌اند یک صندلی مشابه را خریداری کنند! چه‌کار می‌کنی؟",
      context:
        "دو درخواست هم‌زمان موجودی را یکسان دیده‌اند و هر دو رزرو را ثبت کرده‌اند.",
      options: [
        {
          id: "unique-transaction",
          label: "ثبت رزرو با محدودیت یکتایی و تراکنش",
          description: "یک صندلی فقط یک رزرو؛ همهٔ مراحل خرید در یک تراکنش.",
          effects: { latency: 0.2, load: 3, errorRate: -6, integrity: 16, cost: 3 },
          signals: { reliability: 4, architecture: 2, diagnosis: 1 },
          outcome:
            "پایگاه داده حالا رزرو دوم را رد می‌کند. کمی فشار تراکنش‌ها بیشتر شد، اما فروش تکراری متوقف شد.",
        },
        {
          id: "more-servers",
          label: "افزایش تعداد سرورها",
          description: "چون دو درخواست هم‌زمان پردازش شدند، سرور بیشتری اضافه کن.",
          effects: { latency: -0.8, load: -12, errorRate: -3, integrity: -7, cost: 20 },
          signals: { execution: 2, architecture: 1 },
          outcome:
            "سرعت بهتر شد، ولی مسابقهٔ هم‌زمانی همچنان وجود دارد؛ حتی احتمال تکرار فروش بیشتر شد.",
        },
        {
          id: "cache-inventory",
          label: "استفاده از کش برای موجودی",
          description: "موجودی صندلی‌ها را در کش نگه دار تا سریع‌تر چک شود.",
          effects: { latency: -2, load: -10, errorRate: -2, integrity: -10, cost: 2 },
          signals: { architecture: 2, execution: 1 },
          outcome:
            "بررسی موجودی سریع‌تر شد، اما کش ممکن است موجودی قدیمی نشان دهد و همان مشکل فروش تکراری را عمیق‌تر کند.",
        },
        {
          id: "more-ram",
          label: "افزایش حافظهٔ سرور",
          description: "رم سرورها را بیشتر کن تا فشار هم‌زمانی کم شود.",
          effects: { latency: -0.2, load: -2, errorRate: -1, cost: 12 },
          signals: { execution: 1 },
          outcome:
            "حافظهٔ بیشتر کمی فشار را کم کرد، اما ریشهٔ مشکل در منطق رزرو است، نه کمبود رم.",
        },
      ],
    },
    {
      id: "limited-capacity",
      prompt:
        "ظرفیت سیستم محدود است و کاربران جدید همچنان وارد می‌شوند. چه می‌کنی؟",
      context:
        "باید بین پذیرش همهٔ ترافیک، افزایش هزینه و محافظت از درستی فروش تعادل پیدا کنی.",
      options: [
        {
          id: "admission-queue",
          label: "صف ورودی و پذیرش تدریجی",
          description: "درخواست‌ها را وارد صف کن و با نرخ قابل‌کنترل به سرویس بفرست.",
          effects: { latency: -2, load: -30, errorRate: -12, integrity: 6, cost: 4 },
          signals: { architecture: 3, reliability: 2 },
          outcome:
            "فشار پردازنده پایین آمد و خطاها کم شد. کاربران کمی بیشتر منتظر می‌مانند، اما سیستم دیگر زیر بار اضافه خفه نمی‌شود.",
        },
        {
          id: "unbounded-scale",
          label: "افزایش بی‌رویهٔ ظرفیت",
          description: "آن‌قدر سرور اضافه کن که همهٔ درخواست‌ها هم‌زمان پذیرفته شوند.",
          effects: { latency: -1, load: -22, errorRate: -4, cost: 28 },
          signals: { execution: 2, architecture: 2 },
          outcome:
            "همه‌چیز سریع به نظر می‌رسد، اما هزینهٔ منابع به‌شدت بالا رفته و مشکل هم‌زمانی را حل نمی‌کند.",
        },
        {
          id: "prioritize-queue",
          label: "اولویت‌دهی به صف و رد ترافیک اضافه",
          description: "به کاربران در صف خدمت بده و بقیه را با پیام روشن برگردان.",
          effects: { latency: -2, load: -20, errorRate: 4, integrity: 4, cost: 2 },
          signals: { reliability: 3, execution: 2 },
          outcome:
            "سیستم پایدار ماند و کاربران صف زودتر خدمت گرفتند، اما بخشی از ترافیک جدید پاسخ «شلوغ است» گرفت.",
        },
        {
          id: "skip-inventory-check",
          label: "خاموش‌کردن بررسی موجودی برای سرعت",
          description: "فقط برای این چند دقیقه، بدون چک موجودی رزرو را ثبت کن.",
          effects: { latency: -1.8, load: -4, errorRate: -2, integrity: -16, cost: 1 },
          signals: { execution: 3 },
          outcome:
            "سرعت بالا رفت، اما حالا ممکن است صندلی‌های ناموجود هم فروخته شوند. این میان‌بر خطرناکی است.",
        },
      ],
    },
    {
      id: "next-wave",
      prompt:
        "فروش تمام شده و می‌خواهی سیستم را برای موج بعدی آماده کنی. مهم‌ترین اقدام نهایی چیست؟",
      options: [
        {
          id: "load-test-runbook",
          label: "تست بار و ثبت سناریوی خرابی",
          description: "مسیر بحرانی را زیر بار واقعی تست کن و برای گلوگاه هشدار بگذار.",
          effects: { latency: -0.8, load: -10, errorRate: -5, integrity: 3, cost: 2 },
          signals: { diagnosis: 3, reliability: 2 },
          outcome:
            "حالا می‌دانی سیستم تا کجا دوام می‌آورد و زودتر از تکرار بحران خبردار می‌شوی.",
        },
        {
          id: "lock-uniqueness",
          label: "محدودیت یکتایی و تست هم‌زمانی",
          description: "قانون یک‌صندلی‌یک‌رزرو را در تست‌های هم‌زمانی قفل کن.",
          effects: { latency: -0.3, load: -4, errorRate: -4, integrity: 8, cost: 1 },
          signals: { reliability: 3, architecture: 2 },
          outcome:
            "دیگر تکرار فروش به‌سادگی برنمی‌گردد؛ درستی رزرو به بخشی از قرارداد سیستم تبدیل شد.",
        },
        {
          id: "permanent-capacity",
          label: "افزایش دائمی ظرفیت",
          description: "برای اطمینان، ۵۰٪ ظرفیت بیشتری همیشه روشن نگه دار.",
          effects: { latency: -0.4, load: -8, errorRate: -1, cost: 18 },
          signals: { architecture: 1, execution: 2 },
          outcome:
            "موج بعدی راحت‌تر عبور می‌کند، اما هر ماه هزینهٔ بیشتری می‌پردازی بدون اینکه علت اصلی را حل کرده باشی.",
        },
        {
          id: "cpu-dashboard",
          label: "داشبورد پایش مصرف پردازنده",
          description: "فقط یک نمودار CPU بساز و هشدار روی آن بگذار.",
          effects: { latency: -0.1, load: -1, errorRate: -2, cost: 2 },
          signals: { diagnosis: 1, architecture: 1 },
          outcome:
            "دید بهتری نسبت به CPU داری، اما اگر گلوگاه جای دیگری باشد یا درستی رزرو خراب شود، این داشبورد چیزی نمی‌گوید.",
        },
      ],
    },
  ],
  recommendedLessons: [
    {
      courseSlug: "system-design-basics",
      lessonSlug: "databases-indexing",
      title: "دیتابیس و ایندکس‌گذاری",
    },
    {
      courseSlug: "system-design-basics",
      lessonSlug: "replication-consistency",
      title: "تکرار داده و سازگاری",
    },
  ],
  access: "PUBLIC",
  kind: "PUBLIC",
  requiredLessons: [],
} satisfies ArenaScenario;
