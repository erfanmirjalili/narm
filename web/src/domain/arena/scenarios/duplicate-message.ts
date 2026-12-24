import { defineArenaMetrics } from "../metrics";
import type { ArenaScenario } from "../types";

/**
 * Scenario 3 — «پیام تکراری»
 * Concepts: at-least-once delivery, idempotency keys, ack timing, queue
 * backpressure, prioritisation and failure testing.
 */
export const duplicateMessageScenario = {
  slug: "duplicate-message",
  title: "پیام تکراری",
  englishTitle: "THE DUPLICATE MESSAGE",
  hook: "چرا هر پیام دو بار به دست کاربر می‌رسد؟",
  summary:
    "سرویس پیام‌رسان روی یک صف کار می‌کند و کاربران می‌گویند پیام‌ها را دو یا سه بار دریافت کرده‌اند. صف هم عقب افتاده است. از کجا شروع می‌کنی؟",
  durationLabel: "حدود ۳ دقیقه",
  metrics: defineArenaMetrics({
    latency: { label: "تأخیر تحویل پیام", initial: 7.5 },
    load: { label: "فشار صف پیام", initial: 88 },
    errorRate: { label: "خطای پردازش", initial: 24 },
    integrity: { label: "تحویل درست و یکتا", initial: 72 },
    cost: { label: "هزینهٔ منابع", initial: 35 },
  }),
  steps: [
    {
      id: "first-symptom",
      prompt:
        "کاربران می‌گویند یک پیام را دو یا سه بار دریافت کرده‌اند. اولین اقدام تو چیست؟",
      context:
        "سرویس پیام‌رسان روی صف کار می‌کند و چند مصرف‌کننده هم‌زمان پیام‌ها را پردازش می‌کنند.",
      options: [
        {
          id: "trace-retry",
          label: "بررسی مسیر retry و correlation id",
          description:
            "رد پیام را در لاگ‌ها دنبال کن و ببین کجا دوباره تحویل داده می‌شود.",
          effects: { latency: -0.2, load: -2, errorRate: -2, integrity: 2 },
          signals: { diagnosis: 4 },
          outcome:
            "می‌بینی پردازشگر بعد از کندی، پیش از ثبت نتیجه از دنیا می‌رود و صف همان پیام را دوباره تحویل می‌دهد. ریشه پیدا شد.",
        },
        {
          id: "pause-queue",
          label: "خاموش‌کردن موقت کل صف",
          description: "صف را نگه دار و پیام‌ها را دستی بررسی کن.",
          effects: { latency: 2, load: -24, errorRate: 5, integrity: 3, cost: 8 },
          signals: { execution: 2, reliability: 1 },
          outcome:
            "تکرار پیام‌ها موقتاً متوقف شد، اما تحویل پیام‌ها عقب افتاد و کار دستی هزینه برداشت.",
        },
        {
          id: "more-consumers",
          label: "افزودن مصرف‌کننده‌های بیشتر",
          description: "چون صف عقب افتاده، چند کارگر جدید اضافه کن.",
          effects: { latency: -1.8, load: -12, errorRate: 2, integrity: -6, cost: 14 },
          signals: { execution: 2, architecture: 1 },
          outcome:
            "تحویل سریع‌تر شد، اما مصرف‌کننده‌های بیشتر هم‌زمانی را بیشتر کردند و تکرار پیام‌ها بدتر شد.",
        },
        {
          id: "more-retries",
          label: "افزایش تعداد retry",
          description: "برای اطمینان از رسیدن پیام، تعداد تلاش‌ها را بیشتر کن.",
          effects: { latency: -0.4, load: 6, errorRate: 5, integrity: -12, cost: 4 },
          signals: { execution: 2 },
          outcome:
            "احتمال گم‌شدن پیام کمتر شد، اما هر خطای موقت حالا چند نسخهٔ تکراری هم می‌سازد.",
        },
      ],
    },
    {
      id: "duplicate-delivery",
      prompt:
        "مشخص شد وقتی پردازشگر کند می‌شود یا وسط کار قطع می‌شود، همان پیام دوباره از صف تحویل داده می‌شود. چه می‌کنی؟",
      options: [
        {
          id: "idempotency-key",
          label: "کلید Idempotency و ثبت نتیجه پیش از Ack",
          description:
            "هر پیام یک شناسهٔ یکتا داشته باشد و نتیجهٔ پردازش قبل از تأیید ذخیره شود.",
          effects: { latency: 0.3, load: 2, errorRate: -5, integrity: 14, cost: 3 },
          signals: { reliability: 4, architecture: 2 },
          outcome:
            "پردازش دوباره دیگر اثر تکراری ندارد؛ کمی بار ذخیره‌سازی بیشتر شد، اما تحویل یکتا قابل‌اتکا شد.",
        },
        {
          id: "ack-before-process",
          label: "Ack قبل از پردازش",
          description: "پیام را زودتر تأیید کن تا صف دوباره آن را نفرستد.",
          effects: { latency: -1, load: -8, errorRate: -2, integrity: -14, cost: -2 },
          signals: { execution: 3 },
          outcome:
            "تکرار ظاهراً کم شد، اما اگر پردازشگر وسط کار از کار بیفتد پیام برای همیشه گم می‌شود.",
        },
        {
          id: "shorter-timeout",
          label: "کاهش timeout پردازشگر",
          description: "پردازش را کوتاه‌تر کن تا سریع‌تر Ack شود.",
          effects: { latency: -0.8, load: -3, errorRate: 4, integrity: -6 },
          signals: { execution: 2 },
          outcome:
            "چرخهٔ صف سریع‌تر شد، اما پردازش‌های نیمه‌کاره بیشتری قطع می‌شوند و دوباره تحویل داده می‌شوند.",
        },
        {
          id: "longer-timeout",
          label: "افزایش timeout و کاهش retry",
          description: "به پردازشگر زمان بیشتری بده و کمتر دوباره تلاش کن.",
          effects: { latency: 0.6, load: -2, errorRate: -3, integrity: 6 },
          signals: { reliability: 2 },
          outcome:
            "تکرارهای ناشی از timeout کمتر شد، اما وقتی پردازشگر واقعاً قطع شود، بازیابی پیام کندتر طول می‌کشد.",
        },
      ],
    },
    {
      id: "queue-pressure",
      prompt:
        "صف عقب افتاده و کاربران منتظر اعلان‌ها هستند. چطور فشار را مدیریت می‌کنی؟",
      options: [
        {
          id: "priority-rate-limit",
          label: "اولویت‌بندی پیام‌ها و نرخ‌دهی مصرف‌کننده",
          description:
            "پیام‌های فوری و عادی را جدا کن و سرعت مصرف را کنترل کن.",
          effects: { latency: -2.4, load: -24, errorRate: -5, integrity: 4, cost: 2 },
          signals: { architecture: 2, reliability: 2 },
          outcome:
            "پیام‌های مهم زودتر رسیدند و صف قابل‌پیش‌بینی‌تر شد؛ ساختار پردازش هم تمیزتر شد.",
        },
        {
          id: "scale-consumers-again",
          label: "مصرف‌کننده‌های بیشتر بدون تغییر منطق",
          description: "فقط تعداد کارگرها را زیاد کن.",
          effects: { latency: -1.5, load: -14, errorRate: 2, integrity: -5, cost: 16 },
          signals: { execution: 2, architecture: 1 },
          outcome:
            "صف سریع‌تر خالی شد، اما هم‌زمانی بیشتر همان مشکل تکرار را دوباره تشدید کرد.",
        },
        {
          id: "drop-old-messages",
          label: "حذف پیام‌های قدیمی‌تر از ۱۰ دقیقه",
          description: "برای کم‌کردن صف، پیام‌های عقب‌افتاده را دور بریز.",
          effects: { latency: -2.2, load: -24, errorRate: -2, integrity: -10, cost: -2 },
          signals: { execution: 2 },
          outcome:
            "صف ناگهان سبک شد، اما بخشی از کاربران پیامشان را هرگز دریافت نکردند.",
        },
        {
          id: "bigger-queue",
          label: "بزرگ‌کردن صف و retry منظم",
          description: "ظرفیت صف را بیشتر کن و با فاصلهٔ منظم دوباره تلاش کن.",
          effects: { latency: 0.5, load: -6, errorRate: -2, integrity: 2, cost: 10 },
          signals: { reliability: 1, architecture: 1 },
          outcome:
            "فشار لحظه‌ای کم شد و پیام‌ها گم نشدند، اما صف بزرگ‌تر فقط زمان خرابی بعدی را طولانی‌تر می‌کند.",
        },
      ],
    },
    {
      id: "prevent-again",
      prompt:
        "بعد از آرام‌شدن صف، چه اقدامی برای جلوگیری از تکرار ماجرا انجام می‌دهی؟",
      options: [
        {
          id: "chaos-test",
          label: "تست هم‌زمانی و قطع مصرف‌کننده وسط پردازش",
          description:
            "عمداً پردازشگر را وسط کار قطع کن و ببین پیام تکراری یا گم می‌شود یا نه.",
          effects: { latency: -0.8, load: -6, errorRate: -5, integrity: 6, cost: 3 },
          signals: { diagnosis: 2, reliability: 3 },
          outcome:
            "مسیرهای خرابی واقعی را قبل از کاربران پیدا کردی و مطمئن شدی idempotency واقعاً کار می‌کند.",
        },
        {
          id: "duplicate-alerts",
          label: "هشدار روی نرخ تکرار و lag صف",
          description:
            "مانیتورینگ بساز تا اگر صف عقب افتاد یا تکرار بالا رفت زود بفهمی.",
          effects: { latency: -0.4, load: -6, errorRate: -2, integrity: 2, cost: 2 },
          signals: { diagnosis: 3, reliability: 1 },
          outcome:
            "از این به بعد زودتر از کاربران از مشکل باخبر می‌شوی؛ ریشه‌یابی هم سریع‌تر می‌شود.",
        },
        {
          id: "permanent-consumers",
          label: "افزایش دائمی مصرف‌کننده‌ها و ظرفیت صف",
          description: "همیشه چند کارگر و صف بزرگ‌تر آماده داشته باش.",
          effects: { latency: -1, load: -10, errorRate: -1, cost: 22 },
          signals: { execution: 2 },
          outcome:
            "ظرفیت بیشتری داری، اما هزینهٔ ثابت بالا می‌رود و منطق تکرار همچنان به تست وابسته است.",
        },
        {
          id: "document-idempotency",
          label: "مستندسازی الگوی Idempotency و بازبینی Ack/Retry",
          description:
            "الگو را در کد و مستندات تثبیت کن تا تیم بعدی هم درست پیاده‌سازی کند.",
          effects: { load: -1, errorRate: -3, integrity: 4, cost: 1 },
          signals: { reliability: 3, diagnosis: 1 },
          outcome:
            "قرارداد پردازش پیام روشن شد و احتمال برگشت این اشتباه در تغییرات بعدی کمتر شد.",
        },
      ],
    },
  ],
  recommendedLessons: [
    {
      courseSlug: "system-design-basics",
      lessonSlug: "message-queues",
      title: "صف پیام (Message Queue)",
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
      lessonSlug: "message-queues",
      title: "صف پیام (Message Queue)",
    },
    {
      courseSlug: "system-design-basics",
      lessonSlug: "rate-limiting-resilience",
      title: "Rate Limiting و تاب‌آوری",
    },
  ],
} satisfies ArenaScenario;
