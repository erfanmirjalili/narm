import { QuestionType } from "@prisma/client";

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
  /** Only used by SHORT_TEXT questions in Sprint 1. */
  acceptedAnswers?: string[];
};

export type SeedLesson = {
  slug: string;
  title: string;
  content: string;
  order: number;
  xpReward: number;
  questions: SeedQuestion[];
};

export const course = {
  slug: "system-design-basics",
  title: "مبانی طراحی سیستم",
  description:
    "از مقیاس‌پذیری و Load Balancing تا Caching و صف‌ها — با درس‌های کوتاه، کوییز و تمرین.",
  published: true,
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
  ] satisfies SeedLesson[],
};
