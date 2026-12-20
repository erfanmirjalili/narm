export type SeedPetMistake = {
  id: string;
  lessonSlug: string | null;
  claim: string;
  prompt: string;
  explanation: string;
  takeaway: string;
  order: number;
  options: { text: string; isCorrect: boolean; order: number }[];
};

/**
 * Seeded Persian misconceptions the pet can state confidently. Every item is
 * linked to an existing lesson so answering it produces lesson evidence, and
 * every item has exactly one correct option. Upserted by stable id.
 */
export const PET_MISTAKE_SEED: SeedPetMistake[] = [
  {
    id: "pet_mistake_scale_out",
    lessonSlug: "scalability",
    claim: "برای Scale Out فقط کافی است رم همان سرور را بیشتر کنم!",
    prompt: "کدام گزینه واقعاً «Scale Out» (مقیاس‌پذیری افقی) است؟",
    explanation:
      "Scale Out یعنی افزودن سرورهای بیشتر و پخش بار بین آن‌ها؛ قوی‌ترکردن همان یک سرور Scale Up است.",
    takeaway: "افقی = سرور بیشتر، عمودی = سرور قوی‌تر.",
    order: 1,
    options: [
      { text: "اضافه‌کردن سرورهای بیشتر به مجموعه", isCorrect: true, order: 1 },
      { text: "افزایش رم همان سرور فعلی", isCorrect: false, order: 2 },
      { text: "تعویض CPU با مدل قوی‌تر", isCorrect: false, order: 3 },
      { text: "افزایش فضای دیسک همان سرور", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "pet_mistake_stateless",
    lessonSlug: "scalability",
    claim: "لازم نیست سرورها Stateless باشند؛ هر سرور می‌تواند نشست کاربر را روی خودش نگه دارد.",
    prompt: "چرا در مقیاس‌پذیری افقی طراحی Stateless مهم است؟",
    explanation:
      "وقتی چند سرور داریم، درخواست بعدی کاربر ممکن است به سرور دیگری برسد؛ نگه‌داشتن نشست روی یک سرور خاص مقیاس‌پذیری را سخت می‌کند.",
    takeaway: "وضعیت نشست را از سرور جدا کن تا هر سرور بتواند درخواست را پاسخ دهد.",
    order: 2,
    options: [
      {
        text: "چون درخواست کاربر ممکن است به هر سروری برسد و نشست نباید به یک سرور گره بخورد",
        isCorrect: true,
        order: 1,
      },
      { text: "چون Scale Out همیشه تعداد کاربران را کم می‌کند", isCorrect: false, order: 2 },
      { text: "چون فقط یک سرور اجازهٔ ذخیرهٔ نشست را دارد", isCorrect: false, order: 3 },
      { text: "چون Stateless بودن سرعت دیسک را بی‌نهایت می‌کند", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "pet_mistake_lb_health",
    lessonSlug: "load-balancing",
    claim: "Load Balancer فقط بار را پخش می‌کند و لازم نیست سلامت سرورها را بررسی کند.",
    prompt: "یکی از وظیفه‌های مهم Load Balancer علاوه بر پخش بار چیست؟",
    explanation:
      "اگر Load Balancer سرور خراب را از چرخه خارج نکند، بخشی از درخواست‌ها شکست می‌خورد؛ بررسی سلامت سرورها (Health Check) جلوی این مشکل را می‌گیرد.",
    takeaway: "پخش بار بدون بررسی سلامت، ترافیک را به سرور خراب هم می‌فرستد.",
    order: 3,
    options: [
      { text: "بررسی سلامت سرورها و کنار گذاشتن سرور خراب", isCorrect: true, order: 1 },
      { text: "ذخیرهٔ دائمی همهٔ داده‌های کاربران", isCorrect: false, order: 2 },
      { text: "اجرای کد برنامه روی همان سرور Load Balancer", isCorrect: false, order: 3 },
      { text: "حذف نیاز به چند سرور", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "pet_mistake_cache_writes",
    lessonSlug: "caching",
    claim: "وقتی داده در کش تغییر کرد، لازم نیست چیزی دربارهٔ کش قدیمی نگران باشیم؛ خودش همیشه تازه می‌ماند!",
    prompt: "اگر دادهٔ اصلی تغییر کند ولی کش به‌روز نشود، چه مشکلی پیش می‌آید؟",
    explanation:
      "کش ممکن است نسخهٔ قدیمی داده را نگه دارد؛ بدون انقضا یا به‌روزرسانی درست، کاربر دادهٔ ناسازگار می‌بیند.",
    takeaway: "کش تازه ماندن را باید طراحی کرد: TTL، invalidation یا write-through.",
    order: 4,
    options: [
      { text: "کاربر ممکن است دادهٔ قدیمی و ناسازگار ببیند", isCorrect: true, order: 1 },
      { text: "هیچ مشکلی نیست چون کش همیشه خودکار تازه می‌شود", isCorrect: false, order: 2 },
      { text: "دیتابیس اصلی دیگر قابل خواندن نیست", isCorrect: false, order: 3 },
      { text: "سرعت خواندن همیشه به صفر می‌رسد", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "pet_mistake_cache_everything",
    lessonSlug: "caching",
    claim: "هر داده‌ای را می‌توان بی‌محدودیت کش کرد؛ حافظهٔ کش و پاک‌سازی آن مهم نیست.",
    prompt: "چرا نمی‌توان بی‌برنامه همه‌چیز را در کش نگه داشت؟",
    explanation:
      "حافظهٔ کش محدود است و داده‌های کم‌مصرف یا به‌سرعت متغیر می‌توانند جای داده‌های پرکاربرد را بگیرند؛ سیاست انقضا و اندازهٔ کش لازم است.",
    takeaway: "کش یک سرمایهٔ محدود است؛ اولویت با داده‌های پرتکرار است.",
    order: 5,
    options: [
      {
        text: "چون کش محدود است و باید بین داده‌های پرکاربرد و سیاست انقضا تعادل برقرار کرد",
        isCorrect: true,
        order: 1,
      },
      { text: "چون کش کردن هر داده‌ای غیرقانونی است", isCorrect: false, order: 2 },
      { text: "چون فقط دیتابیس می‌تواند داده را در حافظه نگه دارد", isCorrect: false, order: 3 },
      { text: "چون داده‌های پرتکرار هرگز تغییر نمی‌کنند", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "pet_mistake_queue_sync",
    lessonSlug: "message-queues",
    claim: "صف پیام فقط وقتی مفید است که سرویس گیرنده بلافاصله پاسخ کار را بگیرد؛ در غیر این صورت فایده‌ای ندارد.",
    prompt: "مهم‌ترین فایدهٔ استفاده از Message Queue برای کارهای زمان‌بر چیست؟",
    explanation:
      "صف پیام کار را از درخواست اصلی جدا می‌کند (decoupling)؛ سرویس دهنده می‌تواند پاسخ سریع بدهد و کار در پس‌زمینه پردازش شود.",
    takeaway: "صف پیام وابستگی هم‌زمان بین سرویس‌ها را کم می‌کند و بار را هموار می‌کند.",
    order: 6,
    options: [
      {
        text: "جدا کردن کارهای زمان‌بر از مسیر درخواست و پردازش ناهم‌زمان آن‌ها",
        isCorrect: true,
        order: 1,
      },
      { text: "حذف کامل نیاز به ذخیرهٔ داده", isCorrect: false, order: 2 },
      { text: "پاسخ‌دادن هم‌زمان و تضمینی در میلی‌ثانیه به همهٔ مصرف‌کننده‌ها", isCorrect: false, order: 3 },
      { text: "کاهش تعداد پیام‌های سیستم به صفر", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "pet_mistake_queue_duplicates",
    lessonSlug: "message-queues",
    claim: "پیام‌ها در صف هرگز تکراری نمی‌شوند، پس لازم نیست مصرف‌کننده با پیام تکراری کنار بیاید.",
    prompt: "چرا مصرف‌کنندهٔ صف باید برای پیام تکراری آماده باشد؟",
    explanation:
      "در سیستم‌های توزیع‌شده، تحویل دوبارهٔ پیام ممکن است رخ دهد؛ طراحی Idempotent باعث می‌شود یک پیام چند بار اثر تکراری نگذارد.",
    takeaway: "مصرف‌کننده را Idempotent بساز تا تحویل تکراری، نتیجه را خراب نکند.",
    order: 7,
    options: [
      { text: "چون تحویل دوبارهٔ پیام ممکن است رخ دهد و پردازش باید Idempotent باشد", isCorrect: true, order: 1 },
      { text: "چون صف پیام هیچ‌وقت پیام را ذخیره نمی‌کند", isCorrect: false, order: 2 },
      { text: "چون مصرف‌کننده باید همهٔ پیام‌ها را هم‌زمان پردازش کند", isCorrect: false, order: 3 },
      { text: "چون پیام تکراری همیشه نشانهٔ خطای دائمی سرور است", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "pet_mistake_index_writes",
    lessonSlug: "databases-indexing",
    claim: "ایندکس فقط خواندن را سریع‌تر می‌کند و هیچ هزینه‌ای برای نوشتن ندارد!",
    prompt: "هزینهٔ اصلی اضافه‌کردن ایندکس روی یک جدول چیست؟",
    explanation:
      "هر ایندکس باید هنگام درج، به‌روزرسانی و حذف هم به‌روز شود؛ به همین دلیل ایندکس‌های زیاد نوشتن را کندتر و فضای بیشتری مصرف می‌کنند.",
    takeaway: "ایندکس خواندن را سریع و نوشتن را گران‌تر می‌کند؛ فقط برای ستون‌های لازم بساز.",
    order: 8,
    options: [
      { text: "به‌روزرسانی ایندکس‌ها در نوشتن‌ها هزینه و فضای بیشتری می‌گیرد", isCorrect: true, order: 1 },
      { text: "خواندن همیشه کندتر می‌شود", isCorrect: false, order: 2 },
      { text: "دیگر نمی‌توان در جدول داده نوشت", isCorrect: false, order: 3 },
      { text: "هیچ هزینه‌ای ندارد و می‌توان برای همهٔ ستون‌ها ایندکس ساخت", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "pet_mistake_index_prefix",
    lessonSlug: "databases-indexing",
    claim: "ایندکس روی (A, B) برای جست‌وجو فقط بر اساس B هم همان‌قدر کارآمد است.",
    prompt: "کدام عبارت دربارهٔ ایندکس ترکیبی (A, B) درست است؟",
    explanation:
      "در ایندکس ترکیبی، ترتیب ستون‌ها مهم است؛ معمولاً برای فیلتر بر اساس B بدون شرط روی A نمی‌توان از پیشوند ایندکس بهینه استفاده کرد.",
    takeaway: "در ایندکس ترکیبی، ستون‌های ابتدایی برای فیلترهای معمول باید درست انتخاب شوند.",
    order: 9,
    options: [
      { text: "ترتیب ستون‌ها مهم است و جست‌وجوی فقط B معمولاً بهینه از ایندکس استفاده نمی‌کند", isCorrect: true, order: 1 },
      { text: "خیر، ترتیب ستون‌ها هیچ اثری ندارد", isCorrect: false, order: 2 },
      { text: "ایندکس ترکیبی فقط برای نوشتن استفاده می‌شود", isCorrect: false, order: 3 },
      { text: "ایندکس ترکیبی هر جست‌وجویی را همیشه O(1) می‌کند", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "pet_mistake_sharding_vertical",
    lessonSlug: "sharding-partitioning",
    claim: "Sharding یعنی همان جدول را روی یک سرور قوی‌تر بزرگ کنیم؛ تقسیم داده بین سرورها لازم نیست.",
    prompt: "Sharding داده را چگونه مقیاس می‌دهد؟",
    explanation:
      "Sharding داده را بر اساس یک کلید (مثل شناسهٔ کاربر) به بخش‌های افقی تقسیم می‌کند که هرکدام روی سرور یا گره جداگانه‌ای قرار می‌گیرند.",
    takeaway: "Sharding = تقسیم افقی داده بین چند گره.",
    order: 10,
    options: [
      { text: "تقسیم افقی داده بر اساس یک کلید بین چند گره", isCorrect: true, order: 1 },
      { text: "ارتقای CPU و رم یک سرور واحد", isCorrect: false, order: 2 },
      { text: "کپی‌کردن کامل همهٔ داده روی همهٔ گره‌ها", isCorrect: false, order: 3 },
      { text: "حذف ایندکس‌ها برای سریع‌ترشدن خواندن", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "pet_mistake_replication_async",
    lessonSlug: "replication-consistency",
    claim: "وقتی از Replica ناهم‌زمان استفاده کنیم، خواندن از Replica همیشه جدیدترین نوشته را نشان می‌دهد.",
    prompt: "کدام ریسک Replication ناهم‌زمان (Asynchronous) است؟",
    explanation:
      "در replication ناهم‌زمان، نوشته ممکن است با کمی تأخیر به Replica برسد؛ بنابراین خواندن فوری از Replica می‌تواند دادهٔ قدیمی برگرداند.",
    takeaway: "Replica ناهم‌زمان تأخیر دارد؛ برای خواندن حساس، یکسانی را در نظر بگیر.",
    order: 11,
    options: [
      { text: "تأخیر Replication ممکن است باعث خواندن دادهٔ قدیمی شود", isCorrect: true, order: 1 },
      { text: "نوشتن در سرور اصلی کاملاً متوقف می‌شود", isCorrect: false, order: 2 },
      { text: "داده‌ها هرگز در سرور اصلی ذخیره نمی‌شوند", isCorrect: false, order: 3 },
      { text: "هیچ نسخهٔ پشتیبان یا Replica دیگری لازم نیست", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "pet_mistake_cap_all_three",
    lessonSlug: "cap-tradeoffs",
    claim: "در CAP می‌شود هم‌زمان هر سه ویژگی Consistency، Availability و Partition Tolerance را بی‌هیچ محدودیتی داشت.",
    prompt: "قضیهٔ CAP در یک سیستم توزیع‌شده با خطای شبکه چه می‌گوید؟",
    explanation:
      "در CAP وقتی پارتیشن شبکه رخ می‌دهد، باید بین Consistency و Availability یکی را انتخاب کرد؛ Partition Tolerance در سیستم توزیع‌شده فرض می‌شود.",
    takeaway: "CAP یک انتخاب در زمان پارتیشن است، نه سه‌تای کامل هم‌زمان.",
    order: 12,
    options: [
      { text: "هنگام بروز پارتیشن، بین Consistency و Availability باید یکی را فدا کرد", isCorrect: true, order: 1 },
      { text: "سیستم توزیع‌شده همیشه هر سه را هم‌زمان و کامل دارد", isCorrect: false, order: 2 },
      { text: "CAP دربارهٔ سرعت پردازش CPU است", isCorrect: false, order: 3 },
      { text: "Availability هیچ ربطی به خطای شبکه ندارد", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "pet_mistake_cdn_origin",
    lessonSlug: "cdn-edge-caching",
    claim: "CDN فقط برای ذخیرهٔ داده‌های شخصی کاربران در دیتابیس است و در کش کردن محتوای ثابت نقشی ندارد.",
    prompt: "نقش اصلی CDN در معماری وب چیست؟",
    explanation:
      "CDN محتوای ثابت را در گره‌های نزدیک به کاربر (Edge) کش می‌کند تا تأخیر و بار سرور اصلی کمتر شود.",
    takeaway: "CDN محتوای ثابت را از لبه به کاربر نزدیک می‌کند.",
    order: 13,
    options: [
      { text: "کش کردن محتوای ثابت در گره‌های لبه نزدیک به کاربر", isCorrect: true, order: 1 },
      { text: "جایگزینی کامل دیتابیس اصلی برای داده‌های مالی", isCorrect: false, order: 2 },
      { text: "اجرای منطق حساس پرداخت روی دستگاه کاربر", isCorrect: false, order: 3 },
      { text: "حذف کامل کش مرورگر و سرور", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "pet_mistake_retry_storm",
    lessonSlug: "rate-limiting-resilience",
    claim: "وقتی سرویس شلوغ شد، همهٔ کلاینت‌ها باید بلافاصله و بدون فاصله دوباره تلاش کنند تا سریع‌تر جواب بگیرند.",
    prompt: "بهترین کار برای جلوگیری از تشدید شلوغی هنگام خطای موقت سرویس چیست؟",
    explanation:
      "تلاش‌های فوری و پشت‌سرهم بار را بیشتر می‌کنند؛ Backoff نمایی همراه با Jitter و محدودیت نرخ، فشار را کنترل می‌کند.",
    takeaway: "خطای موقت را با Backoff و Jitter دوباره امتحان کن، نه با هجوم درخواست.",
    order: 14,
    options: [
      { text: "تلاش دوباره با تأخیر فزاینده و Jitter در کنار محدودیت نرخ", isCorrect: true, order: 1 },
      { text: "ارسال فوری بی‌وقفهٔ درخواست تا موفقیت", isCorrect: false, order: 2 },
      { text: "حذف کامل Rate Limiting از سیستم", isCorrect: false, order: 3 },
      { text: "افزایش نامحدود تعداد کلاینت‌ها بدون کنترل بار", isCorrect: false, order: 4 },
    ],
  },
];
