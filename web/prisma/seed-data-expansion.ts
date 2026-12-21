import { QuestionType } from "@prisma/client";
import type { SeedQuestion } from "./seed-data";

/**
 * Phase-1 question type variety: every lesson gets a fill-in-the-blank and a
 * concept-graded short-answer question in both quiz variants.
 *
 * `keyConcepts` format: `label|synonym|synonym`. Every concept group must be
 * represented in the learner's answer for it to score as correct.
 */
export const QUESTION_TYPE_ADDITIONS: Record<string, SeedQuestion[]> = {
  scalability: [
    {
      type: QuestionType.FILL_BLANK,
      prompt:
        "اگر به‌جای قوی‌ترکردن یک سرور، چند سرور جدید به مجموعه اضافه کنیم، مقیاس‌پذیری ______ انجام داده‌ایم.",
      explanation:
        "Scale Out یا مقیاس‌پذیری افقی یعنی افزودن تعداد سرورها و پخش بار بین آن‌ها؛ Scale Up یعنی قوی‌ترکردن همان یک سرور.",
      order: 3,
      acceptedAnswers: ["افقی", "horizontal", "scale out", "scaling out"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      prompt: "چرا در مقیاس‌پذیری افقی، Stateless بودن سرورها اهمیت زیادی دارد؟",
      explanation:
        "وقتی چند سرور داریم، هر درخواست ممکن است به هر سروری برسد؛ اگر نشست کاربر روی حافظهٔ یک سرور ذخیره شود، درخواست بعدی آن را پیدا نمی‌کند.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "Stateless|بدون وضعیت|بی‌حالت",
        "نشست|session|حافظه محلی",
        "هر سرور|هر نود|هر درخواست|پخش بار",
      ],
      options: [],
    },
    {
      type: QuestionType.FILL_BLANK,
      variant: 2,
      prompt:
        "افزودن RAM و CPU به همان سرور فعلی برای تحمل بار بیشتر، مقیاس‌پذیری ______ نام دارد.",
      explanation:
        "Scale Up یا مقیاس‌پذیری عمودی یعنی قوی‌ترکردن یک سرور؛ این روش در نهایت به سقف سخت‌افزاری می‌رسد.",
      order: 3,
      acceptedAnswers: ["عمودی", "vertical", "scale up", "scaling up"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      variant: 2,
      prompt:
        "چرا معمولاً مقیاس‌پذیری افقی انعطاف‌پذیرتر از مقیاس‌پذیری عمودی در نظر گرفته می‌شود؟",
      explanation:
        "مقیاس عمودی به سقف سخت‌افزاری یک سرور محدود است، ولی در مقیاس افقی می‌توان سرورهای بیشتری اضافه کرد و بار را بین آن‌ها پخش کرد.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "سقف|محدودیت|limit|سخت افزار",
        "سرور بیشتر|افزودن سرور|تعداد سرور|افقی|horizontal",
      ],
      options: [],
    },
  ],
  "load-balancing": [
    {
      type: QuestionType.FILL_BLANK,
      prompt:
        "الگویی که درخواست‌ها را به‌ترتیب بین سرورها می‌چرخاند، ______ نام دارد.",
      explanation:
        "Round Robin نوبتی بین سرورها می‌چرخد؛ برای سرورهایی با ظرفیت تقریباً برابر مناسب است.",
      order: 3,
      acceptedAnswers: ["Round Robin", "round-robin", "round robin", "رابین"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      prompt: "چرا Health Check در Load Balancer برای دسترس‌پذیری مهم است؟",
      explanation:
        "Health Check سرورهای خراب یا ناسالم را تشخیص می‌دهد و آن‌ها را از چرخهٔ توزیع ترافیک خارج می‌کند تا درخواست کاربر به سرور معیوب نرسد.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "سرور خراب|سرور معیوب|ناسالم|unhealthy|از کار",
        "خارج|حذف|چرخه|ترافیک|انتخاب نشود",
      ],
      options: [],
    },
    {
      type: QuestionType.FILL_BLANK,
      variant: 2,
      prompt:
        "الگویی که سروری با کمترین تعداد اتصال فعال را انتخاب می‌کند، ______ نام دارد.",
      explanation:
        "Least Connections برای درخواست‌های طولانی یا نامتوازن مناسب‌تر است، چون سروری که اتصال‌های فعال کمتری دارد انتخاب می‌شود.",
      order: 3,
      acceptedAnswers: [
        "Least Connections",
        "least connections",
        "کمترین اتصال",
      ],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      variant: 2,
      prompt: "Sticky Session در Load Balancer چیست و چه هزینه‌ای دارد؟",
      explanation:
        "در Sticky Session همان کاربر همیشه به سرور ثابتی هدایت می‌شود؛ این کار توزیع بار را نامتوازن می‌کند و مقیاس‌پذیری و تحمل خرابی را سخت‌تر می‌سازد.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "سرور ثابت|همان سرور|یک سرور ثابت|چسبنده|sticky",
        "نامتوازن|عدم تعادل|توزیع|محدود|چالش|هزینه",
      ],
      options: [],
    },
  ],
  caching: [
    {
      type: QuestionType.SHORT_TEXT,
      prompt:
        "چرا کش بدون سیاست Invalidation یا TTL می‌تواند دادهٔ کهنه به کاربر نشان دهد؟",
      explanation:
        "اگر نسخهٔ جدید در دیتابیس نوشته شود ولی ورودی کش باطل یا منقضی نشود، کاربران تا مدت نامشخص همان دادهٔ قدیمی را می‌بینند.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "کهنه|قدیمی|stale",
        "باطل|invalidat|انقضا|ttl|حذف",
      ],
      options: [],
    },
    {
      type: QuestionType.FILL_BLANK,
      prompt:
        "در الگوی ______، نوشتن هم‌زمان در کش و دیتابیس انجام می‌شود تا دادهٔ کش همیشه تازه بماند.",
      explanation:
        "Write Through نوشتن را هم‌زمان روی کش و دیتابیس انجام می‌دهد؛ خواندن سریع است ولی هر نوشتن هر دو لایه را درگیر می‌کند.",
      order: 5,
      acceptedAnswers: [
        "Write Through",
        "write-through",
        "write through",
        "نوشتن همزمان",
      ],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      variant: 2,
      prompt:
        "تفاوت اصلی Write Through و Cache Aside در زمان نوشتن داده چیست؟",
      explanation:
        "در Write Through نوشتن هم‌زمان در کش و دیتابیس انجام می‌شود؛ در Cache Aside نوشتن مستقیم در دیتابیس است و کش بعداً باطل یا پر می‌شود.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "هم زمان|همزمان|هر دو|Write Through",
        "مستقیم|باطل|بعد|Cache Aside|پاک",
      ],
      options: [],
    },
    {
      type: QuestionType.FILL_BLANK,
      variant: 2,
      prompt:
        "در الگوی ______، نوشتن مستقیم در دیتابیس انجام می‌شود و کش بعداً باطل یا در صورت نیاز پر می‌شود.",
      explanation:
        "در Cache Aside برنامه داده را مستقیم در دیتابیس می‌نویسد و پس از آن نسخهٔ کش را باطل می‌کند تا خواندن بعدی تازه باشد.",
      order: 5,
      acceptedAnswers: [
        "Cache Aside",
        "cache-aside",
        "cache aside",
        "کنار کش",
      ],
      options: [],
    },
  ],
  "message-queues": [
    {
      type: QuestionType.FILL_BLANK,
      prompt:
        "صف پیام کمک می‌کند کارهای سنگین به‌صورت ______ پردازش شوند و پاسخ به کاربر معطل نماند.",
      explanation:
        "پردازش غیرهم‌زمان یعنی درخواست کاربر بدون انتظار برای تمام‌شدن کار سنگین پاسخ می‌گیرد و پیام بعداً توسط مصرف‌کننده پردازش می‌شود.",
      order: 3,
      acceptedAnswers: [
        "غیرهمزمان",
        "غیر همزمان",
        "ناهمگام",
        "async",
        "asynchronous",
      ],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      prompt:
        "چرا وجود Message Queue برای مقیاس‌پذیری و تحمل خطا مفید است؟",
      explanation:
        "صف تولیدکننده و مصرف‌کننده را جدا می‌کند؛ پیام‌ها در صف بافر می‌شوند و اگر مصرف‌کننده موقتاً از کار بیفتد، کار از دست نمی‌رود و بعداً پردازش می‌شود.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "جدا|استقلال|decoupl|تولیدکننده|مصرف کننده",
        "صف|بافر|تجمع|ذخیره پیام|buffer",
      ],
      options: [],
    },
    {
      type: QuestionType.FILL_BLANK,
      variant: 2,
      prompt:
        "اگر صف ممکن است یک پیام را دوباره تحویل دهد، مصرف‌کننده باید ______ باشد تا اجرای تکراری نتیجه را تغییر ندهد.",
      explanation:
        "پردازش Idempotent یعنی اعمال دوبارهٔ یک پیام همان نتیجهٔ نهایی را می‌دهد و داده یا اثر تکراری نمی‌سازد.",
      order: 3,
      acceptedAnswers: ["Idempotent", "ایدومپوتنت", "خود تکرارپذیر"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      variant: 2,
      prompt: "Message Queue چگونه به Load Smoothing (هموارکردن بار) کمک می‌کند؟",
      explanation:
        "در ترافیک ناگهانی پیام‌ها در صف جمع می‌شوند و مصرف‌کننده با نرخ پایدار و کنترل‌شده آن‌ها را پردازش می‌کند؛ در نتیجه فشار یک‌باره به سرویس وارد نمی‌شود.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "صف|بافر|تجمع|ذخیره پیام",
        "نرخ|سرعت|کنترل|آرام|هموار|ترافیک|سرریز",
      ],
      options: [],
    },
  ],
  "databases-indexing": [
    {
      type: QuestionType.FILL_BLANK,
      prompt:
        "ساختار کمکی که جست‌وجوی سریع‌تر در ستون‌های جدول را ممکن می‌کند ______ نام دارد.",
      explanation:
        "ایندکس مانند فهرست کتاب است و بدون اسکن کل جدول، رکوردهای موردنظر را سریع‌تر پیدا می‌کند.",
      order: 3,
      acceptedAnswers: ["ایندکس", "index", "نمایه"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      prompt: "چرا افزودن ایندکس زیاد، سرعت نوشتن و فضای ذخیره‌سازی را بدتر می‌کند؟",
      explanation:
        "هر Insert یا Update باید ایندکس‌های مربوط را هم به‌روزرسانی کند؛ این کار نوشتن را کندتر می‌کند و هر ایندکس فضای دیسک و حافظهٔ بیشتری می‌گیرد.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "نوشتن|درج|به روزرسانی|به روز رسانی|insert|update",
        "فضا|حافظه|دیسک|ذخیره",
      ],
      options: [],
    },
    {
      type: QuestionType.FILL_BLANK,
      variant: 2,
      prompt:
        "در یک ایندکس ترکیبی، ترتیب ______ تعیین می‌کند جست‌وجو بتواند از ایندکس استفاده کند یا نه.",
      explanation:
        "در ایندکس ترکیبی ستون‌های اول نقش کلیدی دارند؛ اگر شرط جست‌وجو با ترتیب ستون‌ها هم‌خوان نباشد، ایندکس ممکن است استفاده نشود.",
      order: 3,
      acceptedAnswers: ["ستون‌ها", "ستون ها", "ستون", "columns"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      variant: 2,
      prompt: "چرا برای همهٔ ستون‌های یک جدول نباید ایندکس جداگانه ساخت؟",
      explanation:
        "هر ایندکس اضافه هزینهٔ نوشتن و فضای ذخیره‌سازی دارد و ایندکس‌هایی که در کوئری‌ها استفاده نمی‌شوند فقط سربار نگهداری ایجاد می‌کنند.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "نوشتن|درج|به روزرسانی|به روز رسانی|insert|update",
        "فضا|حافظه|دیسک|ذخیره",
      ],
      options: [],
    },
  ],
  "sharding-partitioning": [
    {
      type: QuestionType.FILL_BLANK,
      prompt:
        "در شاردینگ، توزیع افقی رکوردها بین نودها بر اساس ______ انجام می‌شود.",
      explanation:
        "Shard Key (کلید شارد) مشخص می‌کند هر رکورد روی کدام شارد ذخیره شود؛ انتخاب نامناسب آن باعث توزیع نامتوازن می‌شود.",
      order: 3,
      acceptedAnswers: ["Shard Key", "shard key", "کلید شارد", "کلید تقسیم"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      prompt: "چرا انتخاب shard key نامناسب می‌تواند به Hot Spot منجر شود؟",
      explanation:
        "اگر بخش بزرگی از درخواست‌ها یا داده‌ها به یک شارد خاص برسد، آن نود بیش از بقیه بار می‌گیرد و گلوگاه می‌شود؛ بقیهٔ شاردها هم بی‌استفاده می‌مانند.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "نامتوازن|نامتعادل|توزیع|یک شارد|یک نود|بخشی از داده",
        "shard key|کلید شارد|کلید",
      ],
      options: [],
    },
    {
      type: QuestionType.FILL_BLANK,
      variant: 2,
      prompt:
        "تقسیم داده بر اساس بازه‌های پیوستهٔ کلید (مثلاً شناسهٔ کاربر) ______ نام دارد.",
      explanation:
        "Range Partitioning داده را بر اساس بازهٔ مقادیر کلید تقسیم می‌کند و برای پرس‌وجوهای بازه‌ای مناسب است.",
      order: 3,
      acceptedAnswers: [
        "Range Partitioning",
        "range partitioning",
        "پارتیشن بندی بازه ای",
        "بازه ای",
        "range",
      ],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      variant: 2,
      prompt:
        "چرا تراکنش‌های چند-شاردی در مقایسه با یک دیتابیس واحد چالش‌برانگیزتر هستند؟",
      explanation:
        "در چند شارد باید چند نود با هم هماهنگ شوند تا تراکنش اتمیک بماند؛ تأخیر شبکه، خرابی یک نود و نیاز به پروتکل‌هایی مثل 2PC یا Saga این کار را پیچیده می‌کند.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "هماهنگ|هماهنگی|هماهنگ کننده|coordinator|دو فاز|saga|2pc",
        "اتمیک|سازگاری|consistency|خرابی|خطا|تاخیر",
      ],
      options: [],
    },
  ],
  "replication-consistency": [
    {
      type: QuestionType.FILL_BLANK,
      prompt:
        "در Replication از نوع Leader-Follower، درخواست‌های نوشتن باید به ______ ارسال شوند.",
      explanation:
        "در مدل Leader-Follower نوشتن فقط روی Leader انجام می‌شود و سپس تغییرات به Followerها تکرار می‌شود.",
      order: 3,
      acceptedAnswers: ["Leader", "لیدر", "رهبر", "نود اصلی", "اصلی"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      prompt:
        "چرا Replication ناهمزمان ممکن است باعث خواندن دادهٔ قدیمی از Replica شود؟",
      explanation:
        "در حالت ناهمزمان، Leader پاسخ نوشتن را قبل از رسیدن تغییر به Replica برمی‌گرداند؛ پس خواندن فوری از Replica ممکن است نسخهٔ قبلی داده را نشان دهد.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "تاخیر|lag|عقب|دیر",
        "replica|فالوور|follower|کپی",
      ],
      options: [],
    },
    {
      type: QuestionType.FILL_BLANK,
      variant: 2,
      prompt:
        "فاصلهٔ زمانی بین نوشتن روی Leader و رسیدن آن به Replica، ______ نام دارد.",
      explanation:
        "Replication Lag همان تأخیر تکرار است و هرچه بیشتر باشد احتمال خواندن دادهٔ کهنه از Replicaها بالاتر می‌رود.",
      order: 3,
      acceptedAnswers: [
        "Replication Lag",
        "replication lag",
        "تاخیر تکرار",
        "لگ تکرار",
      ],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      variant: 2,
      prompt:
        "در یک سیستم خواندنی-سنگین، چطور می‌توان از Read Replica بدون گرفتن دادهٔ ناسازگار استفاده کرد؟",
      explanation:
        "خواندن‌های معمول را می‌توان به Replicaها سپرد، اما برای داده‌های حساس به تازگی یا بلافاصله بعد از نوشتن باید از Leader خواند یا خواندن را با معیار تازگی همگام کرد.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "replica|کپی|فالوور|follower",
        "leader|اصلی|همگام|تازگی|تضمین",
      ],
      options: [],
    },
  ],
  "cap-tradeoffs": [
    {
      type: QuestionType.FILL_BLANK,
      prompt:
        "طبق قضیهٔ CAP، هنگام پارتیشن شبکه باید بین سازگاری و ______ یکی را انتخاب کنیم.",
      explanation:
        "در زمان پارتیشن شبکه نمی‌توان هم‌زمان سازگاری قوی (Consistency) و دسترس‌پذیری کامل (Availability) را تضمین کرد.",
      order: 3,
      acceptedAnswers: ["دسترس‌پذیری", "دسترس پذیری", "availability"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      prompt: "تفاوت رفتار یک سیستم CP و یک سیستم AP هنگام پارتیشن شبکه چیست؟",
      explanation:
        "سیستم CP برای حفظ سازگاری ممکن است درخواست را رد کند یا پاسخ ندهد؛ سیستم AP در دسترس می‌ماند ولی ممکن است دادهٔ کهنه برگرداند.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "CP|سازگاری|consistency",
        "AP|دسترس پذیری|دسترس‌پذیری|availability|در دسترس",
        "رد|خطا|کهنه|قدیمی|پاسخ ندهد|مسدود",
      ],
      options: [],
    },
    {
      type: QuestionType.FILL_BLANK,
      variant: 2,
      prompt:
        "سیستمی که هنگام پارتیشن در دسترس می‌ماند ولی ممکن است دادهٔ کهنه برگرداند، در دستهٔ ______ قرار می‌گیرد.",
      explanation:
        "سیستم AP در برابر پارتیشن دسترس‌پذیری را انتخاب می‌کند و ممکن است موقتاً دادهٔ ناسازگار یا کهنه برگرداند.",
      order: 3,
      acceptedAnswers: ["AP", "سیستم AP", "دسته AP"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      variant: 2,
      prompt:
        "PACELC چه چیزی را به بحث CAP اضافه می‌کند؟ (پاسخ را با اشاره به تأخیر بده)",
      explanation:
        "CAP فقط زمان پارتیشن را بررسی می‌کند؛ PACELC می‌گوید در نبود پارتیشن هم باید بین سازگاری و تأخیر (Latency) مصالحه کرد.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "تاخیر|latency|سرعت|زمان پاسخ",
        "پارتیشن|شبکه|network|سازگاری|consistency",
      ],
      options: [],
    },
  ],
  "cdn-edge-caching": [
    {
      type: QuestionType.FILL_BLANK,
      prompt:
        "برای حذف یا اعلام کهنه‌شدن یک فایل از کش CDN از عملیات ______ استفاده می‌شود.",
      explanation:
        "Purge یا Invalidation به CDN می‌گوید نسخهٔ کش‌شده را دور بریزد تا نسخهٔ تازه از سرور مبدأ خوانده شود.",
      order: 3,
      acceptedAnswers: ["Purge", "purge", "invalidation", "باطل سازی", "پاک سازی"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      prompt: "چرا CDN برای محتوای استاتیک و پاسخ‌های قابل‌کش API مفید است؟",
      explanation:
        "CDN محتوا را به نودهای لبه نزدیک کاربر می‌آورد، تأخیر را کم می‌کند و بار ترافیک روی سرور مبدأ را کاهش می‌دهد.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "لبه|نزدیک|فاصله|edge",
        "تاخیر|سرعت|کاهش بار|مبدا|origin|ترافیک",
      ],
      options: [],
    },
    {
      type: QuestionType.FILL_BLANK,
      variant: 2,
      prompt:
        "محتوایی که برای هر کاربر متفاوت است (مثل صفحهٔ شخصی) بهتر است در CDN با سیاست ______ ذخیره شود.",
      explanation:
        "پاسخ‌های شخصی‌سازی‌شده نباید در کش عمومی CDN بمانند؛ سیاست private یا no-store جلوی دیده‌شدن دادهٔ یک کاربر توسط دیگری را می‌گیرد.",
      order: 3,
      acceptedAnswers: [
        "no-store",
        "no store",
        "عدم کش",
        "کش نشود",
        "private",
        "خصوصی",
      ],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      variant: 2,
      prompt: "چرا انتخاب TTL بسیار طولانی برای همهٔ محتواها در CDN ریسک دارد؟",
      explanation:
        "اگر TTL خیلی طولانی باشد، محتوای کهنه مدت زیادی به کاربران نمایش داده می‌شود و تا انقضا یا Purge دستی، نسخهٔ تازه دیده نمی‌شود.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "کهنه|قدیمی|stale|به روزرسانی|به‌روزرسانی|قدیم",
        "مدت|زمان طولانی|ttl|باطل|purge|انقضا",
      ],
      options: [],
    },
  ],
  "rate-limiting-resilience": [
    {
      type: QuestionType.FILL_BLANK,
      prompt:
        "وقتی کلاینت از محدودیت نرخ عبور کند، سرور معمولاً کد وضعیت ______ را برمی‌گرداند.",
      explanation:
        "کد 429 Too Many Requests یعنی سهمیهٔ درخواست‌های کاربر در بازهٔ زمانی تمام شده و باید بعداً تلاش کند.",
      order: 3,
      acceptedAnswers: ["429", "Too Many Requests", "۴۲۹"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      prompt:
        "چرا Retry با Exponential Backoff بهتر از تلاش دوبارهٔ فوری است؟",
      explanation:
        "Exponential Backoff فاصلهٔ بین تلاش‌ها را بیشتر می‌کند تا سرویس فرصت بازیابی داشته باشد و بار اضافی و ازدحام روی سرویس خراب کمتر شود.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "فاصله|صبر|تاخیر|delay|backoff",
        "فشار|بار|شلوغی|ترافیک|overload|ازدحام",
      ],
      options: [],
    },
    {
      type: QuestionType.FILL_BLANK,
      variant: 2,
      prompt:
        "الگویی که پس از خطاهای متوالی، ارتباط با سرویس مقصد را موقتاً قطع می‌کند ______ نام دارد.",
      explanation:
        "Circuit Breaker پس از خطاهای پی‌درپی مدار را باز می‌کند و اجازه نمی‌دهد درخواست‌ها به سرویس خراب سرازیر شوند؛ بعد از مدتی مدار آزمایشی نیمه‌باز می‌شود.",
      order: 3,
      acceptedAnswers: [
        "Circuit Breaker",
        "circuit breaker",
        "قطع کننده مدار",
        "شکن مدار",
      ],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      variant: 2,
      prompt: "Idempotency در APIهای تحت شبکهٔ نامطمئن چه مشکلی را حل می‌کند؟",
      explanation:
        "اگر درخواست به‌خاطر Timeout یا Retry دوباره ارسال شود، API ایدمپوتنت فقط یک بار اثر را اعمال می‌کند و نتیجهٔ تکراری یا تغییر ناخواسته نمی‌سازد.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "تکرار|دوباره|retry|duplicate",
        "نتیجه|اثر|یک بار|تغییر نکند|تغییر ندهد",
      ],
      options: [],
    },
  ],
  "api-gateway": [
    {
      type: QuestionType.FILL_BLANK,
      prompt:
        "در معماری میکروسرویس، نقطهٔ ورود واحد برای مسیریابی، احراز هویت و محدودسازی نرخ ______ نام دارد.",
      explanation:
        "API Gateway درِ ورودی سیستم است و وظایف مشترک مثل مسیریابی، احراز هویت، Rate Limiting و تجمیع پاسخ را از سرویس‌های داخلی جدا می‌کند.",
      order: 3,
      acceptedAnswers: ["API Gateway", "api gateway", "درگاه API", "گیت وی"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      prompt: "چرا منطق کسب‌وکار اصلی نباید در API Gateway تکرار شود؟",
      explanation:
        "قرار دادن منطق دامنه در Gateway آن را به گلوگاه و محل وابستگی همهٔ سرویس‌ها تبدیل می‌کند؛ هر تغییر دامنه باید در دو جا هماهنگ شود و مرز مالکیت سرویس‌ها از بین می‌رود.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "تکرار|تکراری|duplicat|گلوگاه|bottleneck",
        "سرویس|میکروسرویس|متمرکز|وابستگی|coupling",
      ],
      options: [],
    },
    {
      type: QuestionType.FILL_BLANK,
      variant: 2,
      prompt:
        "روش صفحه‌بندی مناسب برای داده‌های بزرگ و در حال تغییر که به‌جای شماره صفحه از نشانهٔ آخرین رکورد استفاده می‌کند ______ نام دارد.",
      explanation:
        "Cursor Pagination با نشانهٔ آخرین آیتم صفحهٔ بعد را می‌خواند؛ چون Offset را رد نمی‌کند، با درج یا حذف رکوردها دچار جابه‌جایی و تکرار نمی‌شود.",
      order: 3,
      acceptedAnswers: [
        "Cursor Pagination",
        "cursor pagination",
        "صفحه بندی نشانگر",
        "cursor",
      ],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      variant: 2,
      prompt:
        "چرا Offset Pagination برای صفحه‌های عمیق و داده‌های در حال تغییر مشکل‌ساز است؟",
      explanation:
        "برای رسیدن به صفحه‌های عمیق باید تعداد زیادی رکورد رد شود که کند است؛ همچنین درج یا حذف هم‌زمان می‌تواند باعث تکرار یا جاافتادن ردیف‌ها شود.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "کند|هزینه|offset|skip|اسکن|رد",
        "تغییر|درج|حذف|تکراری|جا افتادن|جابه جایی|shift",
      ],
      options: [],
    },
  ],
  observability: [
    {
      type: QuestionType.FILL_BLANK,
      prompt:
        "ابزاری که مسیر یک درخواست را در چند سرویس با شناسهٔ همبستگی دنبال می‌کند ______ نام دارد.",
      explanation:
        "Distributed Tracing با Span و Trace ID مسیر درخواست را از سرویس اول تا آخر نشان می‌دهد و گلوگاه‌ها را پیدا می‌کند.",
      order: 3,
      acceptedAnswers: [
        "Distributed Tracing",
        "distributed tracing",
        "tracing",
        "ردیابی توزیع شده",
      ],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      prompt: "تفاوت Log، Metric و Trace را کوتاه توضیح بده.",
      explanation:
        "Log رویدادهای متنی و جزئیات یک اتفاق را ثبت می‌کند؛ Metric عددهای تجمیعی مثل نرخ خطا یا تأخیر است؛ Trace مسیر یک درخواست را در چند سرویس دنبال می‌کند.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "log|لاگ|گزارش رویداد",
        "metric|متریک|شاخص|عدد",
        "trace|تریس|مسیر|ردیابی",
      ],
      options: [],
    },
    {
      type: QuestionType.FILL_BLANK,
      variant: 2,
      prompt:
        "شاخصی که کیفیت واقعی سرویس را از دید کاربر اندازه می‌گیرد ______ نام دارد. (مخفف انگلیسی)",
      explanation:
        "SLI یا Service Level Indicator یک شاخص قابل اندازه‌گیری از تجربهٔ کاربر است؛ مثلاً درصد درخواست‌های موفق یا زمان پاسخ زیر آستانه.",
      order: 3,
      acceptedAnswers: ["SLI", "شاخص سطح سرویس", "شاخص"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      variant: 2,
      prompt:
        "چرا هشدار روی همهٔ افزایش‌های کوچک CPU باعث Alert Fatigue می‌شود؟",
      explanation:
        "وقتی هشدارهای بی‌اهمیت زیاد باشند، تیم عادت می‌کند آن‌ها را نادیده بگیرد و هشدارهای واقعی دربارهٔ خرابی یا نقض SLO هم گم می‌شوند.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "هشدار|alert|زیاد|مکرر|نویز|noise",
        "بی توجه|نادیده|خستگی|حساسیت|مهم|واقعی|slo|sli",
      ],
      options: [],
    },
  ],
  "distributed-transactions": [
    {
      type: QuestionType.FILL_BLANK,
      prompt:
        "در الگوی Saga، در صورت شکست یک مرحله، اثر مراحل قبلی با تراکنش ______ جبران می‌شود.",
      explanation:
        "هر مرحله در Saga یک تراکنش محلی است و در صورت خطا، مراحل قبلی با عملیات جبرانی (Compensating) به عقب برمی‌گردند.",
      order: 3,
      acceptedAnswers: ["جبرانی", "compensating", "جبران", "compensation"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      prompt: "چرا Saga در سیستم‌های توزیع‌شده به 2PC ترجیح داده می‌شود؟",
      explanation:
        "2PC تا پایان رأی‌گیری منابع را قفل می‌کند و با خرابی هماهنگ‌کننده مسدود می‌شود؛ Saga قفل طولانی ندارد، به هماهنگ‌کنندهٔ مرکزی وابسته نیست و دسترس‌پذیری و مقیاس‌پذیری بهتری می‌دهد.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "قفل|مسدود|blocking|lock",
        "دسترس پذیری|دسترس‌پذیری|availability|مقیاس|هماهنگ کننده|coordinator",
      ],
      options: [],
    },
    {
      type: QuestionType.FILL_BLANK,
      variant: 2,
      prompt:
        "الگویی که رویداد را در همان تراکنش دیتابیس در جدول ______ ذخیره می‌کند تا انتشار پیام از دست نرود، Outbox Pattern نام دارد.",
      explanation:
        "در Outbox Pattern تغییر دامنه و رویداد در یک تراکنش محلی در جدول Outbox نوشته می‌شوند؛ یک فرایند جدا رویدادهای ثبت‌شده را به صف منتشر می‌کند.",
      order: 3,
      acceptedAnswers: ["Outbox", "outbox", "اوت باکس", "صندوق خروجی"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      variant: 2,
      prompt:
        "Outbox Pattern چگونه تضمین می‌کند که رویداد و تغییر دیتابیس هر دو یا هیچ‌کدام ثبت شوند؟",
      explanation:
        "تغییر داده و درج رویداد در جدول Outbox داخل یک تراکنش اتمیک انجام می‌شوند؛ اگر تراکنش Commit شود هر دو ثبت شده‌اند و اگر شکست بخورد هیچ‌کدام ثبت نمی‌شود. انتشار بعدی پیام هم با تلاش دوباره انجام می‌شود.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "تراکنش|transaction|همزمان|اتمیک",
        "outbox|جدول|پیام|انتشار|ارسال",
      ],
      options: [],
    },
  ],
  "security-auth": [
    {
      type: QuestionType.FILL_BLANK,
      prompt:
        "استانداردی که روی OAuth 2.0 لایهٔ احراز هویت را با ID Token اضافه می‌کند ______ نام دارد.",
      explanation:
        "OpenID Connect (OIDC) روی OAuth 2.0 ساخته شده و با ID Token هویت کاربر را به برنامه اثبات می‌کند.",
      order: 3,
      acceptedAnswers: [
        "OpenID Connect",
        "openid connect",
        "OIDC",
        "اوپن آیدی کانکت",
      ],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      prompt:
        "چرا JWT وسیلهٔ مناسبی برای لغو فوری دسترسی نیست و چه جایگزینی وجود دارد؟",
      explanation:
        "JWT خودبسنده است و تا پایان اعتبار بدون مراجعه به سرور پذیرفته می‌شود؛ برای لغو فوری باید از Session سمت سرور، فهرست لغو توکن یا JWT کوتاه‌عمر همراه Refresh Token استفاده کرد.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "jwt|توکن|token",
        "لغو|باطل|revoke|فوری|اعتبار",
        "session|جلسه|دیتابیس|پایگاه|ذخیره|کوتاه|refresh",
      ],
      options: [],
    },
    {
      type: QuestionType.FILL_BLANK,
      variant: 2,
      prompt:
        "اگر بخواهیم دسترسی کاربر را همان لحظه باطل کنیم، بهتر است به‌جای توکن خودبسنده از ______ سمت سرور استفاده کنیم.",
      explanation:
        "Session در دیتابیس یا حافظهٔ سرور ذخیره می‌شود و با حذف آن، دسترسی کاربر فوراً قطع می‌شود.",
      order: 3,
      acceptedAnswers: ["Session", "جلسه", "نشست"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      variant: 2,
      prompt: "اصل کمترین اختیار (Least Privilege) را با یک مثال توضیح بده.",
      explanation:
        "هر کاربر یا سرویس باید فقط دسترسی‌هایی را داشته باشد که برای وظیفهٔ مشخصش لازم است؛ مثلاً سرویس ارسال ایمیل فقط به صف ایمیل دسترسی دارد و به دیتابیس کاربران دست نمی‌زند.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "کمترین|حداقل|کم",
        "دسترسی|اختیار|مجوز|permission",
        "لازم|مورد نیاز|وظیفه|کار|سرویس",
      ],
      options: [],
    },
  ],
  "realtime-systems": [
    {
      type: QuestionType.FILL_BLANK,
      prompt:
        "برای ارسال یک‌طرفهٔ اعلان‌ها از سرور به مرورگر روی HTTP، سبک‌ترین فناوری ______ است.",
      explanation:
        "Server-Sent Events (SSE) یک اتصال HTTP یک‌طرفه از سرور به کلاینت باز می‌کند و برای اعلان‌ها سبک‌تر از WebSocket است.",
      order: 3,
      acceptedAnswers: [
        "Server-Sent Events",
        "server sent events",
        "SSE",
        "رویدادهای ارسالی سرور",
      ],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      prompt: "چرا برای مقیاس‌دادن WebSocketها به Pub/Sub نیاز داریم؟",
      explanation:
        "اتصال هر کاربر به یک نمونهٔ سرور برقرار است؛ اگر پیام باید به کاربری برسد که روی نمونهٔ دیگری وصل است، سرورها از طریق Pub/Sub پیام را بین خود پخش می‌کنند.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "pub/sub|انتشار|اشتراک|کانال|پیام",
        "چند|نمونه|سرور|نود|مختلف",
      ],
      options: [],
    },
    {
      type: QuestionType.FILL_BLANK,
      variant: 2,
      prompt:
        "وقتی مصرف‌کننده از تولیدکنندهٔ داده کندتر است، باید با ______ جلوی انباشت بی‌مهار داده را گرفت.",
      explanation:
        "Backpressure به تولیدکننده سیگنال می‌دهد که سرعتش را کم کند تا صف‌ها و حافظهٔ مصرف‌کننده سرریز نشوند.",
      order: 3,
      acceptedAnswers: [
        "Backpressure",
        "backpressure",
        "فشار معکوس",
        "فشار برگشتی",
      ],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      variant: 2,
      prompt:
        "تفاوت Long Polling و WebSocket را از نظر مصرف اتصال و تأخیر توضیح بده.",
      explanation:
        "در Long Polling هر بار یک درخواست HTTP باز می‌ماند و بعد از پاسخ باید دوباره وصل شد؛ سربار سرآیندها و تأخیر اتصال مجدد دارد. WebSocket یک اتصال پایدار و دوطرفه با تأخیر کم و سربار کمتر است.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "long polling|longpoll|لانگ پولینگ",
        "websocket|وب سوکت|سوکت",
        "اتصال|تاخیر|سربار|باز|پایدار",
      ],
      options: [],
    },
  ],
  "search-personalization": [
    {
      type: QuestionType.FILL_BLANK,
      prompt:
        "در جست‌وجوی متنی، ایندکس ______ هر واژه را به فهرست اسنادی که آن را دارند نگاشت می‌کند.",
      explanation:
        "Inverted Index به‌جای مرور همهٔ اسناد برای هر واژه، فهرست اسناد حاوی هر واژه را نگه می‌دارد و جست‌وجو را سریع می‌کند.",
      order: 3,
      acceptedAnswers: ["معکوس", "inverted", "inverted index"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      prompt:
        "چرا جست‌وجو با الگوی LIKE '%واژه%' روی جدول بزرگ مقیاس‌پذیر نیست؟",
      explanation:
        "الگویی که با % شروع می‌شود معمولاً نمی‌تواند از ایندکس معمولی استفاده کند و مجبور است کل جدول را اسکن کند؛ در جدول بزرگ این کار بسیار کند و پرهزینه است.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "اسکن|کل جدول|full scan|کامل",
        "کند|هزینه|زمان|latency|ایندکس",
      ],
      options: [],
    },
    {
      type: QuestionType.FILL_BLANK,
      variant: 2,
      prompt:
        "در مسئلهٔ شروع سرد (Cold Start) کاربر تازه هنوز ______ رفتاری ندارد و باید از سیگنال‌های عمومی یا محتوایی استفاده کرد.",
      explanation:
        "کاربر تازه تاریخچهٔ تعامل یا کلیک ندارد؛ سیستم پیشنهاددهنده در Cold Start از محبوبیت عمومی، ویژگی‌های جمعیتی یا محتوای آیتم‌ها کمک می‌گیرد.",
      order: 3,
      acceptedAnswers: ["تاریخچه", "history", "سابقه", "داده رفتاری"],
      options: [],
    },
    {
      type: QuestionType.SHORT_TEXT,
      variant: 2,
      prompt:
        "چرا نرمال‌سازی متن (مثل یکسان‌سازی ی/ک عربی و فارسی و حذف فاصله‌های اضافی) برای دقت جست‌وجو مهم است؟",
      explanation:
        "نرمال‌سازی شکل‌های مختلف نوشتاری یک واژه را یکی می‌کند تا پرس‌وجوی کاربر با واژه‌های ایندکس‌شده تطبیق پیدا کند و نتیجه‌های بیشتری بازیابی شوند.",
      order: 4,
      acceptedAnswers: [],
      keyConcepts: [
        "یکسان سازی|یکسان|نرمال|normaliz|عربی|نیم فاصله|فاصله اضافه",
        "تطبیق|تطابق|بازیابی|پیدا|یافت|match|نتیجه",
      ],
      options: [],
    },
  ],
};
