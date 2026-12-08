import "dotenv/config";
import { PrismaClient, QuestionType } from "@prisma/client";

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
          options: {
            create: question.options,
          },
        },
      });
    }

    console.log(`  - lesson "${lesson.title}" ready`);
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
