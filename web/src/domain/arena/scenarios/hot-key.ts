import { defineArenaMetrics } from "../metrics";
import type { ArenaScenario } from "../types";

/**
 * Scenario 4 — «کلید داغ»
 * Concepts: hot keys, cache stampede on expiry, request coalescing,
 * stale-while-revalidate, TTL jitter, per-key load shedding and prewarming.
 */
export const hotKeyScenario = {
  slug: "hot-key",
  title: "کلید داغ",
  englishTitle: "THE HOT KEY",
  hook: "یک محصول پرفروش، کل کش را زمین زد!",
  summary:
    "یک صفحهٔ محصول ناگهان ترند شده و هر ثانیه ده‌ها هزار درخواست به همان یک کلید کش می‌رسد. کش که منقضی شد، همهٔ درخواست‌ها با هم سراغ پایگاه داده رفتند. از کجا شروع می‌کنی؟",
  durationLabel: "حدود ۳ دقیقه",
  metrics: defineArenaMetrics({
    latency: { label: "زمان پاسخ صفحه", initial: 5.2 },
    load: { label: "بار پایگاه داده", initial: 92 },
    errorRate: { label: "خطای درخواست", initial: 14 },
    integrity: { label: "تازگی قیمت و موجودی", initial: 90 },
    cost: { label: "هزینهٔ منابع", initial: 40 },
  }),
  steps: [
    {
      id: "first-symptom",
      prompt:
        "فقط صفحهٔ یک محصول کند شده و بقیهٔ سایت تقریباً سالم است. اول چه چیزی را بررسی می‌کنی؟",
      context:
        "صفحهٔ محصول پرفروش در شبکه‌های اجتماعی ترند شده و ترافیک آن یک‌شبه چند برابر شده است.",
      options: [
        {
          id: "inspect-hot-key",
          label: "نرخ برخورد کش و کلیدهای پرتکرار",
          description:
            "ببین کدام کلید بیشترین درخواست را دارد و آیا کش همان لحظه منقضی شده است.",
          effects: { latency: -0.2, load: -2, errorRate: -2 },
          signals: { diagnosis: 4, architecture: 1 },
          outcome:
            "می‌بینی کش همین کلید در اوج ترافیک منقضی شده و هزاران درخواست هم‌زمان برای بازسازی آن به دیتابیس رفته‌اند. ریشه پیدا شد.",
        },
        {
          id: "scale-db",
          label: "بزرگ‌کردن فوری دیتابیس",
          description: "چند دقیقه ظرفیت دیتابیس را بیشتر کن تا فشار بخوابد.",
          effects: { latency: -1.4, load: -16, errorRate: -3, cost: 20 },
          signals: { execution: 2 },
          outcome:
            "فشار کمی کم شد، اما هزینه بالا رفت و الگوی موج درخواست‌ها همچنان تکرار می‌شود.",
        },
        {
          id: "restart-cache",
          label: "راه‌اندازی دوبارهٔ کش",
          description: "کش را خالی و از نو راه‌اندازی کن.",
          effects: { latency: 0.8, load: 8, errorRate: 4, integrity: 2 },
          signals: { execution: 1 },
          outcome:
            "کش خالی شد و همهٔ کلیدها با هم به دیتابیس هجوم بردند؛ چند دقیقه وضعیت بدتر شد.",
        },
        {
          id: "raise-ttl",
          label: "افزایش یک‌بارهٔ TTL همهٔ کلیدها",
          description: "زمان انقضای کش را برای همه چیز بیشتر کن.",
          effects: { latency: -0.6, load: -6, integrity: -6, cost: 1 },
          signals: { execution: 2 },
          outcome:
            "فشار لحظه‌ای کم شد، اما قیمت و موجودی بعضی محصولات دیرتر به‌روز می‌شوند.",
        },
      ],
    },
    {
      id: "expiry-stampede",
      prompt:
        "کلید داغ منقضی شد و همهٔ درخواست‌ها هم‌زمان کش را دوباره می‌سازند. چه می‌کنی؟",
      options: [
        {
          id: "single-flight",
          label: "ادغام درخواست‌ها (Single-flight)",
          description:
            "فقط یک درخواست کش را بازسازی کند و بقیه منتظر همان نتیجه بمانند.",
          effects: { latency: -1.2, load: -18, errorRate: -4, integrity: 3, cost: 2 },
          signals: { architecture: 3, reliability: 2 },
          outcome:
            "موج بازسازی مهار شد و دیتابیس فقط یک کوئری دید؛ بقیهٔ درخواست‌ها همان نتیجه را گرفتند.",
        },
        {
          id: "stale-while-revalidate",
          label: "سرو نسخهٔ قدیمی تا بازسازی",
          description: "نسخهٔ قبلی را با TTL کوتاه برگردان و در پس‌زمینه تازه‌سازی کن.",
          effects: { latency: -1.1, load: -14, errorRate: -3, integrity: -5, cost: 1 },
          signals: { architecture: 2, execution: 2 },
          outcome:
            "صفحه فوری باز شد و دیتابیس نفس کشید، اما برای چند لحظه قیمت یا موجودی کمی قدیمی نمایش داده شد.",
        },
        {
          id: "ttl-jitter",
          label: "افزودن جیتر به TTL کلیدها",
          description: "زمان انقضا را تصادفی پخش کن تا کلیدها هم‌زمان منقضی نشوند.",
          effects: { latency: -0.5, load: -10, errorRate: -2, cost: 1 },
          signals: { architecture: 2, reliability: 1 },
          outcome:
            "انقضای هم‌زمان کمتر شد، اما کلید داغ تنها هم می‌تواند موج بسازد؛ هنوز محافظ اصلی را نداری.",
        },
        {
          id: "disable-cache",
          label: "خاموش‌کردن کش کلید داغ",
          description: "برای اینکه داده همیشه تازه باشد، این کلید را از کش بردار.",
          effects: { latency: 1.6, load: 14, errorRate: 6, integrity: 2 },
          signals: { reliability: 1 },
          outcome:
            "داده تازه شد، اما هر بازدید مستقیم به دیتابیس رفت و فشار و تأخیر بدتر شد.",
        },
      ],
    },
    {
      id: "protect-hot-key",
      prompt:
        "ترند ادامه دارد و هنوز نمی‌توانی ظرفیت را بی‌نهایت بالا ببری. چطور از هستهٔ سیستم محافظت می‌کنی؟",
      options: [
        {
          id: "replicate-hot-key",
          label: "تکثیر کلید داغ روی چند شارد",
          description:
            "نسخه‌های خواندنی کلید داغ را با پسوند روی چند گره پخش کن.",
          effects: { latency: -1.2, load: -12, errorRate: -3, cost: 6 },
          signals: { architecture: 3, execution: 1 },
          outcome:
            "بار یک گره خاص شکسته شد و تأخیر افت کرد؛ کمی پیچیدگی نگهداری و هزینه اضافه شد.",
        },
        {
          id: "local-cache",
          label: "کش محلی کوتاه‌مدت در سرویس‌ها",
          description: "هر نمونهٔ سرویس کلید داغ را چند ثانیه در حافظهٔ خودش نگه دارد.",
          effects: { latency: -0.9, load: -10, errorRate: -2, integrity: -4, cost: 2 },
          signals: { architecture: 2, execution: 1 },
          outcome:
            "بیشتر درخواست‌ها بدون رفتن به کش مرکزی پاسخ گرفتند، اما هماهنگی تازگی داده کمی سخت‌تر شد.",
        },
        {
          id: "per-key-rate-limit",
          label: "محدودسازی نرخ به‌ازای هر کلید",
          description: "برای هر کلید سقف درخواست بگذار و در فشار، بار غیرضروری را بریز.",
          effects: { latency: -0.8, load: -10, errorRate: 3, integrity: 1 },
          signals: { reliability: 3, architecture: 1 },
          outcome:
            "هسته سالم ماند، اما بخشی از کاربران موقتاً پاسخ «بعداً دوباره تلاش کن» گرفتند.",
        },
        {
          id: "prewarm-only",
          label: "فقط پیش‌گرمایش دستی کش",
          description: "با اسکریپت، کلید داغ را قبل از هر موج دوباره پر کن.",
          effects: { latency: -0.4, load: -4, errorRate: -1, cost: 3 },
          signals: { execution: 2 },
          outcome:
            "برای موج‌های قابل‌پیش‌بینی کمک کرد، اما ترندهای ناگهانی را نمی‌توان از قبل حدس زد.",
        },
      ],
    },
    {
      id: "prevent-again",
      prompt:
        "بعد از فروکش‌کردن ترند، چه اقدامی می‌کنی تا «کلید داغ» دوباره سیستم را زمین نزند؟",
      options: [
        {
          id: "hot-key-monitoring",
          label: "پایش کلیدهای داغ و هشدار روی افت نرخ برخورد",
          description:
            "داشبورد و هشدار بساز تا قبل از بحران، کلید پرتکرار و افت کش را ببینی.",
          effects: { latency: -0.5, load: -6, errorRate: -3, cost: 2 },
          signals: { diagnosis: 3, reliability: 2 },
          outcome:
            "دفعهٔ بعد زودتر از کاربران متوجه موج می‌شوی و می‌توانی قبل از انقضا تصمیم بگیری.",
        },
        {
          id: "load-test-expiry",
          label: "تست بار روی لحظهٔ انقضای کش",
          description:
            "عمداً کلید داغ را در اوج بار منقضی کن و رفتار سیستم را بسنج.",
          effects: { latency: -0.4, load: -5, errorRate: -4, cost: 3 },
          signals: { diagnosis: 2, reliability: 3 },
          outcome:
            "مسیر بازسازی کش را قبل از ترند بعدی آزمودی و مطمئن شدی قفل و جیتر واقعاً کار می‌کنند.",
        },
        {
          id: "document-ttl-policy",
          label: "مستندسازی سیاست TTL و محافظت از کلید داغ",
          description:
            "الگوی ادغام درخواست، جیتر و کش لبه را در راهنما و کد تثبیت کن.",
          effects: { load: -2, errorRate: -2, integrity: 2, cost: 1 },
          signals: { architecture: 2, reliability: 2 },
          outcome:
            "تیم بعدی هم می‌داند کلید داغ را چطور امن کند و احتمال تکرار اشتباه کمتر شد.",
        },
        {
          id: "permanent-extra-capacity",
          label: "نگه‌داشتن دائمی ظرفیت اضافه",
          description: "برای اطمینان، همیشه چند برابر ظرفیت لازم نگه دار.",
          effects: { latency: -0.6, load: -8, errorRate: -2, cost: 24 },
          signals: { execution: 2 },
          outcome:
            "سیستم راحت‌تر نفس می‌کشد، اما هزینهٔ ثابت بالا می‌رود و محافظ اصلی همچنان وجود ندارد.",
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
      lessonSlug: "rate-limiting-resilience",
      title: "Rate Limiting و تاب‌آوری",
    },
  ],
  access: "LEARNER",
  kind: "TOPIC",
  requiredLessons: [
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
} satisfies ArenaScenario;
