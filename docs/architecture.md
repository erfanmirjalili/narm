# معماری پیاده‌سازی (Sprint 1–2)

> این سند تصویر «کد واقعی» است، نه معماری آرمانی. هر مسیر در آن وجود دارد و
> در CI ساخته و تست می‌شود. برای تصمیم‌ها `docs/decisions.md` را ببین.

## ۱. لایه‌ها

```text
src/
├─ app/                     رابط (App Router)
│  ├─ (auth)/               login و register — بدون هدر اپ
│  ├─ (app)/                صفحه‌های محافظت‌شده + layout با هدر و XP
│  │  ├─ courses/           فهرست، جزئیات و درس
│  │  └─ dashboard/         آمار، دوره‌های من، فعالیت اخیر
│  ├─ api/health/           liveness + دیتابیس
│  ├─ api/auth/[...]        هندلر Auth.js
│  └─ api/lessons/[id]/     POST پاسخ کوییز
├─ components/              UI خالص و کلاینت‌کامپوننت‌ها
│                             (theme-toggle، account-menu، main-nav، progress-bar، quiz-form)
├─ domain/                  منطق خالص، بدون Prisma/Next/React
│  ├─ gamification/         قواعد XP/سطح + استریک و پاداش روزانه
│  ├─ local-day.ts          مرز روز محلی (Asia/Tehran)
│  ├─ scoring.ts            نمره‌دهی کوییز
│  ├─ quiz-variant.ts       انتخاب نسخهٔ چرخشی کوییز
│  ├─ theme.ts              ترجیح تم + اسکریپت پیش از paint
│  ├─ throttle.ts           محدودیت تلاش ورود
│  └─ validation/           schemaهای Zod
├─ server/                  فقط سرور
│  ├─ auth/                 password، config، guard، redirect، throttle store
│  ├─ actions/              Server Actions (ثبت‌نام/ورود/خروج/ثبت‌نام دوره)
│  ├─ db/                   کوئری‌های خواندن
│  └─ services/             تراکنش‌ها و نوشتن (attempts)
├─ lib/prisma.ts            کلاینت singleton
└─ types/                   augmentationهای Auth.js
```

قاعدهٔ جهت وابستگی:

```text
app → server → domain
app → components → domain
domain → (هیچ‌چیز)
```

`domain` هیچ importی از `@prisma/client`، `next/*` یا `react` ندارد؛ به همین دلیل
تست‌های آن سریع و بدون دیتابیس اجرا می‌شوند.

## ۲. جریان ثبت پاسخ کوییز

```text
QuizForm (client)
  └─ POST /api/lessons/:id/attempt { idempotencyKey, variant, answers }
       ├─ auth() → ۴۰۱ اگر مهمان
       ├─ Zod → ۴۰۰ برای بدنهٔ نامعتبر / بزرگ
       ├─ loadLesson(variant)  (کلید پاسخ فقط سمت سرور)
       ├─ scoreAttempt()  (domain، خالص)
       ├─ quizXp()        (domain، سقف روزانه و ضدتکرار)
       ├─ dailyRewardXp() (domain، استریک/هدف/سقف مشترک)
       └─ prisma.$transaction
            ├─ LessonAttempt + AttemptAnswer
            ├─ StreakDay (یکتا روی userId+day)
            ├─ XpEvent (یکتا روی userId+reason+sourceId)
            ├─ User.xp / User.level / استریک
            └─ Enrollment.upsert
```

### ۲٫۱ چرخش نسخه‌های کوییز

- `Question.variant` نسخهٔ سؤال را نگه می‌دارد. هر نسخه باید همان تعداد سؤال و
  همان ترکیب نوع سؤال را داشته باشد؛ تست `prisma/seed-data.test.ts` این را
  تضمین می‌کند.
- `getLessonForLearner` تعداد تلاش‌های کاربر را می‌شمارد و با
  `pickVariant(attemptCount, variantCount)` نسخهٔ بعدی را انتخاب می‌کند.
