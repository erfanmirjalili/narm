import { QuestionType } from "@prisma/client";
import { QUESTION_TYPE_ADDITIONS } from "./seed-data-expansion";

export type SeedOption = {
  text: string;
  isCorrect: boolean;
  order: number;
};

export type SeedQuestion = {
  type: QuestionType;
  prompt: string;
  explanation: string;
  order: number;
  /** Quiz variant; 1 when omitted. All variants of a lesson need equal size. */
  variant?: number;
  options: SeedOption[];
  /** Optional conceptual feedback seeded by authors. */
  misconception?: string;
  takeaway?: string;
  /** Correct answers for FILL_BLANK and legacy exact-match SHORT_TEXT. */
  acceptedAnswers?: string[];
  /** `label|synonym|synonym` concept groups for concept-based SHORT_TEXT. */
  keyConcepts?: string[];
};

export type SeedLesson = {
  slug: string;
  title: string;
  content: string;
  order: number;
  xpReward: number;
  questions: SeedQuestion[];
};

export type SeedPlacementQuestion = {
  id: string;
  type: QuestionType;
  prompt: string;
  explanation: string;
  /** 1 = warm-up, 2 = intermediate, 3 = advanced. */
  difficulty: 1 | 2 | 3;
  order: number;
  options: SeedOption[];
};

