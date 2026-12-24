import { defineArenaMetrics } from "../metrics";
import type { ArenaScenario } from "../types";

/**
 * Scenario 2 — «جمعهٔ شلوغ»
 * Concepts: read caching, CDN, N+1 queries, cache stampede and graceful
 * degradation during a sudden traffic spike.
 */
export const fridayRushScenario = {
  slug: "friday-rush",
  title: "جمعهٔ شلوغ",
  englishTitle: "FRIDAY RUSH",
  hook: "بازدید ۱۰ برابر شده، اما سایت روی ۶.۸ ثانیه گیر کرده!",
  summary:
    "فروشگاه آنلاین جمعهٔ تخفیف دارد و ناگهان بازدید ۱۰ برابر شده. صفحهٔ محصولات کند شده و پایگاه داده نفس‌نفس می‌زند. از کجا شروع می‌کنی؟",
  durationLabel: "حدود ۳ دقیقه",
  metrics: defineArenaMetrics({
    latency: { label: "زمان پاسخ صفحه", initial: 6.8 },
    load: { label: "بار پایگاه داده", initial: 94 },
    errorRate: { label: "خطای درخواست", initial: 19 },
    integrity: { label: "تازگی قیمت و موجودی", initial: 96 },
    cost: { label: "هزینهٔ منابع", initial: 38 },
  }),
  steps: [
    {
      id: "find-bottleneck",
      prompt:
        "بازدید ۱۰ برابر شده و صفحهٔ محصولات روی ۶.۸ ثانیه گیر کرده. اول کجا را نگاه می‌کنی؟",
      context:
        "فروشگاه ۵۰ هزار محصول دارد و هر ثانیه هزاران درخواست صفحهٔ محصول و جست‌وجو می‌رسد.",
      options: [
        {
          id: "inspect-layers",
          label: "بررسی متریک هر لایه",
          description: "زمان پاسخ، بار دیتابیس و نرخ خطای سرویس‌ها را جداگانه ببین.",
          effects: { latency: -0.3, load: -3, errorRate: -2 },
          signals: { diagnosis: 4, architecture: 1 },
          outcome:
            "می‌بینی کوئری‌های تکراری محصولات پایگاه داده را اشباع کرده‌اند و سرویس وب تقریباً سالم است. حالا هدف واضح است.",
        },
        {
          id: "cache-everything",
          label: "کش کامل صفحه‌ها برای یک ساعت",
          description: "خروجی همهٔ صفحه‌ها را یک ساعت در کش نگه دار.",
          effects: { latency: -3.2, load: -28, errorRate: -6, integrity: -18, cost: 3 },
          signals: { architecture: 2, execution: 3 },
          outcome:
            "صفحه‌ها فوری باز شدند، اما قیمت و موجودی بعضی محصولات تا یک ساعت عقب می‌ماند؛ برای فروش ویژه خطرناک است.",
        },
        {
          id: "more-web-servers",
          label: "افزودن سرور وب",
          description: "چند سرور وب جدید اضافه کن.",
          effects: { latency: -1.4, load: -8, errorRate: -3, cost: 18 },
          signals: { architecture: 1, execution: 2 },
          outcome:
            "کمی از فشار کم شد، اما پایگاه داده همچنان گلوگاه است؛ ترافیک بیشتری به همان نقطهٔ تنگ می‌رسد.",
        },
        {
          id: "upgrade-db",
          label: "ارتقای قدرت دیتابیس",
          description: "پایگاه داده را روی سخت‌افزار قوی‌تر ببر.",
          effects: { latency: -1.8, load: -22, errorRate: -4, cost: 20 },
          signals: { execution: 2, reliability: 1 },
          outcome:
            "پایگاه داده نفس کشید و صفحه‌ها سریع‌تر شدند، اما این راه‌حل گران است و در پیک بعدی دوباره به سقف می‌خورد.",
        },
      ],
    },
    {
      id: "choose-cache-layer",
      prompt:
        "ترافیک جست‌وجو و صفحه‌های محصول بیشتر است. کدام لایه را بهینه می‌کنی؟",
      options: [
        {
          id: "edge-assets",
          label: "کش لبه برای فایل‌ها و تصاویر",
          description: "تصاویر و فایل‌های استاتیک را نزدیک کاربر از CDN سرو کن.",
          effects: { latency: -1.6, load: -10, errorRate: -2, cost: 4 },
          signals: { architecture: 3 },
          outcome:
            "حجم زیادی از ترافیک از دیتابیس برداشته شد و تصاویر سریع‌تر رسیدند؛ دادهٔ متغیر محصول همچنان از سرور می‌آید.",
        },
        {
          id: "short-search-cache",
          label: "کش نتایج جست‌وجو با TTL کوتاه",
          description: "نتیجهٔ فیلترهای پرتکرار را ۳۰ ثانیه کش کن.",
          effects: { latency: -1.9, load: -14, errorRate: -2, integrity: -2, cost: 3 },
          signals: { architecture: 2, diagnosis: 1 },
          outcome:
            "جست‌وجوها سریع شدند و بار دیتابیس افت کرد. فقط بعضی نتایج تا نیم دقیقه قدیمی می‌مانند.",
        },
        {
          id: "long-price-cache",
          label: "کش طولانی قیمت و موجودی",
          description: "قیمت و موجودی را یک ساعت کش کن تا دیتابیس راحت شود.",
          effects: { latency: -1.2, load: -8, errorRate: -1, integrity: -16, cost: 1 },
          signals: { execution: 2 },
          outcome:
            "بار دیتابیس کم شد، اما مشتری ممکن است قیمت قدیمی ببیند یا موجودی‌ای را ببیند که تمام شده است.",
        },
        {
          id: "fix-n-plus-one",
          label: "حذف کوئری‌های تکراری N+1",
          description: "کوئری‌های محصول را بازنویسی کن و درست کش کن.",
          effects: { latency: -1.3, load: -12, errorRate: -2 },
          signals: { diagnosis: 2, reliability: 2 },
          outcome:
            "تعداد کوئری‌ها به‌طور محسوسی کم شد و دادهٔ نمایش‌داده‌شده همچنان تازه است؛ کمی زمان توسعه گرفت.",
        },
      ],
    },
    {
      id: "cache-stampede",
      prompt:
        "هنگام پاک‌شدن کش، ناگهان همهٔ درخواست‌ها با هم به دیتابیس می‌روند (Cache Stampede). چه می‌کنی؟",
      options: [
        {
          id: "single-flight",
          label: "قفل بازسازی و تازه‌سازی تدریجی",
          description:
            "فقط یک درخواست کش را دوباره بسازد و بقیه منتظر همان مقدار بمانند.",
          effects: { latency: -1.5, load: -20, errorRate: -5, integrity: 4, cost: 2 },
          signals: { architecture: 3, reliability: 2 },
          outcome:
            "موج درخواست‌ها مهار شد و دیتابیس غرق نشد. کش بعدی هم بدون فشار زیاد پر می‌شود.",
        },
        {
          id: "stale-while-revalidate",
          label: "برگرداندن موقت کش قدیمی",
          description: "تا بازسازی کامل شود، نسخهٔ قبلی را با TTL کوتاه سرو کن.",
          effects: { latency: -1.2, load: -16, errorRate: -4, integrity: -6, cost: 1 },
          signals: { architecture: 2, execution: 2 },
          outcome:
            "سایت سریع ماند و به دیتابیس فشار نیامد، اما برای چند دقیقه دادهٔ کمی قدیمی نمایش داده شد.",
        },
        {
          id: "burst-db-capacity",
          label: "افزایش ناگهانی ظرفیت دیتابیس",
          description: "چند دقیقه منابع دیتابیس را بزرگ‌تر کن.",
          effects: { latency: -0.6, load: -15, errorRate: -3, cost: 22 },
          signals: { execution: 2 },
          outcome:
            "دیتابیس موج را تحمل کرد، اما هزینهٔ لحظه‌ای زیادی پرداختی و الگوی اصلی همچنان تکرارشدنی است.",
        },
        {
          id: "disable-cache",
          label: "خاموش‌کردن کش",
          description: "کش را کنار بگذار تا همه‌چیز مستقیم و تازه از دیتابیس بیاید.",
          effects: { latency: 1.5, load: 12, errorRate: 6, integrity: 2 },
          signals: { diagnosis: 1, reliability: 1 },
          outcome:
            "داده‌ها تازه ماندند، اما فشار به دیتابیس برگشت و صفحه‌ها دوباره کند شدند.",
        },
      ],
    },
    {
      id: "prepare-sale",
      prompt:
        "فروش ویژه ساعت ۲۰:۰۰ شروع می‌شود. برای اطمینان از تازگی قیمت‌ها و آمادگی سیستم چه می‌کنی؟",
      options: [
        {
          id: "load-test",
          label: "تست بار با سناریوی واقعی",
          description:
            "ترافیک فروش ویژه را شبیه‌سازی کن و روی تأخیر و خطا هشدار بگذار.",
          effects: { latency: -0.6, load: -6, errorRate: -4, integrity: 2, cost: 3 },
          signals: { diagnosis: 3, reliability: 2 },
          outcome:
            "قبل از شروع فروش می‌فهمی سیستم کجا کم می‌آورد و می‌توانی همان نقطه را تقویت کنی.",
        },
        {
          id: "warm-cache",
          label: "پیش‌گرمایش کش صفحه‌های پرطرفدار",
          description: "صفحه‌های مهم را قبل از هجوم کاربران در کش آماده کن.",
          effects: { latency: -1.4, load: -10, errorRate: -2, integrity: -2, cost: 5 },
          signals: { architecture: 2, execution: 2 },
          outcome:
            "لحظهٔ شروع فروش نرم‌تر شد، اما باید مراقب باشی قیمت‌های پیش‌گرم‌شده کهنه نمانند.",
        },
        {
          id: "graceful-degrade",
          label: "نسخهٔ سبک صفحه در فشار زیاد",
          description:
            "اگر دیتابیس کند شد، صفحهٔ سبک‌تر با اطلاعات ضروری نشان بده.",
          effects: { latency: -1, load: -8, errorRate: -6, cost: 2 },
          signals: { reliability: 3, architecture: 1 },
          outcome:
            "زیر فشار، کاربران باز هم صفحهٔ قابل‌استفاده می‌بینند و نرخ خطا پایین می‌آید؛ کمی از جزئیات صرف‌نظر می‌شود.",
        },
        {
          id: "double-everything",
          label: "دو برابر کردن همهٔ منابع",
          description: "برای اطمینان ظرفیت همهٔ لایه‌ها را دو برابر کن.",
          effects: { latency: -1.2, load: -16, errorRate: -3, cost: 25 },
          signals: { execution: 2 },
          outcome:
            "سیستم راحت‌تر نفس می‌کشد، اما هزینهٔ منابع بالا می‌رود؛ اگر گلوگاه دیگری باشد، این هزینه هدر می‌رود.",
        },
      ],
    },
  ],
  recommendedLessons: [
    {
      courseSlug: "system-design-basics",
      lessonSlug: "caching",
      title: "کش (Caching)",
    },
    {
      courseSlug: "system-design-basics",
      lessonSlug: "cdn-edge-caching",
      title: "CDN و کش لبه",
    },
  ],
  access: "PUBLIC",
  kind: "PUBLIC",
  requiredLessons: [],
} satisfies ArenaScenario;