- `LessonAttempt.variant` نسخهٔ پاسخ‌داده‌شده را ثبت می‌کند؛ بهترین نمره در
  سطح درس محاسبه می‌شود تا XP بین نسخه‌ها تکرار نشود.
- seed با شناسهٔ ثابت (`q_<lesson>_v<variant>_<order>`) و `upsert` اجرا می‌شود؛
  دیگر سؤال‌ها را پاک و از نو نمی‌سازد.

### ۲٫۲ پاداش روزانه و استریک

- روز محلی با `domain/local-day.ts` از `Asia/Tehran` محاسبه می‌شود؛ خروجی
  `Date` در نیمه‌شب UTC است تا مستقیماً در ستون `@db.Date` بنشیند.
- اولین فعالیت روز در `StreakDay` ثبت می‌شود. `createMany({ skipDuplicates })`
  یکتایی `(userId, day)` را برای «اولین فعالیت امروز» به کار می‌برد، پس دو
  درخواست هم‌زمان نمی‌توانند هر دو پاداش شروع را بگیرند.
- `dailyRewardXp` خالص است: استریک بعدی، پاداش ۷ روزه و هدف روزانه را با سقف
  باقی‌ماندهٔ همان روز تخصیص می‌دهد. ترتیب ثابت است: فعالیت → استریک → هدف.
- `XpEvent`های روزانه `sourceId = YYYY-MM-DD` دارند؛ قید یکتا ضدپرداخت دوباره
  است و مجموع `XpEvent`ها همچنان با `User.xp` برابر می‌ماند.
- داشبورد با `getDailyStatus` همان ردیف‌های ذخیره‌شده را می‌خواند؛ استریک شکسته
  (فاصلهٔ بیش از یک روز) به‌صورت ۰ نمایش داده می‌شود.

نکته‌های امنیتی:

- `isCorrect` و `explanation` هرگز در دادهٔ اولیهٔ صفحه نیستند؛ فقط بعد از
  نمره‌دهی برگردانده می‌شوند.
- اگر پاسخ با همان `idempotencyKey` دوباره برسد، نتیجهٔ ذخیره‌شده برمی‌گردد و
  XP دوباره پرداخت نمی‌شود.
- یکتایی `(userId, reason, sourceId)` در دیتابیس، آخرین خط دفاع ضدپرداخت دوباره است.
- سقف روزانه روی `XpEvent.createdAt` و مرز روز تهران اعمال می‌شود.

## ۳. احراز هویت و نقش‌ها

- `server/auth/config.ts`: Credentials + bcrypt + استراتژی JWT.
- توکن: `id`, `role` — بدون `xp` یا اطلاعات حساس.
- `server/auth/guards.ts`: `getCurrentUser`، `requireUser`، `requireRole`.
  کاربر از دیتابیس خوانده می‌شود تا XP/نقش کهنه نباشد.
- `server/auth/redirects.ts`: فقط مسیر نسبی و هم‌مبدأ برای `next` پذیرفته می‌شود.
- `domain/throttle.ts`: حداکثر ۵ تلاش ناموفق در ۱۵ دقیقه (حافظهٔ فرایند).
  محدودیت: در چند-نمونه‌ای باید Redis شود — در README ذکر شده است.

نقش‌ها: `LEARNER` (پیش‌فرض ثبت‌نام)، `TEACHER`، `ADMIN`. پنل معلم/ادمین در
Sprint 3–4 اضافه می‌شود؛ زیرساخت نقش از الان هست.

## ۴. حالت‌های رابط

| حالت | پیاده‌سازی |
|---|---|
| Loading | `app/(app)/loading.tsx` (اسکلتون) + متن دکمه‌ها در حین ارسال |
| Empty | پیام «هنوز دوره‌ای منتشر نشده» و «این دوره درس ندارد» |
| Error | `app/(app)/error.tsx` با `reset` + پیام‌های فارسی API |
| Not found | `app/(app)/not-found.tsx` برای دوره/درس ناموجود |
| Validation | Zod در Server Action و API + `aria-describedby` طبیعی برچسب‌ها |
| Access | ریدایرکت به `/login?next=...` با حفظ مسیر مقصد |

