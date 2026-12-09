import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient, QuestionType, Role } from "@prisma/client";

const prisma = new PrismaClient();

type SeedOption = {
  text: string;
  isCorrect: boolean;
  order: number;
};

type SeedQuestion = {
  type: QuestionType;
  prompt: string;
  explanation: string;
  order: number;
  options: SeedOption[];
  /** Only used by SHORT_TEXT questions in Sprint 1. */
  acceptedAnswers?: string[];
};

type SeedLesson = {
  slug: string;
  title: string;
  content: string;
  order: number;
  xpReward: number;
  questions: SeedQuestion[];
};

const course = {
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
      ],
    },
  ] satisfies SeedLesson[],
};

async function main() {
  console.log("Seeding database...");

  const savedCourse = await prisma.course.upsert({
    where: { slug: course.slug },
    update: {
      title: course.title,
      description: course.description,
      published: course.published,
    },
    create: {
      slug: course.slug,
      title: course.title,
      description: course.description,
      published: course.published,
    },
  });

  for (const lesson of course.lessons) {
    const savedLesson = await prisma.lesson.upsert({
      where: {
        courseId_slug: {
          courseId: savedCourse.id,
          slug: lesson.slug,
        },
      },
      update: {
        title: lesson.title,
        content: lesson.content,
        order: lesson.order,
        xpReward: lesson.xpReward,
      },
      create: {
        courseId: savedCourse.id,
        slug: lesson.slug,
        title: lesson.title,
        content: lesson.content,
        order: lesson.order,
        xpReward: lesson.xpReward,
      },
    });

    // Keep the seed idempotent: replace the lesson's questions every run.
    await prisma.question.deleteMany({ where: { lessonId: savedLesson.id } });

    for (const question of lesson.questions) {
      await prisma.question.create({
        data: {
          lessonId: savedLesson.id,
          type: question.type,
          prompt: question.prompt,
          explanation: question.explanation,
          order: question.order,
          acceptedAnswers: question.acceptedAnswers ?? [],
          options: {
            create: question.options,
          },
        },
      });
    }

    console.log(`  - lesson "${lesson.title}" ready`);
  }

  // Demo accounts — development and E2E only. Never use these passwords in
  // production; the README lists them and says so explicitly.
  const demoPasswordHash = await bcrypt.hash("narm-dev-1405", 12);
  const demoUsers = [
    { email: "learner@narm.dev", name: "یادگیرندهٔ نمونه", role: Role.LEARNER },
    { email: "teacher@narm.dev", name: "معلم نمونه", role: Role.TEACHER },
    { email: "admin@narm.dev", name: "مدیر نمونه", role: Role.ADMIN },
  ];

  for (const demoUser of demoUsers) {
    await prisma.user.upsert({
      where: { email: demoUser.email },
      update: {
        name: demoUser.name,
        role: demoUser.role,
        passwordHash: demoPasswordHash,
      },
      create: {
        email: demoUser.email,
        name: demoUser.name,
        role: demoUser.role,
        passwordHash: demoPasswordHash,
      },
    });
    console.log(`  - demo user "${demoUser.email}" ready`);
  }

  console.log(`Seed complete: course "${course.title}"`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
