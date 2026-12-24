import { defineArenaMetrics } from "../metrics";
import type { ArenaScenario } from "../types";

/**
 * Scenario 5 — «پرداخت دوبل»
 * Concepts: idempotency keys, unique payment intent constraints, distributed
 * transactions and sagas, outbox + reconciliation, backpressure and failure
 * testing around a payment provider.
 */
export const doubleChargeScenario = {
  slug: "double-charge",
  title: "پرداخت دوبل",
  englishTitle: "THE DOUBLE CHARGE",
  hook: "چرا از حساب بعضی کاربران دو بار پول کم شده؟",
  summary:
    "ساعت شلوغی است و درگاه پرداخت کند شده. کاربران می‌گویند یک سفارش را ثبت کرده‌اند اما دو بار از حسابشان کم شده و بعضی سفارش‌ها هم بین پرداخت و ثبت گم شده‌اند. از کجا شروع می‌کنی؟",
  durationLabel: "حدود ۳ دقیقه",
  metrics: defineArenaMetrics({
    latency: { label: "زمان پاسخ پرداخت", initial: 4.8 },
    load: { label: "بار پایگاه داده", initial: 78 },
    errorRate: { label: "خطای پرداخت", initial: 18 },
    integrity: { label: "درستی تراکنش مالی", initial: 68 },
    cost: { label: "هزینهٔ منابع", initial: 44 },
  }),
  steps: [
    {
      id: "first-symptom",
      prompt:
        "کاربران از کم‌شدن دو بار پول شکایت دارند. اولین اقدام تو چیست؟",
      context:
        "سرویس پرداخت چند نمونه دارد و درخواست‌های ناموفق به‌طور خودکار دوباره تلاش می‌شوند.",
      options: [
        {
          id: "trace-payment-intent",
          label: "ردگیری تراکنش‌ها با payment intent و شناسهٔ درخواست",
          description:
            "ببین هر تراکنش چند بار به درگاه رفته و کجا نتیجهٔ آن دوباره ثبت شده است.",
          effects: { latency: -0.2, load: -3, errorRate: -3, integrity: 4 },
          signals: { diagnosis: 4 },
          outcome:
            "می‌بینی یک درخواست پس از timeout دوباره ارسال شده و درگاه هر بار شارژ کرده، اما سرویس فقط یک بار نتیجه را ثبت کرده. ریشه پیدا شد.",
        },
        {
          id: "pause-payments",
          label: "خاموش‌کردن موقت کل پرداخت آنلاین",
          description: "درگاه را نگه دار تا از شارژ شدن بیشتر کاربران جلوگیری کنی.",
          effects: { latency: 2, load: -20, errorRate: 8, integrity: 2, cost: 6 },
          signals: { execution: 2, reliability: 1 },
          outcome:
            "شارژ دوبل متوقف شد، اما فروش هم خوابید و صف تراکنش‌های نامشخص بزرگ‌تر شد.",
        },
        {
          id: "more-retries",
          label: "افزایش تعداد تلاش دوباره و timeout کوتاه‌تر",
          description: "درگاه کند است؛ سریع‌تر دوباره تلاش کن تا کاربر منتظر نماند.",
          effects: { latency: 0.8, load: 6, errorRate: 6, integrity: -10, cost: 3 },
          signals: { execution: 2 },
          outcome:
            "پاسخ‌ها سریع‌تر برگشتند، اما هر timeout حالا احتمال شارژ دوباره را بیشتر کرد.",
        },
        {
          id: "scale-payment-service",
          label: "افزودن نمونه‌های بیشتر سرویس پرداخت",
          description: "چون ترافیک بالاست، چند replica جدید بالا بیاور.",
          effects: { latency: -0.8, load: -10, errorRate: 1, integrity: -4, cost: 14 },
          signals: { execution: 2, architecture: 1 },
          outcome:
            "فشار روی سرویس کم شد، اما چند نمونهٔ هم‌زمان همان درخواست تکراری را پردازش کردند.",
        },
      ],
    },
    {
      id: "duplicate-charge",
      prompt:
        "مشخص شد درخواست تکراری بعد از timeout دوباره به درگاه می‌رود و قطع‌شدن بین شارژ و ثبت هم تراکنش را نیمه‌کاره می‌گذارد. چه می‌کنی؟",
      options: [
        {
          id: "idempotency-key",
          label: "کلید Idempotency و قید یکتایی روی payment intent",
          description:
            "هر تلاش پرداخت یک شناسهٔ یکتا داشته باشد تا درگاه و پایگاه داده پرداخت ثانیه را رد کنند.",
          effects: { latency: 0.3, load: 2, errorRate: -6, integrity: 14, cost: 3 },
          signals: { reliability: 4, architecture: 2 },
          outcome:
            "تلاش تکراری همان نتیجهٔ قبلی را برمی‌گرداند و شارژ دوبل دیگر ثبت نمی‌شود؛ کمی بار ذخیره‌سازی بیشتر شد.",
        },
        {
          id: "mark-before-charge",
          label: "علامت‌گذاری تراکنش پیش از فراخوانی درگاه",
          description: "قبل از شارژ، وضعیت را «در حال پرداخت» ثبت کن تا صف سریع‌تر خالی شود.",
          effects: { latency: -0.4, load: -4, errorRate: -2, integrity: -12, cost: -2 },
          signals: { execution: 3 },
          outcome:
            "صف سریع‌تر جواب داد، اما اگر درگاه خطا بدهد یا فراخوانی قطع شود، تراکنش جا می‌ماند و واریزی کاربر مبهم می‌شود.",
        },
        {
          id: "saga-compensation",
          label: "Saga با جبران (Refund) و ثبت Outbox",
          description:
            "هر مرحلهٔ پرداخت را با compensating action همراه کن و رویداد را از Outbox منتشر کن.",
          effects: { latency: 0.6, load: 4, errorRate: -4, integrity: 10, cost: 6 },
          signals: { architecture: 3, reliability: 2 },
          outcome:
            "تراکنش‌های نیمه‌کاره جبران می‌شوند و رویدادها گم نمی‌شوند؛ طراحی کمی پیچیده‌تر و کندتر شد.",
        },
        {
          id: "shorter-timeout",
          label: "کوتاه‌کردن timeout و حذف انتظار",
          description: "زودتر به کاربر خطا بده تا درخواست معطل نماند.",
          effects: { latency: -0.8, load: -2, errorRate: 4, integrity: -6 },
          signals: { execution: 2 },
          outcome:
            "درخواست‌ها سریع‌تر بسته شدند، اما درگاه‌هایی که واقعاً شارژ کرده بودند بیشتر بی‌نتیجه ماندند.",
        },
      ],
    },
    {
      id: "reconcile-pressure",
      prompt:
        "درگاه کند شده و صف تراکنش‌های نامشخص بالا رفته است. چطور فشار را مدیریت می‌کنی؟",
      options: [
        {
          id: "outbox-reconciliation",
          label: "Outbox + کارگر آشتی‌ساز (Reconciliation) با اجرای idempotent",
          description:
            "وضعیت تراکنش‌ها را با درگاه تطبیق بده و refund خودکار را فقط یک بار اجرا کن.",
          effects: { latency: -1.4, load: -10, errorRate: -6, integrity: 12, cost: 4 },
          signals: { architecture: 3, reliability: 2 },
          outcome:
            "تراکنش‌های نامشخص تعیین‌تکلیف شدند و شارژهای اضافه اصلاح شد؛ کمی کار پردازشی پس‌زمینه اضافه شد.",
        },
        {
          id: "scale-database",
          label: "بزرگ‌کردن فوری پایگاه داده",
          description: "چند دقیقه ظرفیت دیتابیس را بیشتر کن تا فشار بخوابد.",
          effects: { latency: -0.8, load: -14, errorRate: -1, integrity: 1, cost: 18 },
          signals: { execution: 2 },
          outcome:
            "فشار روی دیتابیس کم شد، اما تراکنش‌های تکراری و نیمه‌کاره همچنان ثبت می‌شوند.",
        },
        {
          id: "fail-fast",
          label: "ردکردن تراکنش‌های مشکوک در ورودی",
          description: "هر درخواست دارای علامت هشدار را سریع برگردان تا بار کم شود.",
          effects: { latency: -1.8, load: -16, errorRate: 5, integrity: -5, cost: -2 },
          signals: { reliability: 2, execution: 2 },
          outcome:
            "هسته سبک شد، اما بخشی از کاربران واقعی هم بدون پرداخت برگشت خوردند و تجربه بدتر شد.",
        },
        {
          id: "bigger-queue",
          label: "بزرگ‌کردن صف بدون کارگر تطبیق",
          description: "تراکنش‌های نامشخص را در صف بزرگ‌تری نگه دار تا بعداً بررسی شوند.",
          effects: { latency: 0.4, load: -4, errorRate: 2, integrity: -4, cost: 8 },
          signals: { architecture: 1 },
          outcome:
            "فشار لحظه‌ای کم شد، اما تراکنش‌های مبهم روی هم انبار شدند و معلوم نیست کدام کاربر واقعاً شارژ شده است.",
        },
      ],
    },
    {
      id: "prevent-again",
      prompt:
        "بعد از آرام‌شدن وضعیت، چه اقدامی می‌کنی تا پرداخت دوبل دوباره رخ ندهد؟",
      options: [
        {
          id: "chaos-payment",
          label: "تست chaos با قطع‌کردن بین شارژ و ثبت",
          description:
            "عمداً سرویس را وسط تراکنش قطع کن و ببین idempotency و Saga واقعاً جلوی شارژ دوبل را می‌گیرند.",
          effects: { latency: -0.6, load: -5, errorRate: -5, integrity: 8, cost: 3 },
          signals: { diagnosis: 2, reliability: 3 },
          outcome:
            "مسیرهای خرابی واقعی را قبل از کاربران پیدا کردی و مطمئن شدی refund و replay درست کار می‌کنند.",
        },
        {
          id: "payment-monitoring",
          label: "پایش نرخ شارژ دوبل و تراکنش‌های نامعلوم",
          description:
            "داشبورد و هشدار بساز تا اگر نرخ شارژ تکراری بالا رفت قبل از شکایت کاربران بفهمی.",
          effects: { latency: -0.3, load: -5, errorRate: -3, integrity: 4, cost: 2 },
          signals: { diagnosis: 3, reliability: 1 },
          outcome:
            "از این به بعد زودتر از کاربران مشکل را می‌بینی و می‌توانی قبل از موج شکایت جلویش را بگیری.",
        },
        {
          id: "document-payment-patterns",
          label: "مستندسازی Idempotency، Outbox و Saga",
          description:
            "الگوهای پرداخت و قرارداد جبران را در کد و مستندات تیم تثبیت کن.",
          effects: { load: -2, errorRate: -3, integrity: 4, cost: 1 },
          signals: { architecture: 2, reliability: 2 },
          outcome:
            "تیم بعدی هم می‌داند پرداخت تکراری را چطور مهار کند و احتمال برگشت این اشتباه کمتر شد.",
        },
        {
          id: "permanent-capacity",
          label: "نگه‌داشتن دائمی ظرفیت اضافه برای پرداخت",
          description: "همیشه چند برابر ظرفیت لازم نگه دار تا درگاه کند نشود.",
          effects: { latency: -0.4, load: -8, errorRate: -1, integrity: -2, cost: 22 },
          signals: { execution: 2 },
          outcome:
            "پرداخت‌ها روان‌تر شدند، اما هزینهٔ ثابت بالا رفت و منطق idempotency هنوز تضمین اصلی نیست.",
        },
      ],
    },
  ],
  recommendedLessons: [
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
  ],
  access: "LEARNER",
  kind: "TOPIC",
  requiredLessons: [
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
  ],
} satisfies ArenaScenario;