## ۵. سیستم طراحی و تم

- همهٔ رنگ‌ها در `app/globals.css` توکن معنایی دارند: `--canvas`, `--surface`,
  `--surface-2/3`, `--ink`, `--ink-soft`, `--muted`, `--line`, `--brand`,
  `--accent`, `--danger` و `--on-brand/…`. `@theme inline` آن‌ها را به
  utilityهای Tailwind (`bg-surface`, `text-ink`, `border-line`, …) وصل می‌کند.
- تم تاریک فقط با کلاس `.dark` روی `<html>` و بازتعریف همان توکن‌ها اعمال
  می‌شود؛ کامپوننت‌ها هیچ کلاس `dark:` ندارند و دو تم نمی‌توانند از هم دور بیفتند.
- `domain/theme.ts` کلید ذخیره، سه گزینه و `resolveTheme` را نگه می‌دارد.
  اسکریپت کوچک داخل `app/layout.tsx` پیش از اولین paint تم ذخیره‌شده را اعمال
  می‌کند تا فلش سفید/تاریک رخ ندهد.
- `ThemeToggle` با `useSyncExternalStore` هم `localStorage` و هم تغییر
  `prefers-color-scheme` را دنبال می‌کند؛ سه حالت روشن/تاریک/سیستم دارد.
- `main-nav` مسیر فعال را با `usePathname` و `aria-current="page"` نشان می‌دهد.
- منوی حساب (`account-menu`) نام، ایمیل، نقش، XP/سطح و خروج را نگه می‌دارد؛
  دکمهٔ خروج از هدر شلوغ به داخل منو منتقل شده است.
- `ProgressBar` یک کامپوننت مشترک با toneهای `brand | accent | inverse` است و
  در `XpBar`، کارت دوره و داشبورد استفاده می‌شود؛ `role="progressbar"` و
  `aria-valuetext` دارد.
- دسترسی‌پذیری: لینک پرش به محتوا، `:focus-visible` سراسری، بستن منوها با
  `Escape` و کلیک بیرون، و رنگ متن جداگانه (`--on-brand`) برای کنتراست در
  هر دو تم.

## ۶. استراتژی تست

| نوع | ابزار | نمونه |
|---|---|---|
| واحد دامنه | Vitest | XP، سطح، نمره‌دهی، نرمال‌سازی پاسخ فارسی، چرخش نسخهٔ کوییز، روز محلی/استریک/پاداش روزانه، throttle، تم، Zod |
| محتوا | Vitest | invariant نسخه‌های seed: تعداد و نوع برابر، دقیقاً یک گزینهٔ درست، ترتیب یکتا |
| یکپارچه | Vitest + PostgreSQL | تراکنش attempt، برابری `SUM(XpEvent)=User.xp`، idempotency، XP بهبود، سقف روزانه، نمره‌دهی نسخهٔ انتخابی، استریک/هدف و ریست پس از وقفه |
| E2E | Playwright | ثبت‌نام → درس → کوییز → XP پایدار و داشبورد؛ محافظت مسیر؛ خطای ورود؛ پایداری تم؛ ۳۲۰px |

`npm test` تست‌های یکپارچه را در صورت نبود `DATABASE_URL` رد می‌کند؛ CI همیشه
دیتابیس دارد.

## ۷. مرزهای Sprint 1–2

داخل تا اینجا: احراز هویت، دوره/درس، کوییز سه‌نوعی و چرخشی، XP/سطح، پاداش
روزانه و استریک، ثبت‌نام دوره، E2E دود.

خارج: تعیین سطح، مرور سبک، نشان، کوئست، دوستان، لیدربورد، AI، پنل محتوا، پت.
