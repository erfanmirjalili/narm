import { defineArenaMetrics } from "../metrics";
import type { ArenaScenario } from "../types";

/**
 * Scenario 6 — «پیک پایان سال» (cumulative capstone)
 * Combines traffic/caching, messaging/backpressure, data/transactions and
 * observability from all three topic clusters in one end-of-year sale crisis.
 */
export const peakSeasonScenario = {
  slug: "peak-season",
  title: "پیک پایان سال",
  englishTitle: "PEAK SEASON",
  hook: "فروش پایان سال شروع شد و همهٔ سیستم‌ها هم‌زمان به نفس‌نفس افتادند!",
  summary:
    "ساعت ۰۰:۰۰ کمپین پایان سال شروع شده؛ صفحهٔ محصولات کند است، صف پیام عقب افتاده، موجودی و پرداخت بعضی سفارش‌ها ناهماهنگ شده و تیم هنوز نمی‌داند گلوگاه اصلی کجاست. به‌عنوان مهندس ارشد، مسیر را چطور مدیریت می‌کنی؟",
  durationLabel: "حدود ۴ دقیقه",
  metrics: defineArenaMetrics({
    latency: { label: "زمان پاسخ صفحه", initial: 7.2 },
    load: { label: "بار زیرساخت", initial: 93 },
    errorRate: { label: "خطای درخواست", initial: 22 },
    integrity: { label: "درستی سفارش و موجودی", initial: 74 },
    cost: { label: "هزینهٔ منابع", initial: 48 },
  }),
  steps: [
    {
      id: "first-signal",
      prompt:
        "هم‌زمان چند نشانه گزارش شده: صفحه‌ها کند، صف عقب افتاده و بعضی سفارش‌ها ثبت نشده‌اند. اول چه می‌کنی؟",
      context:
        "کمپین فروش پایان سال شروع شده و ترافیک در چند دقیقه چند برابر شده است.",
      options: [
        {
          id: "trace-end-to-end",
          label: "بررسی trace و متریک‌های سرتاسری با هم",
          description:
            "از لبه تا پایگاه داده را در یک نمای واحد ببین تا گلوگاه اصلی و مسیرهای وابسته را پیدا کنی.",
          effects: { latency: -0.3, load: -4, errorRate: -3, integrity: 1 },
          signals: { diagnosis: 4 },
          outcome:
            "می‌بینی فشار اصلی از ترافیک لبه و کش شروع شده، بعد به صف و پایگاه داده سرریز کرده. نقشهٔ وابستگی‌ها روشن شد.",
        },
        {
          id: "add-servers",
          label: "افزودن فوری سرور به همهٔ لایه‌ها",
          description: "چون همه چیز کند است، ظرفیت همهٔ سرویس‌ها را با هم بالا ببر.",
          effects: { latency: -1.2, load: -14, errorRate: -2, cost: 22 },
          signals: { execution: 2 },
          outcome:
            "فشار کمی پخش شد، اما هزینه سریع بالا رفت و صف و دادهٔ ناهماهنگ همچنان مشکل داشتند.",
        },
        {
          id: "restart-all",
          label: "راه‌اندازی دوبارهٔ همهٔ سرویس‌ها",
          description: "همه چیز را خاموش و روشن کن تا وضعیت تمیز شود.",
          effects: { latency: 1.2, load: 8, errorRate: 8, integrity: -4 },
          signals: { execution: 1 },
          outcome:
            "کش‌ها خالی شدند و درخواست‌های عقب‌افتاده با هم به دیتابیس هجوم بردند؛ اوضاع موقتاً بدتر شد.",
        },
        {
          id: "raise-ttl",
          label: "افزایش TTL کش برای همهٔ صفحه‌ها",
          description: "محتوا را طولانی‌تر در کش نگه دار تا فشار لبه کم شود.",
          effects: { latency: -0.8, load: -8, integrity: -7, cost: 1 },
          signals: { execution: 2 },
          outcome:
            "صفحه‌ها سریع‌تر باز شدند، اما قیمت و موجودی بعضی محصولات دیرتر به‌روز شد و ریسک سفارش اشتباه بالا رفت.",
        },
      ],
    },
    {
      id: "edge-and-queue",
      prompt:
        "ترافیک از لبه وارد می‌شود و صف پیام هم عقب افتاده است. چطور فشار لبه و صف را با هم مهار می‌کنی؟",
      options: [
        {
          id: "edge-cache-rate-queue",
          label: "کش لبه، محدودسازی نرخ و صف اولویت‌دار",
          description:
            "صفحه‌های پرتکرار را در CDN نگه دار، درخواست‌های ورودی را نرخ‌دهی کن و پیام‌های مهم را در صف اولویت‌دار پردازش کن.",
          effects: { latency: -2.2, load: -22, errorRate: -5, integrity: 4, cost: 5 },
          signals: { architecture: 3, reliability: 2 },
          outcome:
            "بیشتر ترافیک در لبه پاسخ گرفت و صف فقط کارهای ضروری را جلو انداخت؛ بار هسته به‌طور محسوسی افتاد.",
        },
        {
          id: "cdn-only",
          label: "فقط فعال‌سازی CDN برای صفحه‌های محصول",
          description: "کش لبه را روشن کن تا حجم درخواست‌ها به مبدأ کمتر شود.",
          effects: { latency: -1.4, load: -14, errorRate: -2, integrity: 2, cost: 3 },
          signals: { architecture: 2 },
          outcome:
            "بار مبدأ کم شد، اما صف پیام بدون اولویت‌بندی و کنترل نرخ همچنان عقب می‌ماند.",
        },
        {
          id: "strict-rate-limit",
          label: "محدودسازی نرخ سخت‌گیرانه برای همهٔ درخواست‌ها",
          description: "سقف یکسان و سختی بگذار تا بار هسته سریع پایین بیاید.",
          effects: { latency: -0.8, load: -14, errorRate: 3, integrity: -2, cost: -1 },
          signals: { reliability: 2 },
          outcome:
            "هسته سالم ماند، اما بخشی از خریداران واقعی هم پشت در ماندند و نرخ خطای تجربهٔ کاربر بالا رفت.",
        },
        {
          id: "bypass-cache",
          label: "دور زدن کش برای اطمینان از تازگی داده",
          description: "همهٔ درخواست‌ها مستقیم به سرویس اصلی و دیتابیس بروند.",
          effects: { latency: 2.2, load: 12, errorRate: 8, integrity: 1 },
          signals: { execution: 1 },
          outcome:
            "داده تازه شد، اما موج ترافیک مستقیم سرویس اصلی و دیتابیس را زمین زد.",
        },
      ],
    },
    {
      id: "data-and-transactions",
      prompt:
        "موجودی و پرداخت بعضی سفارش‌ها ناهماهنگ است و پایگاه داده زیر بار نوشتن است. چه می‌کنی؟",
      options: [
        {
          id: "saga-outbox-replica",
          label: "Saga و Outbox برای سفارش‌ها، به‌همراه replica خواندنی",
          description:
            "ثبت سفارش و پرداخت را با جبران و idempotency هماهنگ کن و خواندن‌ها را از replica بگیر.",
          effects: { latency: -0.6, load: -10, errorRate: -5, integrity: 12, cost: 6 },
          signals: { architecture: 3, reliability: 3 },
          outcome:
            "سفارش‌های نیمه‌کاره جبران شدند و بار خواندن از دیتابیس اصلی برداشته شد؛ سازگاری نهایی کنترل‌شده شد.",
        },
        {
          id: "global-lock",
          label: "قفل سراسری روی جدول موجودی و سفارش",
          description: "برای جلوگیری از فروش بیش از موجودی، همهٔ نوشتن‌ها را پشت یک قفل سری کن.",
          effects: { latency: 1.4, load: 6, errorRate: 4, integrity: 3, cost: 2 },
          signals: { reliability: 1 },
          outcome:
            "از فروش اضافه جلوگیری شد، اما صف قفل طولانی شد و تأخیر و خطا در بقیهٔ مسیرها بالا رفت.",
        },
        {
          id: "eventual-only",
          label: "خواندن و نوشتن کاملاً غیرهمزمان بدون آشتی‌ساز",
          description: "برای سرعت، موجودی را با تأخیر به‌روز کن و فعلاً کاری با ناهماهنگی نداشته باش.",
          effects: { latency: -1.2, load: -8, errorRate: -2, integrity: -10, cost: 1 },
          signals: { architecture: 2 },
          outcome:
            "سیستم سریع‌تر نفس کشید، اما موجودی منفی و سفارش‌های بی‌پرداخت بیشتر شدند.",
        },
        {
          id: "shard-now",
          label: "شاردینگ فوری پایگاه داده بدون مهاجرت کامل",
          description: "دیتابیس را همین حالا بین چند شارد پخش کن تا بار نوشتن کم شود.",
          effects: { latency: -0.4, load: -8, errorRate: 1, integrity: -3, cost: 16 },
          signals: { architecture: 2, execution: 1 },
          outcome:
            "بار نوشتن پخش شد، اما مهاجرت نیمه‌کاره چند مسیر خواندن را ناسازگار کرد و هزینه بالا رفت.",
        },
      ],
    },
    {
      id: "after-the-peak",
      prompt:
        "پیک فروش تمام شده است. چه اقدامی می‌کنی تا دفعهٔ بعد سیستم یک‌جا زمین نخورد؟",
      options: [
        {
          id: "postmortem-slo-drill",
          label: "Postmortem، تعریف SLO و هشدار، و تمرین chaos",
          description:
            "ریشه‌ها را مستند کن، هشدارهای سرتاسری بساز و مسیرهای خرابی را قبل از پیک بعدی تمرین کن.",
          effects: { latency: -0.6, load: -6, errorRate: -5, integrity: 5, cost: 3 },
          signals: { diagnosis: 3, reliability: 3 },
          outcome:
            "تیم حالا گلوگاه‌ها و قراردادهای خرابی را می‌شناسد و دفعهٔ بعد قبل از کاربران متوجه افت می‌شود.",
        },
        {
          id: "permanent-headroom",
          label: "نگه‌داشتن دائمی ظرفیت و ذخیرهٔ اضافه",
          description: "همیشه چند برابر ظرفیت لازم برای پیک بعدی آماده داشته باش.",
          effects: { latency: -0.5, load: -8, errorRate: -2, cost: 24 },
          signals: { execution: 2 },
          outcome:
            "سیستم راحت‌تر نفس می‌کشد، اما هزینهٔ ماهانه بالا می‌رود و ضعف طراحی همچنان پنهان می‌ماند.",
        },
        {
          id: "docs-only",
          label: "فقط مستندسازی الگوها بدون مانیتورینگ",
          description: "الگوهای خوب را بنویس تا تیم بعدی استفاده کند.",
          effects: { load: -1, errorRate: -2, integrity: 1, cost: 1 },
          signals: { architecture: 1, diagnosis: 1 },
          outcome:
            "دانش تیم کمی بهتر شد، اما بدون هشدار و تمرین خرابی، دفعهٔ بعد دیر متوجه بحران می‌شوی.",
        },
        {
          id: "revert-all",
          label: "برگرداندن همه‌چیز به تنظیمات قبل از کمپین",
          description: "چون پیک تمام شده، همهٔ تغییرها را بدون پایش برگردان.",
          effects: { latency: 0.6, load: 6, errorRate: 4, integrity: -3 },
          signals: { execution: 1 },
          outcome:
            "تنظیمات ساده شد، اما درس‌های بحران از دست رفت و چرخهٔ بعدی از صفر شروع می‌شود.",
        },
      ],
    },
  ],
  recommendedLessons: [
    {
      courseSlug: "system-design-basics",
      lessonSlug: "observability",
      title: "مشاهده‌پذیری و پایش (Observability)",
    },
    {
      courseSlug: "system-design-basics",
      lessonSlug: "caching",
      title: "کش (Caching)",
    },
    {
      courseSlug: "system-design-basics",
      lessonSlug: "message-queues",
      title: "صف پیام (Message Queue)",
    },
    {
      courseSlug: "system-design-basics",
      lessonSlug: "distributed-transactions",
      title: "تراکنش‌های توزیع‌شده و Saga",
    },
  ],
  access: "LEARNER",
  kind: "CUMULATIVE",
  requiredLessons: [
    {
      courseSlug: "system-design-basics",
      lessonSlug: "message-queues",
      title: "صف پیام (Message Queue)",
    },
    {
      courseSlug: "system-design-basics",
      lessonSlug: "rate-limiting-resilience",
      title: "محدودسازی نرخ و تاب‌آوری (Rate Limiting & Resilience)",
    },
    {
      courseSlug: "system-design-basics",
      lessonSlug: "caching",
      title: "کش (Caching)",
    },
    {
      courseSlug: "system-design-basics",
      lessonSlug: "cdn-edge-caching",
      title: "CDN و کش لبه (CDN & Edge Caching)",
    },
    {
      courseSlug: "system-design-basics",
      lessonSlug: "databases-indexing",
      title: "دیتابیس و ایندکس (Databases & Indexing)",
    },
    {
      courseSlug: "system-design-basics",
      lessonSlug: "replication-consistency",
      title: "تکرار و سازگاری (Replication & Consistency)",
    },
    {
      courseSlug: "system-design-basics",
      lessonSlug: "distributed-transactions",
      title: "تراکنش‌های توزیع‌شده و Saga",
    },
    {
      courseSlug: "system-design-basics",
      lessonSlug: "observability",
      title: "مشاهده‌پذیری و پایش (Observability)",
    },
  ],
} satisfies ArenaScenario;