const baseCourse = {
  slug: "system-design-basics",
  title: "مبانی طراحی سیستم",
  description:
    "از مقیاس‌پذیری و Load Balancing تا Caching و صف‌ها — با درس‌های کوتاه، کوییز و تمرین.",
  status: "PUBLISHED",
  lessons: [
    {
      slug: "scalability",
      title: "مقیاس‌پذیری (Scalability)",
      order: 1,
      xpReward: 10,
      content: `# مقیاس‌پذیری چیست؟

مقیاس‌پذیری یعنی توانایی سیستم برای پاسخ‌دادن به بار بیشتر بدون افت کیفیت.

## دو روش اصلی

- **Vertical Scaling (Scale Up):** قدرت یک سرور را زیاد می‌کنیم؛ مثلاً CPU یا RAM بیشتر.
- **Horizontal Scaling (Scale Out):** تعداد سرورها را زیاد می‌کنیم و بار را بین آن‌ها پخش می‌کنیم.

مقیاس‌پذیری افقی معمولاً انعطاف‌پذیرتر است، ولی نیاز به Load Balancer و طراحی Stateless دارد.`,
      questions: [
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt: "کدام گزینه نمونهٔ «Scale Out» (مقیاس‌پذیری افقی) است؟",
          explanation:
            "Scale Out یعنی افزودن سرورهای بیشتر به مجموعه؛ Scale Up یعنی قوی‌ترکردن یک سرور.",
          misconception:
            "فکر می‌کنم Scale Out یعنی قوی‌ترکردن همان یک سرور فعلی.",
          takeaway:
            "Scale Out یعنی سرورهای بیشتر؛ Scale Up یعنی سرور قوی‌تر.",
          order: 1,
          options: [
            {
              text: "اضافه‌کردن یک سرور جدید به مجموعه",
              isCorrect: true,
              order: 1,
            },
            { text: "ارتقای رم سرور فعلی", isCorrect: false, order: 2 },
            { text: "تعویض CPU با مدل قوی‌تر", isCorrect: false, order: 3 },
            { text: "افزایش فضای دیسک سرور", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt:
            "وقتی سیستم را افقی مقیاس می‌دهیم، کدام نیاز معمولاً جدی‌تر می‌شود؟",
          explanation:
            "با چند سرور، وضعیت کاربر نباید به یک سرور خاص گره بخورد؛ طراحی Stateless و Load Balancer لازم می‌شود.",
          misconception:
            "فکر می‌کنم در مقیاس افقی هم می‌توان نشست کاربر را روی یک سرور خاص نگه داشت.",
          takeaway:
            "در مقیاس افقی، نشست کاربر نباید به یک سرور گره بخورد.",
          order: 2,
          options: [
            {
              text: "طراحی Stateless و استفاده از Load Balancer",
              isCorrect: true,
              order: 1,
            },
            { text: "افزایش قدرت CPU فقط یک سرور", isCorrect: false, order: 2 },
            { text: "حذف کامل دیتابیس", isCorrect: false, order: 3 },
            { text: "کاهش تعداد کاربران", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt:
            "اگر RAM سرور فعلی را دو برابر کنیم تا بار بیشتری تحمل کند، چه نوع مقیاس‌پذیری انجام داده‌ایم؟",
          explanation:
            "قوی‌ترکردن همان یک سرور (CPU/RAM بیشتر) مقیاس‌پذیری عمودی یا Scale Up است؛ Scale Out یعنی افزودن سرور.",
          order: 1,
          options: [
            { text: "Scale Up (عمودی)", isCorrect: true, order: 1 },
            { text: "Scale Out (افقی)", isCorrect: false, order: 2 },
            { text: "Sharding", isCorrect: false, order: 3 },
            { text: "Caching", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt: "برای مقیاس‌پذیری افقی، کدام ویژگی سرورها ضروری‌تر است؟",
          explanation:
            "در Scale Out درخواست هر کاربر ممکن است به هر سروری برسد؛ پس وضعیت نشست نباید روی یک سرور خاص ذخیره شود.",
          order: 2,
          options: [
            { text: "Stateless بودن سرورها", isCorrect: true, order: 1 },
            { text: "ذخیرهٔ نشست روی دیسک هر سرور", isCorrect: false, order: 2 },
            { text: "استفاده از فقط یک سرور", isCorrect: false, order: 3 },
            { text: "اجرای همهٔ سرویس‌ها در یک پروسه", isCorrect: false, order: 4 },
          ],
        },
      ],
    },
    {
      slug: "load-balancing",
      title: "تعادل بار (Load Balancing)",
      order: 2,
      xpReward: 10,
      content: `# Load Balancing

Load Balancer ترافیک ورودی را بین چند سرور پخش می‌کند تا هیچ سروری بیش از حد شلوغ نشود.

## الگوریتم‌های رایج

- **Round Robin:** به‌ترتیب بین سرورها می‌چرخد.
- **Least Connections:** سروری را انتخاب می‌کند که کمترین اتصال فعال را دارد.
- **IP Hash:** بر اساس IP کاربر، سرور ثابتی انتخاب می‌کند.

**Health Check** باعث می‌شود سرور خراب از چرخه خارج شود.`,
      questions: [
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt: "وظیفهٔ اصلی Load Balancer چیست؟",
          explanation:
            "Load Balancer ترافیک را بین سرورها پخش می‌کند تا بار متعادل شود و دسترس‌پذیری بالا برود.",
          order: 1,
          options: [
            { text: "پخش ترافیک بین چند سرور", isCorrect: true, order: 1 },
            { text: "ذخیره‌سازی دائمی داده‌ها", isCorrect: false, order: 2 },
            { text: "کامپایل کد برنامه", isCorrect: false, order: 3 },
            { text: "رمزنگاری کل دیتابیس", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt:
            "کدام الگوریتم سروری را انتخاب می‌کند که کمترین اتصال فعال را دارد؟",
          explanation:
            "Least Connections به تعداد اتصال‌های فعال هر سرور نگاه می‌کند و سبک‌ترین را انتخاب می‌کند.",
          order: 2,
          options: [
            { text: "Least Connections", isCorrect: true, order: 1 },
            { text: "Round Robin", isCorrect: false, order: 2 },
            { text: "IP Hash", isCorrect: false, order: 3 },
            { text: "Random", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt: "کدام الگوریتم درخواست‌ها را به‌ترتیب بین سرورها می‌چرخاند؟",
          explanation:
            "Round Robin نوبتی است: هر درخواست به سرور بعدی در لیست می‌رود و بعد از آخرین سرور دوباره از اول شروع می‌شود.",
          order: 1,
          options: [
            { text: "Round Robin", isCorrect: true, order: 1 },
            { text: "Least Connections", isCorrect: false, order: 2 },
            { text: "IP Hash", isCorrect: false, order: 3 },
            { text: "Health Check", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt: "Health Check در Load Balancer چه کاری انجام می‌دهد؟",
          explanation:
            "Health Check وضعیت سرورها را بررسی می‌کند و سرور خراب را از چرخهٔ ترافیک خارج می‌کند تا درخواست‌ها به آن نرسند.",
          order: 2,
          options: [
            {
              text: "سرور خراب را از چرخهٔ ترافیک خارج می‌کند",
              isCorrect: true,
              order: 1,
            },
            { text: "ترافیک را رمزنگاری می‌کند", isCorrect: false, order: 2 },
            { text: "دیتابیس را بکاپ می‌گیرد", isCorrect: false, order: 3 },
            { text: "کد برنامه را کامپایل می‌کند", isCorrect: false, order: 4 },
          ],
        },
      ],
    },
    {
      slug: "caching",
      title: "کش (Caching)",
      order: 3,
      xpReward: 10,
      content: `# کش چیست؟

کش یک نسخهٔ سریع و نزدیک از داده را نگه می‌دارد تا درخواست‌های تکراری به منبع اصلی (دیتابیس) نرسند.

## الگوهای رایج

- **Cache Aside:** برنامه اول کش را می‌خواند؛ اگر نبود از دیتابیس می‌آورد و در کش می‌نویسد.
- **Write Through:** نوشتن هم‌زمان در کش و دیتابیس انجام می‌شود.
- **TTL:** هر ورودی بعد از مدت مشخص منقضی می‌شود تا داده کهنه نماند.

## نکتهٔ مهم

کش بدون استراتژی **Invalidation** می‌تواند دادهٔ قدیمی نشان دهد. همیشه مشخص کن چه زمانی و چگونه کش باطل می‌شود.`,
      questions: [
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt: "کدام الگو ابتدا کش را می‌خواند و در صورت نبود داده، از دیتابیس می‌آورد؟",
          explanation:
            "در Cache Aside برنامه ابتدا کش را بررسی می‌کند؛ در صورت Cache Miss داده را از منبع اصلی می‌خواند و در کش می‌گذارد.",
          order: 1,
          options: [
            { text: "Cache Aside", isCorrect: true, order: 1 },
            { text: "Write Through", isCorrect: false, order: 2 },
            { text: "Read Replica", isCorrect: false, order: 3 },
            { text: "Sharding", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          prompt: "کش بدون استراتژی Invalidation هرگز دادهٔ کهنه نشان نمی‌دهد.",
          explanation:
            "بدون باطل‌سازی یا TTL، ممکن است داده‌های قدیمی مدت طولانی در کش بمانند و به کاربر نمایش داده شوند.",
          order: 2,
          options: [
            { text: "درست", isCorrect: false, order: 1 },
            { text: "نادرست", isCorrect: true, order: 2 },
          ],
        },
        {
          type: QuestionType.SHORT_TEXT,
          prompt: "نام پارامتری که عمر یک ورودی کش را مشخص می‌کند چیست؟ (مخفف انگلیسی)",
          explanation:
            "TTL (Time To Live) می‌گوید یک ورودی کش چه مدت معتبر بماند و بعد از آن منقضی شود.",
          order: 3,
          acceptedAnswers: ["TTL", "Time To Live", "زمان بقا"],
          options: [],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt: "در الگوی Write Through، نوشتن داده کجا انجام می‌شود؟",
          explanation:
            "در Write Through همان لحظه هم در کش و هم در دیتابیس می‌نویسیم؛ خواندن بعدی سریع است ولی نوشتن کمی کندتر می‌شود.",
          order: 1,
          options: [
            { text: "هم‌زمان در کش و دیتابیس", isCorrect: true, order: 1 },
            { text: "فقط در کش", isCorrect: false, order: 2 },
            { text: "فقط در دیتابیس", isCorrect: false, order: 3 },
            { text: "فقط در حافظهٔ مرورگر", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          variant: 2,
          prompt: "TTL باعث می‌شود یک ورودی کش بعد از مدت مشخص منقضی شود.",
          explanation:
            "TTL یا Time To Live عمر ورودی کش را تعیین می‌کند و بعد از آن، داده دوباره از منبع اصلی خوانده می‌شود.",
          order: 2,
          options: [
            { text: "درست", isCorrect: true, order: 1 },
            { text: "نادرست", isCorrect: false, order: 2 },
          ],
        },
        {
          type: QuestionType.SHORT_TEXT,
          variant: 2,
          prompt:
            "نام الگوی کشی که برنامه ابتدا کش را می‌خواند و در صورت نبود داده از دیتابیس می‌آورد چیست؟ (انگلیسی)",
          explanation:
            "Cache Aside رایج‌ترین الگو است: خواندن از کش، و در صورت Cache Miss خواندن از دیتابیس و پرکردن کش.",
          order: 3,
          acceptedAnswers: ["Cache Aside", "cache-aside", "cache aside"],
          options: [],
        },
      ],
    },
    {
      slug: "message-queues",
      title: "صف پیام (Message Queue)",
      order: 4,
      xpReward: 10,
      content: `# Message Queue

صف پیام تولیدکننده (Producer) را از مصرف‌کننده (Consumer) جدا می‌کند. پیام‌ها در صف می‌مانند تا مصرف‌کننده آمادهٔ پردازش باشد.

## چرا استفاده می‌کنیم؟

- **جداکردن سرویس‌ها:** ارسال ایمیل یا پردازش تصویر لازم نیست پاسخ درخواست کاربر را کند کند.
- **تحمل فشار:** در ترافیک بالا پیام‌ها در صف می‌مانند و بعداً پردازش می‌شوند.
- **تلاش دوباره:** اگر مصرف‌کننده شکست بخورد، پیام از دست نمی‌رود.

## چالش‌ها

پردازش **Idempotent** مهم است؛ چون ممکن است یک پیام بیش از یک بار تحویل داده شود.`,
      questions: [
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt: "مزیت اصلی استفاده از Message Queue چیست؟",
          explanation:
            "صف، تولیدکننده و مصرف‌کننده را جدا می‌کند تا کارهای سنگین به‌صورت غیرهم‌زمان و بدون کندکردن درخواست کاربر انجام شوند.",
          order: 1,
          options: [
            { text: "جداکردن تولیدکننده از مصرف‌کننده و پردازش غیرهم‌زمان", isCorrect: true, order: 1 },
            { text: "حذف نیاز به دیتابیس", isCorrect: false, order: 2 },
            { text: "کاهش تعداد سرورها به یک سرور", isCorrect: false, order: 3 },
            { text: "اجرای همهٔ کارها به‌صورت هم‌زمان", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt: "اگر یک پیام بیش از یک بار تحویل داده شود، مصرف‌کننده باید چه ویژگی‌ای داشته باشد؟",
          explanation:
            "پردازش Idempotent یعنی اجرای دوبارهٔ همان پیام، نتیجهٔ نهایی را تغییر نمی‌دهد و داده تکراری نمی‌سازد.",
          order: 2,
          options: [
            { text: "Idempotent", isCorrect: true, order: 1 },
            { text: "Stateless", isCorrect: false, order: 2 },
            { text: "Synchronous", isCorrect: false, order: 3 },
            { text: "Vertical", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt: "Message Queue بیشتر کدام نوع ارتباط بین تولیدکننده و مصرف‌کننده را ممکن می‌کند؟",
          explanation:
            "تولیدکننده پیام را در صف می‌گذارد و مصرف‌کننده بعداً آن را پردازش می‌کند؛ این یعنی ارتباط غیرهم‌زمان (Asynchronous).",
          order: 1,
          options: [
            { text: "ارتباط غیرهم‌زمان (Asynchronous)", isCorrect: true, order: 1 },
            { text: "ارتباط هم‌زمان و بلادرنگ", isCorrect: false, order: 2 },
            { text: "ارتباط فقط از طریق دیتابیس", isCorrect: false, order: 3 },
            { text: "ارتباط فقط با یک کاربر", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt: "چرا صف پیام به تحمل فشار (Load Smoothing) کمک می‌کند؟",
          explanation:
            "در ترافیک بالا پیام‌ها در صف منتظر می‌مانند و مصرف‌کننده با سرعت خودش آن‌ها را پردازش می‌کند؛ درخواست کاربر هم معطل پردازش سنگین نمی‌شود.",
          order: 2,
          options: [
            {
              text: "پیام‌ها در صف می‌مانند و بعداً پردازش می‌شوند",
              isCorrect: true,
              order: 1,
            },
            { text: "همهٔ پیام‌ها فوراً و هم‌زمان اجرا می‌شوند", isCorrect: false, order: 2 },
            { text: "صف نیاز به دیتابیس را حذف می‌کند", isCorrect: false, order: 3 },
            { text: "صف تعداد سرورها را به یک سرور کاهش می‌دهد", isCorrect: false, order: 4 },
          ],
        },
      ],
    },
    {
      slug: "databases-indexing",
      title: "دیتابیس و ایندکس (Databases & Indexing)",
      order: 5,
      xpReward: 10,
      content: `# دیتابیس و ایندکس

ایندکس یک ساختار کمکی (معمولاً B-Tree) است که دیتابیس را از جستجوی کل جدول (Full Table Scan) نجات می‌دهد.

## نکته‌های مهم

- **هزینهٔ نوشتن:** هر ایندکس اضافه، درج و به‌روزرسانی را کندتر می‌کند.
- **ایندکس ترکیبی:** ترتیب ستون‌ها مهم است؛ ایندکس \`(a, b)\` برای فیلتر روی \`a\` و \`a+b\` مفید است.
- **ایندکس پوشش‌دهنده:** اگر همهٔ ستون‌های لازم در ایندکس باشند، خواندن جدول اصلی کمتر می‌شود.`,
      questions: [
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt: "ایندکس در دیتابیس عمدتاً چه کاری انجام می‌دهد؟",
          explanation:
            "ایندکس یک ساختار جستجوی کمکی است که پیدا کردن ردیف‌ها را بدون خواندن کل جدول سریع‌تر می‌کند.",
          order: 1,
          options: [
            {
              text: "سریع‌ترکردن جستجو با یک ساختار کمکی",
              isCorrect: true,
              order: 1,
            },
            { text: "حذف نیاز به کلید اصلی", isCorrect: false, order: 2 },
            { text: "فشرده‌کردن خودکار همهٔ داده‌ها", isCorrect: false, order: 3 },
            { text: "جلوگیری از نوشتن در جدول", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          prompt: "افزودن ایندکس، سرعت نوشتن را همیشه بیشتر می‌کند.",
          explanation:
            "هر ایندکس باید در درج و به‌روزرسانی هم به‌روز شود؛ بنابراین تعداد ایندکس‌های زیاد می‌تواند نوشتن را کندتر کند.",
          order: 2,
          options: [
            { text: "درست", isCorrect: false, order: 1 },
            { text: "نادرست", isCorrect: true, order: 2 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt: "در یک ایندکس ترکیبی، چه چیزی بر کارایی جستجو اثر می‌گذارد؟",
          explanation:
            "در ایندکس ترکیبی، ترتیب ستون‌ها تعیین می‌کند دیتابیس بتواند از ایندکس برای کدام فیلترها استفاده کند.",
          order: 1,
          options: [
            { text: "ترتیب ستون‌های ایندکس", isCorrect: true, order: 1 },
            { text: "رنگ رابط کاربری", isCorrect: false, order: 2 },
            { text: "نام جدول", isCorrect: false, order: 3 },
            { text: "تعداد کاربران آنلاین", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          variant: 2,
          prompt: "برای هر ستون جدول باید همیشه یک ایندکس جدا بسازیم.",
          explanation:
            "ایندکس اضافه هزینهٔ ذخیره‌سازی و نوشتن دارد؛ فقط ستون‌هایی که در جستجو و مرتب‌سازی استفاده می‌شوند ایندکس می‌خواهند.",
          order: 2,
          options: [
            { text: "درست", isCorrect: false, order: 1 },
            { text: "نادرست", isCorrect: true, order: 2 },
          ],
        },
      ],
    },
    {
      slug: "sharding-partitioning",
      title: "شاردینگ و پارتیشن‌بندی (Sharding & Partitioning)",
      order: 6,
      xpReward: 10,
      content: `# شاردینگ و پارتیشن‌بندی

وقتی داده از ظرفیت یک نود بیشتر می‌شود، آن را بین چند نود تقسیم می‌کنیم.

## مفهوم‌ها

- **Sharding:** تقسیم افقی داده بین چند دیتابیس یا نود مستقل.
- **Shard Key:** کلیدی که مشخص می‌کند هر رکورد روی کدام شارد برود.
- **Hot Spot:** وقتی یک شارد بار بیشتری از بقیه می‌گیرد؛ معمولاً نتیجهٔ shard key نامناسب است.
- **Range / Hash:** دو روش رایج توزیع داده بر اساس بازه یا هش کلید.

انتخاب shard key خوب باید توزیع یکنواخت بدهد و کوئری‌های رایج را به یک شارد محدود کند.`,
      questions: [
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt: "شاردینگ (Sharding) چیست؟",
          explanation:
            "در شاردینگ داده‌ها به‌صورت افقی بین چند نود مستقل تقسیم می‌شوند تا هر نود بخشی از بار را تحمل کند.",
          order: 1,
          options: [
            { text: "تقسیم داده بین چند نود مستقل", isCorrect: true, order: 1 },
            { text: "قوی‌ترکردن CPU یک سرور", isCorrect: false, order: 2 },
            { text: "کپی‌کردن همهٔ داده روی هر نود", isCorrect: false, order: 3 },
            { text: "حذف ایندکس‌های دیتابیس", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          prompt: "انتخاب shard key نامناسب می‌تواند باعث Hot Spot شود.",
          explanation:
            "اگر shard key توزیع یکنواخت ندهد، یک شارد بار بیشتری می‌گیرد و به گلوگاه تبدیل می‌شود.",
          order: 2,
          options: [
            { text: "درست", isCorrect: true, order: 1 },
            { text: "نادرست", isCorrect: false, order: 2 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt: "کدام روش، داده را بر اساس بازهٔ کلید تقسیم می‌کند؟",
          explanation:
            "Range Partitioning داده را بر اساس بازه‌های پیوستهٔ کلید (مثلاً تاریخ) بین پارتیشن‌ها تقسیم می‌کند.",
          order: 1,
          options: [
            { text: "Range Partitioning", isCorrect: true, order: 1 },
            { text: "Round Robin", isCorrect: false, order: 2 },
            { text: "Cache Aside", isCorrect: false, order: 3 },
            { text: "Write Through", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          variant: 2,
          prompt: "در یک سیستم شاردشده، همهٔ تراکنش‌ها بدون هیچ هزینه‌ای بین همهٔ شاردها اجرا می‌شوند.",
          explanation:
            "تراکنش روی چند شارد معمولاً گران و پیچیده است؛ طراحی خوب تلاش می‌کند داده‌های مرتبط را در یک شارد نگه دارد.",
          order: 2,
          options: [
            { text: "درست", isCorrect: false, order: 1 },
            { text: "نادرست", isCorrect: true, order: 2 },
          ],
        },
      ],
    },
    {
      slug: "replication-consistency",
      title: "تکرار و سازگاری (Replication & Consistency)",
      order: 7,
      xpReward: 10,
      content: `# تکرار و سازگاری

Replication یعنی نگه‌داشتن کپی از داده روی چند نود برای تحمل خطا و پخش بار خواندن.

## الگوی رایج

- **Leader:** نوشتن‌ها را می‌پذیرد.
- **Follower / Read Replica:** کپی داده را نگه می‌دارد و خواندن را پاسخ می‌دهد.
- **Replication Lag:** تأخیر رسیدن تغییرات از Leader به Follower.

اگر خواندن از Follower انجام شود، ممکن است دادهٔ کمی قدیمی ببینیم. برای بخش‌هایی که سازگاری قوی لازم است، خواندن از Leader یا مسیرهای ویژه لازم می‌شود.`,
      questions: [
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt: "در Replication از نوع Leader-Follower، نوشتن معمولاً کجا انجام می‌شود؟",
          explanation:
            "Leader نوشتن‌ها را می‌پذیرد و سپس تغییرات را به Followerها منتقل می‌کند.",
          order: 1,
          options: [
            { text: "روی Leader", isCorrect: true, order: 1 },
            { text: "روی همهٔ کلاینت‌ها", isCorrect: false, order: 2 },
            { text: "فقط روی مرورگر کاربر", isCorrect: false, order: 3 },
            { text: "روی CDN", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          prompt: "Replication همیشه سازگاری قوی و فوری می‌دهد.",
          explanation:
            "اگر تغییرات با تأخیر به Followerها برسند، خواندن از آن‌ها می‌تواند دادهٔ قدیمی برگرداند؛ این سازگاری نهایی است، نه قوی.",
          order: 2,
          options: [
            { text: "درست", isCorrect: false, order: 1 },
            { text: "نادرست", isCorrect: true, order: 2 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt: "Replication Lag چه معنایی دارد؟",
          explanation:
            "Replication Lag همان تأخیر بین ثبت تغییر روی Leader و رسیدن آن به Follower است.",
          order: 1,
          options: [
            {
              text: "تأخیر رسیدن تغییرات از Leader به Follower",
              isCorrect: true,
              order: 1,
            },
            { text: "تعداد کل کاربران سیستم", isCorrect: false, order: 2 },
            { text: "حجم فایل‌های استاتیک", isCorrect: false, order: 3 },
            { text: "زمان اجرای کوییز", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          variant: 2,
          prompt: "Read Replica می‌تواند بار خواندن را بین چند نود پخش کند.",
          explanation:
            "Read Replicaها کپی داده را نگه می‌دارند و می‌توانند درخواست‌های خواندن را پاسخ دهند تا فشار از Leader کم شود.",
          order: 2,
          options: [
            { text: "درست", isCorrect: true, order: 1 },
            { text: "نادرست", isCorrect: false, order: 2 },
          ],
        },
      ],
    },
    {
      slug: "cap-tradeoffs",
      title: "CAP و مصالحه‌ها (CAP & Trade-offs)",
      order: 8,
      xpReward: 10,
      content: `# قضیهٔ CAP

در یک سیستم توزیع‌شده، هنگام بروز پارتیشن شبکه نمی‌توان هم‌زمان **سازگاری قوی** و **دسترس‌پذیری کامل** را تضمین کرد.

## دو انتخاب رایج

- **CP:** در پارتیشن، پاسخ را رد می‌کند تا داده ناسازگار نشان داده نشود.
- **AP:** در پارتیشن در دسترس می‌ماند، ولی ممکن است موقتاً دادهٔ قدیمی برگرداند.

CAP نمی‌گوید «دو مورد از سه مورد را انتخاب کن»؛ پارتیشن در شبکهٔ واقعی اجتناب‌ناپذیر است، بنابراین انتخاب اصلی بین C و A در زمان پارتیشن است.`,
      questions: [
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt: "طبق قضیهٔ CAP، هنگام پارتیشن شبکه نمی‌توان هم‌زمان کدام دو ویژگی را تضمین کرد؟",
          explanation:
            "در زمان پارتیشن، باید بین سازگاری قوی (C) و دسترس‌پذیری کامل (A) مصالحه کرد.",
          order: 1,
          options: [
            {
              text: "سازگاری قوی و دسترس‌پذیری کامل",
              isCorrect: true,
              order: 1,
            },
            { text: "سرعت و امنیت", isCorrect: false, order: 2 },
            { text: "ایندکس و شاردینگ", isCorrect: false, order: 3 },
            { text: "کش و TTL", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          prompt: "یک سیستم AP در زمان پارتیشن در دسترس می‌ماند، ولی ممکن است دادهٔ کهنه برگرداند.",
          explanation:
            "سیستم AP دسترس‌پذیری را انتخاب می‌کند و برای حفظ آن، سازگاری فوری را فدا می‌کند.",
          order: 2,
          options: [
            { text: "درست", isCorrect: true, order: 1 },
            { text: "نادرست", isCorrect: false, order: 2 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt: "یک سیستم CP در زمان پارتیشن چه رفتاری دارد؟",
          explanation:
            "سیستم CP برای حفظ سازگاری ممکن است درخواست را رد کند یا منتظر بماند تا پارتیشن برطرف شود.",
          order: 1,
          options: [
            {
              text: "ممکن است درخواست را رد کند تا سازگاری حفظ شود",
              isCorrect: true,
              order: 1,
            },
            { text: "همیشه دادهٔ کهنه برمی‌گرداند", isCorrect: false, order: 2 },
            { text: "پارتیشن را نادیده می‌گیرد", isCorrect: false, order: 3 },
            { text: "دیتابیس را حذف می‌کند", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          variant: 2,
          prompt: "طبق CAP، هر سیستم توزیع‌شده می‌تواند هر سه ویژگی را هم‌زمان و بدون مصالحه داشته باشد.",
          explanation:
            "پارتیشن شبکه اجتناب‌ناپذیر است؛ در زمان پارتیشن باید بین سازگاری قوی و دسترس‌پذیری کامل یکی را ترجیح داد.",
          order: 2,
          options: [
            { text: "درست", isCorrect: false, order: 1 },
            { text: "نادرست", isCorrect: true, order: 2 },
          ],
        },
      ],
    },
    {
      slug: "cdn-edge-caching",
      title: "CDN و کش لبه (CDN & Edge Caching)",
      order: 9,
      xpReward: 10,
      content: `# CDN و کش لبه

CDN شبکه‌ای از نودهای لبه (Edge PoP) است که محتوا را نزدیک‌تر به کاربر نگه می‌دارد تا تأخیر و بار سرور اصلی کم شود.

## نکته‌ها

- برای فایل‌های استاتیک عالی است، ولی می‌تواند پاسخ‌های GET قابل‌کش API را هم نگه دارد.
- **TTL** عمر کش لبه را تعیین می‌کند.
- **Purge / Invalidation** برای حذف نسخهٔ قدیمی после انتشار محتوای جدید استفاده می‌شود.
- محتوای شخصی‌سازی‌شده را بدون کلید کش درست ذخیره نکن؛ خطر نمایش دادهٔ کاربر دیگر وجود دارد.`,
      questions: [
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt: "هدف اصلی CDN چیست؟",
          explanation:
            "CDN با نگه‌داشتن محتوا در نودهای نزدیک کاربر، تأخیر را کم و بار سرور اصلی را پخش می‌کند.",
          order: 1,
          options: [
            {
              text: "نزدیک‌کردن محتوا به کاربر با نودهای لبه",
              isCorrect: true,
              order: 1,
            },
            { text: "حذف کامل دیتابیس", isCorrect: false, order: 2 },
            { text: "اجرای کد سمت سرور روی مرورگر", isCorrect: false, order: 3 },
            { text: "رمزنگاری کل ترافیک شبکه", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          prompt: "CDN فقط برای فایل‌های استاتیک کاربرد دارد و برای پاسخ‌های API استفاده نمی‌شود.",
          explanation:
            "پاسخ‌های GET قابل‌کش API هم می‌توانند در لبه کش شوند؛ البته باید به کلید کش و داده‌های شخصی دقت کرد.",
          order: 2,
          options: [
            { text: "درست", isCorrect: false, order: 1 },
            { text: "نادرست", isCorrect: true, order: 2 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt: "کدام عملیات برای حذف محتوای قدیمی از CDN استفاده می‌شود؟",
          explanation:
            "Purge یا Cache Invalidation نسخهٔ کش‌شده را باطل می‌کند تا نسخهٔ تازه از سرور اصلی خوانده شود.",
          order: 1,
          options: [
            { text: "Purge / Cache Invalidation", isCorrect: true, order: 1 },
            { text: "Round Robin", isCorrect: false, order: 2 },
            { text: "Scale Up", isCorrect: false, order: 3 },
            { text: "Sharding", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          variant: 2,
          prompt: "بیشترین TTL همیشه بهترین انتخاب برای همهٔ محتواها است.",
          explanation:
            "TTL بلند بار سرور را کم می‌کند ولی خطر نمایش محتوای کهنه را بالا می‌برد؛ باید با سرعت تغییر محتوا متعادل شود.",
          order: 2,
          options: [
            { text: "درست", isCorrect: false, order: 1 },
            { text: "نادرست", isCorrect: true, order: 2 },
          ],
        },
      ],
    },
    {
      slug: "rate-limiting-resilience",
      title: "محدودسازی نرخ و تاب‌آوری (Rate Limiting & Resilience)",
      order: 10,
      xpReward: 10,
      content: `# محدودسازی نرخ و تاب‌آوری

Rate Limiting جلوی سوءاستفاده و فشار بیش از حد را می‌گیرد؛ Resilience باعث می‌شود سیستم در برابر خطا خراب نشود.

## ابزارهای رایج

- **Token Bucket / Sliding Window:** الگوریتم‌های محدودسازی نرخ.
- **429 Too Many Requests:** پاسخ استاندارد هنگام عبور از محدودیت، همراه با \`Retry-After\`.
- **Exponential Backoff + Jitter:** تلاش دوباره با فاصلهٔ فزاینده تا فشار روی سرویس خراب بیشتر نشود.
- **Circuit Breaker:** پس از خطاهای مکرر، درخواست‌ها را موقتاً قطع می‌کند تا سرویس فرصت بازیابی داشته باشد.
- **Idempotency:** اجرای دوبارهٔ یک عملیات، نتیجهٔ نهایی را تغییر نمی‌دهد.`,
      questions: [
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt: "وقتی کلاینت از محدودیت نرخ عبور می‌کند، کدام کد وضعیت مناسب است؟",
          explanation:
            "کد 429 Too Many Requests یعنی درخواست‌های زیادی در بازهٔ کوتاه ارسال شده و کلاینت باید بعداً تلاش کند.",
          order: 1,
          options: [
            { text: "429 Too Many Requests", isCorrect: true, order: 1 },
            { text: "200 OK", isCorrect: false, order: 2 },
            { text: "301 Moved Permanently", isCorrect: false, order: 3 },
            { text: "204 No Content", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          prompt: "تلاش دوباره بدون Backoff می‌تواند فشار روی سرویس خراب را بیشتر کند.",
          explanation:
            "تلاش‌های پشت‌سرهم و بدون فاصله، سرویس در حال خرابی را با موج جدیدی از درخواست‌ها روبه‌رو می‌کند؛ Backoff فاصله را افزایش می‌دهد.",
          order: 2,
          options: [
            { text: "درست", isCorrect: true, order: 1 },
            { text: "نادرست", isCorrect: false, order: 2 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt: "Circuit Breaker چه کاری انجام می‌دهد؟",
          explanation:
            "Circuit Breaker پس از تعداد مشخصی خطا، مدار را موقتاً باز می‌کند و به جای ادامهٔ درخواست‌های خراب، سرویس را فرصت بازیابی می‌دهد.",
          order: 1,
          options: [
            {
              text: "پس از خطاهای مکرر، درخواست‌ها را موقتاً قطع می‌کند",
              isCorrect: true,
              order: 1,
            },
            { text: "همهٔ درخواست‌ها را برای همیشه رد می‌کند", isCorrect: false, order: 2 },
            { text: "دیتابیس را پاک می‌کند", isCorrect: false, order: 3 },
            { text: "سرعت شبکه را افزایش می‌دهد", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          variant: 2,
          prompt: "Idempotency برای عملیات‌های تکراری در شبکهٔ نامطمئن اهمیت دارد.",
          explanation:
            "اگر کلاینت پاسخ را از دست بدهد و همان درخواست را دوباره بفرستد، عملیات Idempotent دادهٔ تکراری یا پرداخت دوباره نمی‌سازد.",
          order: 2,
          options: [
            { text: "درست", isCorrect: true, order: 1 },
            { text: "نادرست", isCorrect: false, order: 2 },
          ],
        },
      ],
    },
    {
      slug: "api-gateway",
      title: "API Gateway و طراحی API",
      order: 11,
      xpReward: 10,
      content: `# API Gateway و طراحی API

**API Gateway** نقطهٔ ورود واحد به سرویس‌های پشت‌سرور است: مسیریابی، احراز هویت، محدودسازی نرخ و جمع‌کردن پاسخ چند سرویس را یک‌جا انجام می‌دهد و سرویس‌ها را از جزئیات بیرونی جدا می‌کند.

## انتخاب سبک API

- **REST:** ساده، مبتنی بر منابع و HTTP؛ کش‌پذیری خوبی دارد.
- **GraphQL:** کلاینت دقیقاً فیلدهای موردنیازش را می‌خواهد و از over-fetching جلوگیری می‌کند؛ اما کش‌کردن و پیچیدگی کوئری‌ها را باید مدیریت کرد.
- **gRPC:** قرارداد سخت‌گیرانه و کارایی بالا برای ارتباط سرویس‌به‌سرویس.

## صفحه‌بندی و نسخه‌بندی

- **Offset/Limit** برای مجموعه‌های کوچک و ثابت ساده است؛ در داده‌های بزرگ و در حال تغییر می‌تواند رکورد تکراری یا جاافتاده بدهد.
- **Cursor Pagination** با نشانگر آخرین آیتم، عبور پایدار از صفحات بزرگ را ممکن می‌کند.
- تغییرات ناسازگار API را با **Versioning** مدیریت کن و برای عملیات نوشتنی **Idempotency Key** در نظر بگیر.`,
      questions: [
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt: "مهم‌ترین نقش API Gateway در معماری میکروسرویس چیست؟",
          explanation:
            "API Gateway یک نقطهٔ ورود واحد می‌سازد و دغدغه‌های مشترک مثل مسیریابی، احراز هویت، محدودسازی نرخ و تجمیع پاسخ را از سرویس‌های داخلی جدا می‌کند.",
          misconception:
            "فکر می‌کنم API Gateway باید منطق کسب‌وکار همهٔ سرویس‌ها را داخل خودش داشته باشد.",
          takeaway:
            "API Gateway برای دغدغه‌های عرضی و مسیریابی است، نه تکرار منطق کسب‌وکار سرویس‌ها.",
          order: 1,
          options: [
            {
              text: "نقطهٔ ورود واحد برای مسیریابی، احراز هویت و اعمال قوانین مشترک",
              isCorrect: true,
              order: 1,
            },
            { text: "ذخیره‌سازی دائمی همهٔ داده‌های کاربران", isCorrect: false, order: 2 },
            { text: "جایگزینی کامل دیتابیس هر سرویس", isCorrect: false, order: 3 },
            { text: "اجرای منطق کسب‌وکار اختصاصی هر سرویس", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          prompt:
            "برای داده‌های بزرگ و در حال تغییر، Cursor Pagination معمولاً پایدارتر از Offset Pagination است.",
          explanation:
            "در Offset Pagination با افزوده‌شدن یا حذف رکوردها، آیتم‌ها بین صفحات جابه‌جا می‌شوند؛ Cursor با نشانگر آخرین آیتم از این مشکل جلوگیری می‌کند.",
          misconception:
            "فکر می‌کنم Offset/Limit همیشه برای هر حجم داده و هر نرخ تغییری بهترین انتخاب است.",
          takeaway:
            "در داده‌های بزرگ و پویا، Cursor Pagination از تکرار یا جاافتادن رکورد جلوگیری می‌کند.",
          order: 2,
          options: [
            { text: "درست", isCorrect: true, order: 1 },
            { text: "نادرست", isCorrect: false, order: 2 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt: "کدام مورد مزیت اصلی GraphQL نسبت به REST است؟",
          explanation:
            "در GraphQL کلاینت مجموعهٔ فیلدهای موردنیازش را مشخص می‌کند و پاسخ اضافه دریافت نمی‌کند؛ در عوض کش‌کردن و محدودسازی پیچیدگی کوئری‌ها چالش می‌شود.",
          order: 1,
          options: [
            {
              text: "کلاینت فقط فیلدهای موردنیازش را می‌خواهد و از over-fetching کم می‌کند",
              isCorrect: true,
              order: 1,
            },
            { text: "همهٔ پاسخ‌ها را خودکار در CDN کش می‌کند", isCorrect: false, order: 2 },
            { text: "به دیتابیس رابطه‌ای نیاز ندارد", isCorrect: false, order: 3 },
            { text: "همیشه از HTTP/2 سریع‌تر است", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          variant: 2,
          prompt: "منطق کسب‌وکار اصلی هر سرویس باید داخل API Gateway تکرار شود.",
          explanation:
            "Gateway قرار است دغدغه‌های عرضی را یک‌جا کند؛ گذاشتن منطق کسب‌وکار در آن باعث گلوگاه، کوپلینگ شدید و سختی استقرار می‌شود.",
          order: 2,
          options: [
            { text: "درست", isCorrect: false, order: 1 },
            { text: "نادرست", isCorrect: true, order: 2 },
          ],
        },
      ],
    },
    {
      slug: "observability",
      title: "مشاهده‌پذیری و پایش (Observability)",
      order: 12,
      xpReward: 10,
      content: `# مشاهده‌پذیری (Observability)

مشاهده‌پذیری یعنی بتوانی از روی خروجی سیستم بفهمی «چرا» رفتاری رخ داده است؛ نه فقط «چه چیزی» خراب شده.

## سه ستون اصلی

- **Logs:** رویدادهای متنی با ساختار مشخص و Request ID برای پیگیری.
- **Metrics:** اعداد تجمیع‌شدنی مثل نرخ خطا، تأخیر p95 و نرخ درخواست.
- **Traces:** مسیر یک درخواست در چند سرویس با Spanهای والد و فرزند.

## از پایش تا هدف

- **SLI** شاخص قابل‌اندازه‌گیری کیفیت است؛ مثل «۹۹٪ درخواست‌ها زیر ۳۰۰ میلی‌ثانیه».
- **SLO** هدف داخلی برای همان شاخص است و **Error Budget** نشان می‌دهد چقدر می‌توان خطا داشت.
- هشدار را روی **علائم قابل‌مشاهده برای کاربر** (مثل نرخ خطای بالا یا مصرف بودجهٔ خطا) بگذار، نه روی هر جهش کوچک CPU که باعث خستگی هشدار می‌شود.`,
      questions: [
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt: "کدام ابزار مسیر یک درخواست را در چندین سرویس به‌صورت یکپارچه دنبال می‌کند؟",
          explanation:
            "Distributed Tracing با Spanهای والد و فرزند مسیر یک درخواست را از ورودی تا دیتابیس و سرویس‌های میانی نشان می‌دهد.",
          misconception:
            "فکر می‌کنم فقط لاگ‌های متنی برای ردیابی مسیر یک درخواست در چند سرویس کافی‌اند.",
          takeaway:
            "Trace مسیر درخواست بین سرویس‌ها را می‌بیند؛ Logs و Metrics مکمل آن‌اند.",
          order: 1,
          options: [
            { text: "Distributed Tracing", isCorrect: true, order: 1 },
            { text: "داشبورد CPU سرورها", isCorrect: false, order: 2 },
            { text: "فایل پیکربندی Load Balancer", isCorrect: false, order: 3 },
            { text: "کش مرورگر", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          prompt: "هشداردادن روی هر افزایش کوچک CPU بهترین راه جلوگیری از خستگی هشدار است.",
          explanation:
            "هشدارهای زیاد و کم‌اهمیت باعث نادیده‌گرفتن هشدارها می‌شوند؛ هشدارها باید روی علائم مهم و قابل‌مشاهده برای کاربر مثل نقض SLO تنظیم شوند.",
          order: 2,
          options: [
            { text: "درست", isCorrect: false, order: 1 },
            { text: "نادرست", isCorrect: true, order: 2 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt: "SLI چه چیزی را توصیف می‌کند؟",
          explanation:
            "SLI یک شاخص قابل‌اندازه‌گیری از کیفیت سرویس از دید کاربر است؛ مثل نرخ موفقیت درخواست‌ها یا تأخیر صدک ۹۵.",
          order: 1,
          options: [
            {
              text: "شاخص قابل‌اندازه‌گیری کیفیت از دید کاربر، مثل نرخ موفقیت یا تأخیر",
              isCorrect: true,
              order: 1,
            },
            { text: "نوعی دیتابیس توزیع‌شده", isCorrect: false, order: 2 },
            { text: "حداکثر تعداد سرورهای مجاز", isCorrect: false, order: 3 },
            { text: "الگوریتم رمزنگاری ارتباطات", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          variant: 2,
          prompt: "داشتن Request ID و لاگ ساختاریافته برای همبستگی رویدادها بین سرویس‌ها کمک می‌کند.",
          explanation:
            "وقتی یک شناسهٔ درخواست در همهٔ سرویس‌ها منتقل و در لاگ‌های ساختاریافته ثبت شود، می‌توان رویدادهای یک درخواست را کنار هم دید.",
          order: 2,
          options: [
            { text: "درست", isCorrect: true, order: 1 },
            { text: "نادرست", isCorrect: false, order: 2 },
          ],
        },
      ],
    },
    {
      slug: "distributed-transactions",
      title: "تراکنش‌های توزیع‌شده و Saga",
      order: 13,
      xpReward: 10,
      content: `# تراکنش‌های توزیع‌شده و Saga

وقتی یک عملیات از چند سرویس یا چند دیتابیس عبور می‌کند، ACID محلی کافی نیست و باید دربارهٔ سازگاری توزیع‌شده تصمیم گرفت.

## دو راه رایج

- **Two-Phase Commit (2PC):** هماهنگ‌کننده اول از همه می‌پرسد «آماده‌ای؟» و بعد همه را commit یا rollback می‌کند. سازگاری قوی می‌دهد، ولی در برابر خرابی هماهنگ‌کننده شکننده است و قفل‌ها را طولانی نگه می‌دارد.
- **Saga:** تراکنش را به چند تراکنش محلی کوچک می‌شکند و هر مرحله در صورت شکست، با یک **تراکنش جبرانی** اثر مراحل قبلی را برمی‌گرداند. سازگاری نهایی (Eventual Consistency) می‌دهد و برای سیستم‌های پرمعامله مناسب‌تر است.

## الگوهای کمکی

- **Outbox Pattern:** رویداد را در همان تراکنش دیتابیس ذخیره کن تا ارسال پیام و commit اتمیک شوند.
- **Idempotency:** مصرف‌کننده باید بتواند پیام تکراری را بدون ساخت دادهٔ تکراری پردازش کند.`,
      questions: [
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt:
            "چرا در سیستم‌های توزیع‌شده با ترافیک بالا، الگوی Saga به 2PC ترجیح داده می‌شود؟",
          explanation:
            "Saga به‌جای قفل‌کردن طولانی منابع و وابستگی به هماهنگ‌کننده، از تراکنش‌های محلی کوتاه و جبران منطقی استفاده می‌کند و دسترس‌پذیری را بالا می‌برد.",
          misconception:
            "فکر می‌کنم برای هر تراکنش توزیع‌شده حتماً باید همهٔ منابع را تا پایان کار قفل کرد.",
          takeaway:
            "Saga با تراکنش‌های محلی و جبران خطا، قفل طولانی و تک‌نقطهٔ شکست 2PC را کنار می‌گذارد.",
          order: 1,
          options: [
            {
              text: "قفل طولانی و وابستگی به هماهنگ‌کننده را حذف می‌کند و با تراکنش‌های محلی و جبرانی پیش می‌رود",
              isCorrect: true,
              order: 1,
            },
            { text: "هیچ خطایی در میانهٔ کار رخ نمی‌دهد", isCorrect: false, order: 2 },
            { text: "نیازی به Idempotency ندارد", isCorrect: false, order: 3 },
            { text: "همهٔ سرویس‌ها را در یک دیتابیس ادغام می‌کند", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          prompt:
            "2PC همیشه برای سیستم‌هایی که باید حتی هنگام قطعی هماهنگ‌کننده در دسترس بمانند بهترین گزینه است.",
          explanation:
            "در 2PC اگر هماهنگ‌کننده پس از مرحلهٔ آماده‌سازی از کار بیفتد، شرکت‌کنندگان بلاتکلیف و قفل‌شده می‌مانند؛ به همین دلیل برای دسترس‌پذیری بالا گزینهٔ مناسبی نیست.",
          order: 2,
          options: [
            { text: "درست", isCorrect: false, order: 1 },
            { text: "نادرست", isCorrect: true, order: 2 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt: "تراکنش جبرانی (Compensating Transaction) در Saga چه کاری انجام می‌دهد؟",
          explanation:
            "وقتی مرحله‌ای شکست می‌خورد، Saga مراحل موفق قبلی را با عملیات جبرانی منطقی خنثی می‌کند؛ مثل آزادکردن ظرفیت رزروشده یا برگرداندن مبلغ.",
          order: 1,
          options: [
            {
              text: "اثر یک مرحلهٔ قبلی را با یک عملیات معکوس منطقی خنثی می‌کند",
              isCorrect: true,
              order: 1,
            },
            { text: "همهٔ رکوردهای دیتابیس را قفل می‌کند", isCorrect: false, order: 2 },
            { text: "پیام‌های صف را برای همیشه حذف می‌کند", isCorrect: false, order: 3 },
            { text: "تراکنش را به‌جای کاربر تکرار می‌کند", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          variant: 2,
          prompt:
            "Outbox Pattern کمک می‌کند بین commit دیتابیس و انتشار پیام در صف، رویداد از دست نرود.",
          explanation:
            "در Outbox، رویداد در همان تراکنش دیتابیس کنار تغییر داده ذخیره می‌شود و انتشاردهنده بعداً آن را به صف می‌فرستد؛ پس یا هر دو ثبت می‌شوند یا هیچ‌کدام.",
          order: 2,
          options: [
            { text: "درست", isCorrect: true, order: 1 },
            { text: "نادرست", isCorrect: false, order: 2 },
          ],
        },
      ],
    },
    {
      slug: "security-auth",
      title: "امنیت، احراز هویت و مجوزدهی",
      order: 14,
      xpReward: 10,
      content: `# امنیت، احراز هویت و مجوزدهی

**احراز هویت (Authentication)** می‌گوید «تو کیستی؟» و **مجوزدهی (Authorization)** می‌گوید «چه کاری اجازه داری؟». این دو را از هم جدا نگه دار.

## ورود و توکن

- **OAuth 2.0** استاندارد واگذاری دسترسی است و **OpenID Connect (OIDC)** یک لایهٔ هویتی روی آن می‌افزاید تا ورود کاربر و گرفتن ID Token استاندارد شود.
- **JWT** امضاشده است، نه رمزگذاری‌شده؛ محتوای آن برای هر کسی که توکن را ببیند خواناست. پس هرگز دادهٔ حساس در Payload آن نگذار.
- Session سمت سرور قابل ابطال فوری است؛ JWTهای کوتاه‌عمر به همراه امکان ابطال یا Refresh Token چرخشی تعادل خوبی بین مقیاس‌پذیری و کنترل می‌سازند.

## اصول کاربردی

- **اصل کمترین اختیار:** هر سرویس و کاربر فقط حداقل دسترسی لازم را بگیرد.
- **TLS** برای همهٔ ارتباطات و **هش کردن رمز عبور** با الگوریتم کند مثل bcrypt یا Argon2.
- کلیدها و رمزها را در متغیر محیطی یا Secret Manager نگه دار، نه در کد یا لاگ.`,
      questions: [
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt: "OpenID Connect چه چیزی را به OAuth 2.0 اضافه می‌کند؟",
          explanation:
            "OIDC یک لایهٔ هویتی استاندارد روی OAuth 2.0 است که ID Token و ادعاهای هویت کاربر را برای ورود یکپارچه فراهم می‌کند.",
          misconception:
            "فکر می‌کنم OAuth 2.0 به‌تنهایی برای ورود کاربر و اثبات هویت او کافی است.",
          takeaway:
            "OAuth برای واگذاری دسترسی است؛ OIDC هویت کاربر را روی آن استاندارد می‌کند.",
          order: 1,
          options: [
            {
              text: "لایهٔ هویتی و استاندارد برای ورود کاربر و دریافت ID Token با ادعاهای هویت",
              isCorrect: true,
              order: 1,
            },
            { text: "رمزنگاری کامل همهٔ ترافیک بدون TLS", isCorrect: false, order: 2 },
            { text: "حذف نیاز به مجوزدهی در سرویس‌ها", isCorrect: false, order: 3 },
            { text: "ذخیره‌سازی رمز عبور کاربران به‌صورت متن ساده", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          prompt: "Payload یک JWT به‌طور پیش‌فرض رمزگذاری می‌شود و بدون کلید نمی‌توان آن را خواند.",
          explanation:
            "JWT معمولاً فقط امضا می‌شود تا دستکاری تشخیص داده شود؛ Payload با Base64Url قابل خواندن است. برای محرمانگی باید رمزنگاری جداگانه (مثل JWE) یا TLS استفاده کرد.",
          misconception:
            "فکر می‌کنم چون JWT امضا دارد، محتوایش هم مخفی و رمزگذاری‌شده است.",
          takeaway:
            "JWT امضاشده خواناست؛ دادهٔ حساس را در Payload نگذار.",
          order: 2,
          options: [
            { text: "درست", isCorrect: false, order: 1 },
            { text: "نادرست", isCorrect: true, order: 2 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt: "اگر بخواهی دسترسی یک کاربر را همان لحظه باطل کنی، کدام طراحی مطمئن‌تر است؟",
          explanation:
            "JWT بدون بررسی سمت سرور تا زمان انقضا معتبر می‌ماند؛ نشست سمت سرور یا توکن کوتاه‌عمر با امکان ابطال و Refresh Token چرخشی کنترل بیشتری می‌دهد.",
          order: 1,
          options: [
            {
              text: "نشست سمت سرور یا توکن کوتاه‌عمر همراه با سازوکار ابطال و Refresh چرخشی",
              isCorrect: true,
              order: 1,
            },
            { text: "JWT با عمر یک‌ساله بدون امکان ابطال", isCorrect: false, order: 2 },
            { text: "ذخیرهٔ نقش کاربر در کوکی بدون امضا", isCorrect: false, order: 3 },
            { text: "گذاشتن رمز عبور در Query String", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          variant: 2,
          prompt:
            "اصل کمترین اختیار یعنی هر سرویس فقط همان دسترسی‌هایی را داشته باشد که برای کارش لازم است.",
          explanation:
            "با محدودکردن دسترسی‌ها به حداقل لازم، اثر یک سرویس یا توکن لو رفته به همان دامنهٔ محدود باقی می‌ماند.",
          order: 2,
          options: [
            { text: "درست", isCorrect: true, order: 1 },
            { text: "نادرست", isCorrect: false, order: 2 },
          ],
        },
      ],
    },
    {
      slug: "realtime-systems",
      title: "سیستم‌های بلادرنگ و WebSocket",
      order: 15,
      xpReward: 10,
      content: `# سیستم‌های بلادرنگ و WebSocket

وقتی کاربر باید بدون تازه‌سازی دستی تغییرات را ببیند، باید روش انتقال مناسب را انتخاب کرد.

- **Polling:** کلاینت مرتب درخواست می‌زند؛ ساده است ولی تأخیر و درخواست‌های بی‌فایده دارد.
- **Long Polling:** سرور درخواست را تا رسیدن داده یا پایان مهلت باز نگه می‌دارد؛ سازگاری خوبی با پروکسی‌ها دارد.
- **Server-Sent Events (SSE):** جریان یک‌طرفهٔ سرور به کلاینت روی HTTP برای اعلان و فید؛ ساده‌تر از WebSocket است.
- **WebSocket:** اتصال دوطرفه و کم‌سربار برای چت، بازی و همکاری هم‌زمان.

## مقیاس‌پذیری و فشار

- اتصال‌های باز باید بین نودها هماهنگ شوند؛ معمولاً با **Pub/Sub** (مثل Redis Pub/Sub یا Kafka) و Load Balancer مناسب.
- در مقابل **Backpressure** تسلیم نشو: مصرف‌کنندهٔ کند نباید حافظهٔ سرور را پر کند؛ بافر محدود، سیاست حذف/قطع و پردازش ناهمگام لازم است.`,
      questions: [
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt:
            "برای ارسال یک‌طرفهٔ اعلان‌ها از سرور به مرورگر روی HTTP، کدام گزینه سبک‌ترین انتخاب است؟",
          explanation:
            "SSE یک جریان یک‌طرفهٔ سرور به کلاینت روی HTTP معمولی می‌سازد و برای اعلان و فید مناسب است؛ WebSocket برای ارتباط دوطرفه طراحی شده است.",
          misconception:
            "فکر می‌کنم برای هر به‌روزرسانی لحظه‌ای حتماً باید از WebSocket دوطرفه استفاده کرد.",
          takeaway:
            "برای جریان یک‌طرفهٔ سرور به کلاینت، SSE ساده‌تر و سبک‌تر است.",
          order: 1,
          options: [
            { text: "Server-Sent Events (SSE)", isCorrect: true, order: 1 },
            { text: "WebSocket دوطرفه", isCorrect: false, order: 2 },
            { text: "درخواست‌های سنگین Polling", isCorrect: false, order: 3 },
            { text: "FTP", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          prompt:
            "برای مقیاس‌دادن WebSocketها فقط کافی است چند نمونهٔ سرور پشت Load Balancer قرار گیرند و به Pub/Sub نیازی نیست.",
          explanation:
            "اگر کاربر A به نود ۱ وصل باشد و پیام کاربر B در نود ۲ پردازش شود، برای رساندن پیام به اتصال کاربر A نیاز به Pub/Sub یا لایهٔ هماهنگ‌سازی بین نودها داریم.",
          order: 2,
          options: [
            { text: "درست", isCorrect: false, order: 1 },
            { text: "نادرست", isCorrect: true, order: 2 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt: "Backpressure در سیستم‌های بلادرنگ چه مشکلی را حل می‌کند؟",
          explanation:
            "وقتی فرستنده سریع‌تر از مصرف‌کننده پیام می‌سازد، بدون Backpressure بافرها پر و حافظه سرور اشباع می‌شوند؛ بافر محدود و سیاست حذف/قطع یا کندکردن فرستنده لازم است.",
          order: 1,
          options: [
            {
              text: "جلوگیری از انباشت داده و مصرف بیش از حد حافظه وقتی مصرف‌کننده از فرستنده کندتر است",
              isCorrect: true,
              order: 1,
            },
            { text: "افزایش خودکار تعداد کاربران هم‌زمان", isCorrect: false, order: 2 },
            { text: "حذف نیاز به احراز هویت اتصال", isCorrect: false, order: 3 },
            { text: "تبدیل WebSocket به HTTP معمولی", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          variant: 2,
          prompt: "Long Polling درخواست را تا رسیدن داده یا پایان مهلت باز نگه می‌دارد.",
          explanation:
            "در Long Polling کلاینت درخواستی می‌فرستد و سرور آن را تا زمانی که داده‌ای آماده شود یا مهلت تمام شود باز نگه می‌دارد؛ سپس پاسخ می‌دهد و کلاینت دوباره درخواست می‌کند.",
          order: 2,
          options: [
            { text: "درست", isCorrect: true, order: 1 },
            { text: "نادرست", isCorrect: false, order: 2 },
          ],
        },
      ],
    },
    {
      slug: "search-personalization",
      title: "جست‌وجو، ایندکس معکوس و پیشنهاد",
      order: 16,
      xpReward: 10,
      content: `# جست‌وجو، ایندکس معکوس و پیشنهاد

جست‌وجوی سریع روی متن به جای اسکن همهٔ رکوردها، از **ایندکس معکوس** استفاده می‌کند: نگاشت از هر واژه به فهرست مدارک یا مکان‌هایی که آن واژه در آن‌ها آمده است.

## ساخت ایندکس و رتبه‌بندی

- متن را **نرمال‌سازی** کن (حروف کوچک/بزرگ، یکسان‌سازی ی و ک عربی/فارسی، حذف نویسه‌های اضافه) و سپس با **Tokenization** به واژه بشکن.
- برای رتبه‌بندی، الگوریتم‌هایی مثل **BM25** یا TF-IDF اهمیت واژه و کمیابی آن را در نظر می‌گیرند.
- فیلترها (Facet) مثل دسته‌بندی و سطح، و کش‌کردن کوئری‌های پرتکرار تجربه را سریع‌تر می‌کنند.

## پیشنهاددهی

- **Collaborative Filtering** از رفتار کاربران مشابه استفاده می‌کند؛ **Content-based** از ویژگی‌های محتوا.
- در **Cold Start** که کاربر یا آیتم تازه است و تاریخچه نداریم، سراغ محبوبیت، ویژگی‌های محتوا و پیشنهادهای عمومی برو.
- جست‌وجو با \`%LIKE%\` روی دیتابیس برای میلیون‌ها سند مقیاس نمی‌گیرد؛ موتور جست‌وجوی اختصاصی مثل Elasticsearch/OpenSearch یا ایندکس FTS لازم است.`,
      questions: [
        {
          type: QuestionType.SINGLE_CHOICE,
          prompt: "ایندکس معکوس چه چیزی را نگه می‌دارد؟",
          explanation:
            "ایندکس معکوس از هر واژه به فهرست مدارک یا مکان‌هایی که آن واژه در آن‌ها آمده نگاشت می‌سازد تا جست‌وجو بدون اسکن کل متن سریع باشد.",
          misconception:
            "فکر می‌کنم موتور جست‌وجو برای هر کوئری کل متن همهٔ مدارک را می‌خواند.",
          takeaway:
            "ایندکس معکوس نگاشت «واژه ← مدارک» است و پایهٔ جست‌وجوی سریع متنی است.",
          order: 1,
          options: [
            {
              text: "نگاشت هر واژه به فهرست مدارک یا مکان‌هایی که آن واژه را دارند",
              isCorrect: true,
              order: 1,
            },
            { text: "نگاشت هر کاربر به رمز عبورش", isCorrect: false, order: 2 },
            { text: "فهرست سرورهای فعال برای Load Balancing", isCorrect: false, order: 3 },
            { text: "جدول کش مرورگر برای فایل‌های CSS", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          prompt:
            "استفاده از LIKE با الگوی «%واژه%» روی جدول بزرگ معمولاً بهترین راه مقیاس‌پذیر برای جست‌وجوی متنی است.",
          explanation:
            "الگوی %واژه% معمولاً باعث اسکن کامل جدول یا ایندکس می‌شود و در حجم بالا کند است؛ موتور جست‌وجوی اختصاصی یا ایندکس متن کامل (FTS) مناسب‌تر است.",
          order: 2,
          options: [
            { text: "درست", isCorrect: false, order: 1 },
            { text: "نادرست", isCorrect: true, order: 2 },
          ],
        },
        {
          type: QuestionType.SINGLE_CHOICE,
          variant: 2,
          prompt:
            "در Cold Start برای کاربر تازه که تاریخچهٔ رفتاری ندارد، کدام رویکرد مناسب‌تر است؟",
          explanation:
            "وقتی تاریخچه نیست، Collaborative Filtering ضعیف عمل می‌کند؛ استفاده از محبوبیت، ویژگی‌های محتوا و پیشنهادهای عمومی نقطهٔ شروع بهتری است.",
          order: 1,
          options: [
            {
              text: "استفاده از محبوبیت، ویژگی‌های محتوا و پیشنهادهای عمومی",
              isCorrect: true,
              order: 1,
            },
            { text: "حدس‌زدن از روی ایمیل کاربر", isCorrect: false, order: 2 },
            { text: "نمایش ندادن هیچ پیشنهادی به کاربر", isCorrect: false, order: 3 },
            { text: "کپی‌کردن پروفایل یک کاربر دیگر", isCorrect: false, order: 4 },
          ],
        },
        {
          type: QuestionType.TRUE_FALSE,
          variant: 2,
          prompt:
            "نرمال‌سازی متن جست‌وجو (مثل یکسان‌سازی ی و ک عربی/فارسی و حذف فاصله‌های اضافه) به بهبود بازیابی کمک می‌کند.",
          explanation:
            "نرمال‌سازی فاصلهٔ نوشتاری را کم می‌کند و باعث می‌شود شکل‌های مختلف یک واژه به یک توکن یکسان در ایندکس و کوئری تبدیل شوند.",
          order: 2,
          options: [
            { text: "درست", isCorrect: true, order: 1 },
            { text: "نادرست", isCorrect: false, order: 2 },
          ],
        },
      ],
    },
  ] satisfies SeedLesson[],
};

/** The seeded course plus Phase-1 fill-in-the-blank and short-answer items. */
export const course: {
  slug: string;
  title: string;
  description: string;
  status: string;
  lessons: SeedLesson[];
} = {
  ...baseCourse,
  lessons: baseCourse.lessons.map((lesson) => ({
    ...lesson,
    questions: [
      ...lesson.questions,
      ...(QUESTION_TYPE_ADDITIONS[lesson.slug] ?? []),
    ],
  })),
};

/**
 * Deterministic placement bank. It is intentionally separate from lesson
 * quizzes: the result only recommends a starting lesson and never gates
 * content. Question order is fixed and all questions are covered in one run.
 */
export const placementQuestions = [
  {
    id: "plq_scale_out",
    type: QuestionType.SINGLE_CHOICE,
    prompt: "کدام گزینه یک نمونهٔ مقیاس‌پذیری افقی (Scale Out) است؟",
    explanation:
      "Scale Out یعنی افزودن سرورهای بیشتر به مجموعه؛ Scale Up یعنی قوی‌ترکردن همان یک سرور.",
    difficulty: 1,
    order: 1,
    options: [
      { text: "افزودن یک سرور جدید به مجموعه", isCorrect: true, order: 1 },
      { text: "ارتقای رم سرور فعلی", isCorrect: false, order: 2 },
      { text: "تعویض CPU با مدل قوی‌تر", isCorrect: false, order: 3 },
      { text: "افزایش فضای دیسک سرور", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "plq_load_balancer",
    type: QuestionType.SINGLE_CHOICE,
    prompt: "وظیفهٔ اصلی Load Balancer چیست؟",
    explanation:
      "Load Balancer ترافیک ورودی را بین چند سرور پخش می‌کند تا بار متعادل شود و دسترس‌پذیری بالا برود.",
    difficulty: 1,
    order: 2,
    options: [
      { text: "پخش ترافیک بین چند سرور", isCorrect: true, order: 1 },
      { text: "ذخیره‌سازی دائمی داده‌ها", isCorrect: false, order: 2 },
      { text: "رمزنگاری کل دیتابیس", isCorrect: false, order: 3 },
      { text: "کامپایل کد برنامه", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "plq_cache_aside",
    type: QuestionType.SINGLE_CHOICE,
    prompt: "در الگوی Cache Aside وقتی داده در کش نیست (Cache Miss)، چه اتفاقی می‌افتد؟",
    explanation:
      "در Cache Aside برنامه ابتدا کش را می‌خواند؛ در صورت نبود داده، از دیتابیس می‌خواند و نتیجه را در کش می‌نویسد.",
    difficulty: 2,
    order: 3,
    options: [
      {
        text: "برنامه از دیتابیس می‌خواند و نتیجه را در کش می‌نویسد",
        isCorrect: true,
        order: 1,
      },
      { text: "برنامه به کاربر خطا برمی‌گرداند", isCorrect: false, order: 2 },
      { text: "کل کش پاک می‌شود", isCorrect: false, order: 3 },
      { text: "نوشتن در دیتابیس متوقف می‌شود", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "plq_ttl",
    type: QuestionType.TRUE_FALSE,
    prompt: "TTL باعث می‌شود یک ورودی کش بعد از مدت مشخص منقضی شود.",
    explanation:
      "TTL یا Time To Live عمر ورودی کش را تعیین می‌کند و بعد از آن، داده دوباره از منبع اصلی خوانده می‌شود.",
    difficulty: 2,
    order: 4,
    options: [
      { text: "درست", isCorrect: true, order: 1 },
      { text: "نادرست", isCorrect: false, order: 2 },
    ],
  },
  {
    id: "plq_queue_async",
    type: QuestionType.SINGLE_CHOICE,
    prompt: "مهم‌ترین مزیت Message Queue برای یک سرویس چیست؟",
    explanation:
      "صف، تولیدکننده و مصرف‌کننده را جدا می‌کند تا کارهای سنگین غیرهم‌زمان و بدون کندکردن درخواست کاربر انجام شوند.",
    difficulty: 2,
    order: 5,
    options: [
      {
        text: "جداکردن تولیدکننده از مصرف‌کننده و پردازش غیرهم‌زمان",
        isCorrect: true,
        order: 1,
      },
      { text: "حذف کامل نیاز به دیتابیس", isCorrect: false, order: 2 },
      { text: "هم‌زمان‌کردن همهٔ درخواست‌ها", isCorrect: false, order: 3 },
      { text: "کاهش تعداد سرورها به یک سرور", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "plq_idempotent",
    type: QuestionType.SINGLE_CHOICE,
    prompt:
      "اگر یک صف پیام ممکن است یک پیام را دو بار تحویل دهد، مصرف‌کننده باید چه ویژگی‌ای داشته باشد؟",
    explanation:
      "پردازش Idempotent یعنی اجرای دوبارهٔ همان پیام نتیجهٔ نهایی را تغییر نمی‌دهد و داده تکراری نمی‌سازد.",
    difficulty: 3,
    order: 6,
    options: [
      { text: "Idempotent", isCorrect: true, order: 1 },
      { text: "Synchronous", isCorrect: false, order: 2 },
      { text: "Stateless", isCorrect: false, order: 3 },
      { text: "Vertical", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "plq_shard_key",
    type: QuestionType.SINGLE_CHOICE,
    prompt: "در شاردینگ (Sharding)، داده‌ها معمولاً بر اساس چه چیزی بین نودها تقسیم می‌شوند؟",
    explanation:
      "Shard Key تعیین می‌کند هر رکورد روی کدام شارد ذخیره شود؛ انتخاب بد آن باعث Hot Spot و توزیع نامتوازن می‌شود.",
    difficulty: 3,
    order: 7,
    options: [
      { text: "Shard Key (کلید شارد)", isCorrect: true, order: 1 },
      { text: "نام کاربری ادمین", isCorrect: false, order: 2 },
      { text: "اندازهٔ RAM سرور", isCorrect: false, order: 3 },
      { text: "نسخهٔ مرورگر کاربر", isCorrect: false, order: 4 },
    ],
  },
  {
    id: "plq_cap",
    type: QuestionType.TRUE_FALSE,
    prompt:
      "در یک سیستم توزیع‌شده می‌توان هم‌زمان سازگاری قوی، دسترس‌پذیری کامل و تحمل پارتیشن را بدون هیچ مصالحه‌ای داشت.",
    explanation:
      "قضیهٔ CAP می‌گوید در برابر پارتیشن شبکه نمی‌توان هم‌زمان سازگاری قوی و دسترس‌پذیری کامل را تضمین کرد؛ باید مصالحه کرد.",
    difficulty: 3,
    order: 8,
    options: [
      { text: "درست", isCorrect: false, order: 1 },
      { text: "نادرست", isCorrect: true, order: 2 },
    ],
  },
] satisfies SeedPlacementQuestion[];
