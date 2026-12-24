# معماری پیاده‌سازی (Sprint 1–6)

> این سند تصویر «کد واقعی» است، نه معماری آرمانی. هر مسیر در آن وجود دارد و
> در CI ساخته و تست می‌شود. برای تصمیم‌ها `docs/decisions.md` را ببین.

## ۱. لایه‌ها

```text
src/
├─ app/                     رابط (App Router)
│  ├─ (auth)/               login و register — بدون هدر اپ
│  ├─ (app)/                صفحه‌های محافظت‌شده + layout با سایدبار راست و XP
│  │  ├─ courses/           فهرست، جزئیات و درس
│  │  ├─ cases/             پرونده‌های اشتباه بسته + تسلط (Sprint 6)
│  │  ├─ pet/               اتاق همراه یادگیری، دفترچهٔ خاطره‌ها + اشتباه روزانه (Sprint 6)
│  │  └─ dashboard/         امروز برای تو، آمار، دوره‌های من، فعالیت اخیر
│  ├─ api/health/           liveness + دیتابیس
│  ├─ api/auth/[...]        هندلر Auth.js
│  ├─ api/lessons/[id]/     POST پاسخ کوییز
│  ├─ api/cases/            POST ساخت پرونده و مرحلهٔ بعد (Sprint 6)
│  ├─ api/pet/             POST اکشن‌های همراه: adopt | bubble | accessory
│  ├─ api/pet/mistake/      POST پاسخ اشتباه روزانهٔ پت (Sprint 6)
│  ├─ api/reminders/run/    زمان‌بند یادآور استریک (FR-38)
│  └─ reminders/unsubscribe/ لغو یادآور استریک با توکن
├─ components/              UI خالص و کلاینت‌کامپوننت‌ها
│                             (case-runner، pet-mistake-card، quiz-form، …)
├─ domain/                  منطق خالص، بدون Prisma/Next/React
│  ├─ gamification/         قواعد XP/سطح + استریک و پاداش روزانه
│  ├─ companion.ts          قواعد خالص همراه: رشد/سقف، مرحله، شخصیت، آرزو، خاطره، یادگاری، غیبت
│  ├─ learning/             پروندهٔ بسته، تسلط، اشتباه پت، بازخورد مفهومی
│  ├─ notifications/        قواعد خالص یادآور استریک
│  ├─ local-day.ts          مرز روز محلی (Asia/Tehran)
│  ├─ scoring.ts            نمره‌دهی کوییز
│  ├─ quiz-variant.ts       انتخاب نسخهٔ چرخشی کوییز
│  ├─ theme.ts              ترجیح تم + اسکریپت پیش از paint
│  ├─ security/csp.ts       ساخت خالص CSP با nonce یک‌بارمصرف
│  ├─ throttle.ts           محدودیت تلاش ورود
│  ├─ rate-limit.ts         پنجرهٔ ثابت برای APIها
│  ├─ expiring-store.ts     سقف حافظهٔ storeهای درون‌پردازه‌ای
│  ├─ validation/           schemaهای Zod
├─ server/                  فقط سرور
│  ├─ auth/                 password، config، guard، redirect، throttle store
│  ├─ actions/              Server Actions (ثبت‌نام/ورود/خروج/ثبت‌نام دوره)
│  ├─ db/                   کوئری‌های خواندن + قفل تراکنشی XP (`locks.ts`) و `companion.ts`
│  ├─ http/                 خواندن مشترک بدنهٔ JSON با سقف بایت
│  └─ services/             تراکنش‌ها و نوشتن (attempts، cases، xp، evidence، companion-memories، pet-mistakes)
├─ proxy.ts                  CSP با nonce تازه برای هر درخواست
├─ lib/prisma.ts            کلاینت singleton
├─ lib/features.ts          پرچم‌های محیطی سرور برای Sprint 6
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
  ├─ POST /api/lessons/:id/check { variant, questionId, answer }
  │    ├─ auth() → ۴۰۱ اگر مهمان
  │    ├─ Zod (checkAnswerPayloadSchema) → ۴۰۰ برای بدنهٔ نامعتبر
  │    ├─ loadLesson(variant) → بررسی عضویت سؤال در نسخه
  │    ├─ scoreAnswer() → پاسخ درست/توضیح (و فیلد مفهومی با پرچم)
  │    └─ فقط‌خواندنی: بدون نوشتن Attempt/XP/StreakDay/Evidence (no-store، ۱۸۰/دقیقه)
  └─ POST /api/lessons/:id/attempt { idempotencyKey, variant, answers }
       ├─ auth() → ۴۰۱ اگر مهمان
       ├─ Zod → ۴۰۰ برای بدنهٔ نامعتبر / بزرگ
       ├─ loadLesson(variant)  (کلید پاسخ فقط سمت سرور)
       ├─ validate answers: all variant questions answered + option belongs to question
       ├─ scoreAttempt()  (domain، خالص)
       ├─ quizXp()        (domain، سقف روزانه و ضدتکرار)
       ├─ dailyRewardXp() (domain، استریک/هدف/سقف مشترک)
       └─ prisma.$transaction
            ├─ lockUserGamification()  (advisory lock per user)
            ├─ LessonAttempt + AttemptAnswer
            ├─ StreakDay (یکتا روی userId+day)
            ├─ XpEvent (یکتا روی userId+reason+sourceId)
            ├─ User.xp / User.level / استریک
            └─ Enrollment.upsert
```

> کوییز تک‌سؤالی است: `QuizForm` پس از هر پاسخ از `/check` بازخورد فوری می‌گیرد و
> پاسخ‌های غلط را یک بار در صف تمرین (`r:`) تکرار می‌کند. ارسال نهایی فقط پاسخ‌های
> دور اول (`f:`) را به `/attempt` می‌فرستد، پس نمره/XP ذخیره‌شده همان دور اول است.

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
- ارسال ناقص پذیرفته نمی‌شود: پاسخ باید دقیقاً همهٔ سؤال‌های نسخهٔ سروشده را
  پوشش بدهد و هر `optionId` باید متعلق به همان سؤال باشد. بدون این بررسی، یک
  پاسخ می‌توانست درس را کامل کند یا گزینهٔ سؤال دیگر/ناموجود ذخیره شود.
- همهٔ نوشتن‌های XP برای یک کاربر با `pg_advisory_xact_lock(hashtext(userId))`
  در `server/db/locks.ts` سریال می‌شوند و خواندن‌های `User.xp`، بهترین نمره و
  جمع روزانه داخل همان تراکنش انجام می‌شود؛ بنابراین دو درخواست هم‌زمان نه XP
  گم می‌کنند، نه پاداش تکمیل/کمال را دوباره می‌گیرند و نه از سقف روزانه رد
  می‌شوند. `User.xp` با `increment` نوشته می‌شود تا حتی هنگام rollback جزئی
  نیز با دفتر `XpEvent` هم‌خوان بماند.
- هر API نوشتنی بدنه را با `server/http/json-body.ts` می‌خواند: اول
  `Content-Length` و بعد طول واقعی UTF-8 بررسی می‌شود، پس سقف بایت برای متن
  فارسی هم دقیق است و بدنهٔ خیلی بزرگ پیش از بافر شدن رد می‌شود.
- throttle ورود و storeهای rate limit با `domain/expiring-store.ts` سقف ۱۰٬۰۰۰
  کلید دارند؛ ورودی منقضی یا قدیمی‌ترین کلید جای کلید جدید را باز می‌کند تا
  کلیدهای ساختگی باعث رشد بی‌پایان حافظه نشوند.

## ۳. احراز هویت و نقش‌ها

- `server/auth/config.ts`: Credentials + bcrypt + استراتژی JWT.
- توکن: `id`, `role` — بدون `xp` یا اطلاعات حساس.
- `server/auth/guards.ts`: `getCurrentUser`، `requireUser`، `requireRole`.
  کاربر از دیتابیس خوانده می‌شود تا XP/نقش کهنه نباشد.
- `server/auth/redirects.ts`: فقط مسیر نسبی و هم‌مبدأ برای `next` پذیرفته می‌شود.
- `domain/throttle.ts`: حداکثر ۵ تلاش ناموفق در ۱۵ دقیقه (حافظهٔ فرایند).
  محدودیت: در چند-نمونه‌ای باید Redis شود — در README ذکر شده است.
- `server/actions/auth.ts`: ثبت‌نام هم قبل از bcrypt (cost 12) با
  `consumeRateLimit` سقف دارد (۳۰ در ۱۰ دقیقه برای هر IP). کلید throttle ورود و
  ثبت‌نام از `clientAddress()` می‌آید که اولین `x-forwarded-for` یا `x-real-ip`
  را می‌خواند؛ در استقرار پشت پراکسی، پراکسی مورد اعتماد باید این هدرها را
  بازنویسی کند تا کلید قابل جعل نباشد.

نقش‌ها: `LEARNER` (پیش‌فرض ثبت‌نام)، `TEACHER`، `ADMIN`. پنل معلم و صف
بازبینی ادمین در S3-E اضافه شدند؛ `requireRole` نقش را سمت سرور بررسی می‌کند
(ادمین به‌عنوان اَبَرکاربر همهٔ مسیرهای معلم را هم می‌بیند).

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

- همهٔ رنگ‌ها در `app/globals.css` توکن معنایی دارند: `--bg`, `--surface`,
  `--surface-2/3`, `--text`, `--text-soft`, `--text-muted`, `--border`,
  `--primary`, `--success`, `--warning`, `--danger` و `--on-*`. `@theme inline`
  آن‌ها را به utilityهای Tailwind (`bg-surface`, `text-ink`, `border-line`, …)
  وصل می‌کند. نام‌های قدیمی `--canvas`/`--ink`/`--brand`/`--accent` به‌عنوان
  alias به توکن‌های جدید اشاره می‌کنند تا کد فعلی نشکند.
- پنج پالت با `data-theme` روی `<html>` انتخاب می‌شود: `dark` (پیش‌فرض)،
  `light`، `forest`، `violet` و `system`. «system» در اسکریپت پیش از paint به
  `light`/`dark` حل می‌شود و تغییر زندهٔ `prefers-color-scheme` را دنبال می‌کند.
  کلاس `dark` برای سازگاری با مصرف‌کننده‌های قدیمی روی `<html>` نگه داشته
  می‌شود، ولی پالت فقط از `data-theme` می‌آید.
- پنل‌های تیرهٔ برندشده (هدر دوره، کارت داشبورد، صفحهٔ اصلی، ورود و کارت
  اشتراک نتیجه) از توکن‌های `--inverse-*` استفاده می‌کنند تا در هر پنج تم
  خوانا بمانند و ظاهر برند حفظ شود.
- `domain/theme.ts` کلید ذخیره، پنج گزینه، `swatch` پیش‌نمایش و `resolveTheme`
  را نگه می‌دارد. اسکریپت کوچک داخل `app/layout.tsx` پیش از اولین paint تم
  ذخیره‌شده را با `data-theme` و `color-scheme` اعمال می‌کند تا فلش رخ ندهد.
- `ThemeSwitcher` با `useSyncExternalStore` هم `localStorage` و هم تغییر
  `prefers-color-scheme` را دنبال می‌کند؛ منوی کشویی هر تم را با پیش‌نمایش رنگی
  نشان می‌دهد، با Esc/کلیک بیرون بسته می‌شود و انتخاب را ذخیره می‌کند.
- متن‌های محتوایی و فرم‌ها حداقل ۱۴px هستند و متادیتای فشرده ۱۲px می‌ماند.
  نسبت کنتراست متن/پس‌زمینه در هر پنج پالت حداقل ۴٫۵:۱ است.
- `app-sidebar` مسیر فعال را با `usePathname` و `aria-current="page"` نشان می‌دهد.
  در دسکتاپ ثابت است و در موبایل به کشوی راست با حلقهٔ فوکوس، Esc و بک‌دراپ
  تبدیل می‌شود (جزئیات در ۹٫۱۰).
- منوی حساب (`account-menu`) هویت کاربر (نام، ایمیل، نقش) را در سرصفحه نشان
  می‌دهد و فقط سه گزینه دارد: تنظیمات حساب، دستاوردها و خروج. دکمهٔ خروج از هدر
  شلوغ به داخل منو منتقل شده و میان‌برهای دیگر در سایدبار نقش‌آگاه هستند.
- فهرست دوره‌ها (`/courses`) کارت‌های عریض یک‌ردیفه دارد؛ عنوان و توضیح در ستون
  اصلی و نوار پیشرفت/دکمهٔ اقدام در ستون کنار قرار می‌گیرد.
- در فهرست درس‌های هر دوره، درس جاری حاشیهٔ primary و دکمهٔ پرشدهٔ «شروع» دارد،
  درس‌های کامل‌شده با «مرور» ثانویه آرام شده‌اند و درس‌های بعدی فقط از نظر
  بصری قفل‌اند (همه قابل ورود هستند). اعداد XP با `<bdi dir="ltr">` ایزوله
  می‌شوند تا «۳۰ XP» هرگز برعکس دیده نشود.
- `domain/lesson-content.ts` مارک‌داون درس را بر اساس `##` به مقدمه و بخش‌های
  کوتاه تقسیم می‌کند؛ تیتر `#` (که در هدر صفحه آمده) حذف می‌شود و `##` داخل
  بلوک کد نادیده گرفته می‌شود. هر بخش یک کارت است و اگر تعدادشان فرد باشد
  آخرین کارت تمام‌عرض می‌شود.
- گزینه‌های کوییز حداقل ۴۸px و ۱۶px هستند، کل ردیف `label` کلیک‌پذیر است و
  انتخاب فعلی primary می‌شود. بعد از ارسال نهایی گزینهٔ درست سبز/تیک، انتخاب
  غلط قرمز/ضربدر و بقیه محو می‌شوند؛ نمره‌دهی و XP همچنان سمت سرور است.
- `ProgressBar` یک کامپوننت مشترک با toneهای `brand | accent | inverse` است و
  در `XpBar`، کارت دوره و داشبورد استفاده می‌شود؛ `role="progressbar"` و
  `aria-valuetext` دارد.
- دسترسی‌پذیری: لینک پرش به محتوا، `:focus-visible` سراسری، بستن منوها با
  `Escape` و کلیک بیرون، و رنگ متن جداگانه (`--on-brand`) برای کنتراست در
  هر دو تم.

## ۶. استراتژی تست

| نوع | ابزار | نمونه |
|---|---|---|
| واحد دامنه | Vitest | XP، سطح، نمره‌دهی، نرمال‌سازی پاسخ فارسی، چرخش نسخهٔ کوییز، روز محلی/استریک/پاداش روزانه، قاعدهٔ تعیین سطح، انتخاب/سقف مرور، قرارداد AI، throttle، تم، Zod |
| محتوا | Vitest | invariant نسخه‌های seed: تعداد و نوع برابر، دقیقاً یک گزینهٔ درست، ترتیب یکتا، هشت سؤال تعیین سطح، دسترس‌بودن سطح ۳ |
| یکپارچه | Vitest + PostgreSQL | تراکنش attempt، برابری `SUM(XpEvent)=User.xp`، idempotency، XP بهبود، سقف روزانه، نمره‌دهی نسخهٔ انتخابی، استریک/هدف و ریست پس از وقفه، ذخیره/ادامهٔ تعیین سطح، پرداخت یک‌بارهٔ XP مرور، کش و رد خروجی نامعتبر AI، کوئست lazy/سقف/انقضا، مسیر تطبیقی، کش و امنیت Tutor |
| E2E | Playwright | ثبت‌نام → درس → کوییز → XP پایدار و داشبورد؛ تعیین سطح و بازگشت به داشبورد؛ مرور اشتباه‌ها و پرداخت یک‌باره؛ محافظت مسیر؛ خطای ورود؛ پایداری تم؛ ۳۲۰px؛ نشان؛ کوئست روزانه؛ مسیر تطبیقی؛ سه حالت Tutor و تزریق prompt؛ سایدبار دسکتاپ/کشوی موبایل |

`npm test` تست‌های یکپارچه را در صورت نبود `DATABASE_URL` رد می‌کند؛ CI همیشه
دیتابیس دارد.

## ۷. تعیین سطح (Placement)

- بانک جدا: `PlacementQuestion` / `PlacementOption` با هشت سؤال ثابت و ترتیب
  `order`. این بانک از `Question` درس‌ها جداست و از seed پر می‌شود.
- صفحهٔ تعیین سطح سؤال‌ها را سمت سرور و **بدون** `isCorrect` و `explanation`
  می‌گیرد؛ `POST /api/placement` با Zod اعتبارسنجی و با همان `scoreAttempt` کوییز
  نمره می‌دهد (منطق نمره‌دهی دوباره نوشته نشده است).
- `PlacementResult` وضعیت (`IN_PROGRESS` / `COMPLETED`)، پاسخ‌ها، نمره و
  `recommendedLessonId` را نگه می‌دارد. `userId` یکتاست، پس برای هر کاربر حداکثر
  یک رکورد وجود دارد؛ `NOT_STARTED` یک وضعیت نمایشی است که از نبودِ رکورد
  استنتاج می‌شود و در دیتابیس ذخیره نمی‌شود.
- پاسخ ردشده با `optionId: null` و بدون نمره ذخیره می‌شود؛ آزمون ادامه می‌یابد.
- `recommendLessonIndex` یک قاعدهٔ قطعی روی نسبت پاسخ درست به تعداد درس‌هاست.
  نتیجه فقط مشورتی است: هیچ درسی قفل نمی‌شود و `User.xp`/`User.level` تغییر
  نمی‌کند. توصیف «تطبیقی/adaptive» در اسناد قدیمی با این پیاده‌سازی جایگزین شده
  است.

## ۸. مرور اشتباه‌ها (Review)

- `src/domain/review.ts`: پنجرهٔ ۱۴ روزه، حداقل ۳ سؤال واجد شرایط، حداکثر ۵
  سؤال در هر جلسه، و قاعدهٔ XP مرور.
- `src/server/db/review.ts`: از `AttemptAnswer`های غلط تلاش‌های کامل‌شده و
  درس‌های دورهٔ منتشرشده، سؤال‌های یکتا را جدیدترین‌اول انتخاب می‌کند.
- `src/server/services/review.ts`: پاسخ‌ها را با `scoreAttempt` موجود نمره
  می‌دهد، `ReviewSession`/`ReviewAnswer` را در یک تراکنش می‌نویسد و برای هر
  سؤال تازه‌بازیابی‌شده `correctAnswerXp` پرداخت می‌کند.
- ضدتکرار: `XpEvent` با `reason = review_correct` و `sourceId = questionId` و
  قید یکتای `(userId, reason, sourceId)`. مرور دوباره همان سؤال‌ها برای تمرین
  مجاز است ولی XP دوباره نمی‌دهد. سقف روزانه هم اعمال می‌شود.
- مرور `StreakDay` نمی‌سازد و استریک/هدف روزانه را جلو نمی‌برد؛ نتیجه در
  داشبورد (کارت «مرور اشتباه‌ها») و ناوبری اصلی لینک دارد.

## ۹. گیت‌وی AI، تولید کوییز زمان تألیف و Tutor یادگیرنده

- `src/domain/ai/quiz-contract.ts`: قرارداد صریح Zod برای ورودی و خروجی. خروجی
  باید دقیقاً یک گزینهٔ درست در هر سؤال، دو گزینه برای `TRUE_FALSE`، ترتیب
  پیوستهٔ سؤال/گزینه و **نسخه‌های هم‌سطح** (تعداد سؤال و ترکیب نوع برابر) داشته
  باشد.
- `src/server/ai/provider.ts`: مرز پرووایدر با `server-only`. پیش‌فرض
  `LLM_PROVIDER=mock` است و بدون هیچ API key کار می‌کند؛ هر مقدار دیگری در
  Sprint 2 صریحاً خطا می‌دهد تا فراخوانی ناخواستهٔ سرویس خارجی رخ ندهد.
  `LLM_API_KEY` فقط سمت سرور خوانده می‌شود و هرگز به کامپوننت کلاینت نمی‌رسد.
- `src/server/ai/quiz-generator.ts`: `generateAndCacheQuiz` ورودی را اعتبارسنجی
  می‌کند، `cacheKey = SHA-256` ورودی متعارف می‌سازد، خروجی را دوباره با Zod
  اعتبارسنجی می‌کند، با درخواست تطبیق می‌دهد و فقط خروجی معتبر را در
  `AiQuizGeneration` ذخیره می‌کند. خطای provider یا خروجی نامعتبر کش نمی‌شود.
- این مسیر **فقط زمان تألیف** است (`npm run ai:generate-quiz -- --lesson <slug>`)
  و کوییز زمان اجرا همان ردیف‌های مورد اعتماد seed را می‌خواند.
- `src/domain/ai/tutor-contract.ts` قرارداد Tutor را تعریف می‌کند: ورودی
  `questionId/mode/givenOptionId|givenText` و خروجی دقیقاً پنج‌فیلدی
  `explanation/example/nextStep/mode/safe`. `buildTutorPrompt` متن یادگیرنده را
  داخل `[DATA]` بعد از قواعد می‌گذارد؛ `leaksAnswer` اعلام پاسخ و متن گزینهٔ
  درست را می‌گیرد.
- `src/server/services/tutor.ts`: context را از سؤال/درس منتشرشده و سطح کاربر
  می‌سازد؛ در حالت راهنما `correctAnswerTexts=[]` و `storedExplanation=null` است.
  provider با timeout و تعداد تلاش پیکربندی‌شده (`LLM_TIMEOUT_MS` /
  `LLM_MAX_ATTEMPTS`؛ پیش‌فرض هشت ثانیه و یک retry) صدا زده می‌شود؛ خروجی نامعتبر
  یا ناامن و هر خطای provider به `buildFallback` می‌رسد و کش نمی‌شود.
- `src/server/ai/tutor-provider.ts` و `feedback-provider.ts`: پیش‌فرض `mock`
  قطعی؛ آداپتور سازگار با OpenAI فقط با `TUTOR_PROVIDER=openai` /
  `FEEDBACK_PROVIDER=openai` و `LLM_API_KEY` سرور. تولید کوییز همچنان مستقل و
  mock-only است.
- `POST /api/tutor`: auth، Zod، سقف بدنهٔ ۱۶KB، rate limit هر کاربر (۲۰/دقیقه)
  و پاسخ `Cache-Control: no-store`. UI سه دکمهٔ حالت را زیر هر پاسخ کوییز نشان
  می‌دهد؛ پاسخ کامل پس از اعتبارسنجی رندر می‌شود (بدون streaming در Sprint 3).
- جزئیات پنج‌گانهٔ هر قابلیت در [`ai.md`](./ai.md) آمده است.

## ۹٫۱ تألیف، بازبینی و AuditLog

- `src/domain/authoring/course-workflow.ts`: جدول گذارهای `Course.status`
  (`DRAFT → PENDING_REVIEW → PUBLISHED`؛ رد → `DRAFT`؛ لغو → `UNPUBLISHED`)،
  برچسب/رنگ وضعیت، `isEditable`، `canSubmit` و `isLearnerVisible` — تنها منبع
  قواعد UI و سرور.
- `src/domain/authoring/validation.ts`: Zod دوره/درس/سؤال (شامل پاسخ کوتاه و
  الزام «دقیقاً یک گزینهٔ درست»)، slug امن، یادداشت بازبینی و پیش‌نویس AI.
- `src/server/services/authoring.ts`: ساخت/ویرایش دوره و درس/سؤال تنها اگر
  `authorId` متعلق به معلم یا نقش `ADMIN` باشد و وضعیت قابل ویرایش باشد؛ هر
  اقدام در همان تراکنش یک `AuditLog` می‌نویسد. `submitForReview` حداقل یک درس
  و یک سؤال می‌خواهد. `approve`/`reject`/`unpublish` فقط برای ادمین.
- `src/server/actions/authoring.ts`: Server Actionها با `requireRole`، اعتبارسنجی
  دوباره در سرویس و ریدایرکت امن با پیام فارسی؛ هیچ منطقی در کلاینت نیست.
- `src/app/(app)/teacher/...`: فهرست دوره‌های من، ساخت پیش‌نویس، ویرایش متادیتا،
  افزودن درس/سؤال و ارسال به بازبینی. `AiDraftPanel` پیشنهاد مدل را نشان می‌دهد
  و فقط با کلیک معلم ذخیره می‌شود.
- `src/app/(app)/admin/moderation`: صف `PENDING_REVIEW`، تأیید/رد با یادداشت،
  فهرست منتشرشده‌ها برای لغو انتشار و ۲۰ اقدام آخر audit.
- `POST /api/authoring/draft`: auth، نقش معلم/ادمین، سقف بدنهٔ ۱۲۸KB، rate limit
  ۱۰/دقیقه، `no-store`؛ تولید هرگز Course/Lesson را تغییر نمی‌دهد و پیش‌نویس
  ذخیره‌شده هم وضعیت را از `DRAFT` خارج نمی‌کند.
- همهٔ کوئری‌های یادگیرنده (فهرست، جزئیات، کوییز، مرور، Tutor) فقط
  `status = PUBLISHED` را می‌بینند؛ Draft با URL مستقیم هم رندر محتوا نمی‌کند.

## ۹٫۲ دوستان و لیدربورد هفتگی

- `src/domain/social/friendship.ts`: قواعد خالص زوج دوستی — `pairKey` از دو
  userId مرتب‌شده، رد درخواست به خود، `requestOutcome` (درخواست/در انتظار/دوست)
  و «فقط گیرنده می‌تواند بپذیرد/رد کند».
- `src/domain/social/week.ts`: بازهٔ شنبه ۰۰:۰۰ تا شنبه ۰۰:۰۰ به وقت
  `Asia/Tehran` (تبدیل به UTC) و `rankLeaderboard` با تساوی‌شکنی نام سپس id،
  ۱۰ نفر اول و رتبهٔ واقعی بیننده.
- `src/server/db/friends.ts`: تنها لایهٔ Prisma برای دوستی؛ `pairKey` یکتا در
  دیتابیس، `accept` با `updateMany` شرطی (پذیرش هم‌زمان تکراری خطا نمی‌دهد) و
  جمع XP هفتگی با `groupBy` روی `XpEvent`.
- `src/server/services/friends.ts`: ایمیل دقیق و lowercase برای افزودن (بدون
  مرور کاربران)، نقش‌های مجاز (فقط گیرنده/عضو)، حذف ردیف هنگام رد/حذف و ساخت
  برد نهایی = دوستان `ACCEPTED` + خود کاربر.
- `src/server/actions/friends.ts`: Server Actionها با `requireUser`، پیام فارسی
  و rate limit ساده روی ارسال درخواست.
- `src/domain/social/friend-invite.ts`: ساخت/اعتبارسنجی توکن ۳۲نویسه‌ای
  base64url، انقضای ۳۰روزه و `isFriendInviteActive`؛ خالص و بدون دسترسی داده.
- `src/server/services/friend-invites.ts`: یک لینک فعال برای هر کاربر
  (`FriendInvite.inviterId` یکتا)، چرخش توکن با ساخت مجدد، لغو، نمای عمومی بدون
  ایمیل و پذیرش دعوت. پذیرش، ردیف `Friendship` با `requesterId = inviter` و
  وضعیت `ACCEPTED` می‌سازد (یا درخواست `PENDING` موجود در هر جهت را می‌پذیرد)،
  در برخورد هم‌زمان به ردیف موجود همگرا می‌شود و نشان‌ها را best-effort اعمال
  می‌کند.
- `src/app/(app)/friends` و `/leaderboard`: فرم افزودن، بخش لینک دعوت با
  کپی/ساخت مجدد/لغو، درخواست‌های دریافتی/ارسالی، حذف دوست، جدول رتبه‌ها با
  هایلایت خود کاربر، رتبهٔ بیرون از ۱۰ و حالت خالی.
- `src/app/invite/[token]/page.tsx`: صفحهٔ عمومی دعوت (خارج از گروه `(app)`) با
  حالت‌های مهمان/سازنده/دوست قبلی/درخواست در انتظار/آمادهٔ پذیرش؛ متادیتای
  `noindex` و مسیر `/invite/` در `robots.ts` مسدود است. پس از ورود یا ثبت‌نام،
  پارامتر `next` کاربر را به همین صفحه برمی‌گرداند.
- رتبه فقط از `XpEvent` هفتهٔ جاری است؛ `User.xp` (کل تاریخچه) هرگز منبع رتبه
  نیست و snapshot هفتگی در Sprint 3 ذخیره نمی‌شود.

## ۹٫۳ بازخورد کیفی پاسخ کوتاه

- `src/domain/ai/feedback-contract.ts`: خروجی Zod فقط `comment` و `nextStep`؛
  فیلد نمره وجود ندارد چون نمره سمت سرور قطعی است. `buildShortAnswerFeedbackPrompt`
  قواعد را اول و متن یادگیرنده را داخل `[DATA]` می‌گذارد و
  `buildShortAnswerFallback` متن امن قطعی می‌سازد.
- `src/server/ai/feedback-provider.ts`: مرز `ShortAnswerFeedbackProvider` با
  `server-only`؛ mock قطعی و آداپتور سازگار با OpenAI فقط با `LLM_API_KEY`.
- `src/server/services/feedback.ts`: کش `AiResponseCache` با
  `feature=short_answer_feedback` و کلید SHA-256 از سؤال، پاسخ‌های پذیرفته‌شده،
  پاسخ نرمال‌شده، درستی و provider/model؛ timeout/تلاش قابل تنظیم؛ فقط خروجی
  معتبر کش می‌شود و هر خطا/خروجی نامعتبر به fallback می‌رسد. این سرویس هرگز
  خطای provider را به لایهٔ attempt پرتاب نمی‌کند.
- `src/server/services/attempts.ts`: ابتدا تراکنش نمره/XP/کوئست/نشان کامل
  می‌شود، بعد برای هر `SHORT_TEXT` بازخورد تولید و در `AttemptAnswer.feedback`
  ذخیره می‌شود؛ replay همان مقدار ذخیره‌شده را برمی‌گرداند. خطای ذخیرهٔ بازخورد
  فقط persistence را از دست می‌دهد، نه پاسخ این درخواست.
- `src/components/quiz-form.tsx`: بازخورد را با `data-testid="short-answer-feedback"`
  زیر توضیح همان سؤال نشان می‌دهد؛ برای سؤالات گزینه‌ای چیزی رندر نمی‌شود.

## ۹٫۴ دفتر مصرف، سهمیه و پنل AI ادمین (S4-A)

- `src/domain/ai/quota.ts`: قواعد خالص سهمیه و هزینه — خواندن و clamp کردن
  `AI_RATE_LIMIT_PER_MINUTE` / `AI_DAILY_TOKEN_BUDGET`، خواندن قیمت اختیاری
  `LLM_PRICE_*_PER_1M`، نرمال‌سازی `usage` سازگار با OpenAI و محاسبهٔ هزینهٔ
  شش‌رقمی. بودجهٔ `0` یعنی بدون سقف.
- `src/server/ai/invoke.ts`: اجرای مشترک provider با timeout و retry محدود که
  خروجی، `usage` و `latencyMs` را برمی‌گرداند؛ خطا هم به‌صورت نتیجه برگردانده
  می‌شود تا بتوان شکست را در دفتر مصرف ثبت کرد.
- `src/server/ai/usage.ts`: `getAiRuntimeSettings` (مقادیر ذخیره‌شدهٔ `AiSetting`
  یا fallback به env)، `checkAiQuota` (کلید خاموش‌کردن قابلیت → suspend ادمین →
  سقف نرخ دقیقه‌ای → بودجهٔ توکن امروز) و `recordAiUsage` (درج `AiUsageLog`).
  خطای ثبت لاگ هرگز پاسخ یادگیرنده را نمی‌شکند و خطای خواندن تنظیمات fail-open
  است.
- آداپتورهای واقعی با `metered: true` و `respondWithUsage` مشخص می‌شوند؛ mock
  این پرچم را ندارد، پس تست/دمو هیچ ردیف مصرفی نمی‌سازد. کلید خاموش‌کردن
  قابلیت روی mock هم اعمال می‌شود و متن cache‌شده را برنمی‌گرداند.
- Tutor پس از cache miss سهمیه را می‌سنجد: عبور از نرخ/بودجه یا خاموش‌بودن →
  fallback قطعی با پرچم `quota`/`disabled`؛ suspend → `TutorError("throttled")`
  و `429`. بازخورد پاسخ کوتاه همیشه به fallback می‌رود و تلاش را rollback
  نمی‌کند.
- `src/server/services/ai-usage.ts`: تجمیع فقط‌خواندنی بازهٔ ۷/۳۰/۹۰ روز
  (درخواست، توکن، هزینه، نرخ موفقیت، تفکیک feature، کاربران پرمصرف)،
  `suspendAiUser`/`restoreAiUser` و `updateAiSettings` با `AuditLog` در همان
  تراکنش؛ `getAiAdminSettings` مقادیر مؤثر و متادیتای آخرین ذخیره را می‌دهد.
- `src/domain/ai/quota.ts`: اعتبارسنجی فرم ادمین (`parseAiSettingsForm`)،
  clamp کردن مقادیر ذخیره‌شده و خواندن کلیدهای قابلیت.
- `src/app/(app)/admin/ai-usage`: نمای ادمین + فرم سقف/بودجه/کلیدهای قابلیت و
  فرم suspend/restore؛ ناوبری نقش‌آگاه لینک «مصرف AI» را فقط برای `ADMIN`
  نشان می‌دهد.
- `src/domain/analytics/admin.ts`: قواعد تجمیع خالص تحلیل ادمین (S4-B)؛
  `summarizeLessons` نرخ تکمیل را از کاربران یکتا می‌سازد، `summarizeAttempts`
  میانگین درصد تلاش‌های کامل با `maxScore > 0` را می‌دهد، `rankHardQuestions`
  فقط سؤال‌های `n≥5` با خطای اکیداً بالای ۵۰٪ را نگه می‌دارد و
  `buildDailyActiveUsers` روزهای محلی را بدون شکاف صفر‌پر می‌کند.
- `src/server/services/analytics.ts`: بارگذاری یک‌بارهٔ تلاش‌ها و شمارش پاسخ‌ها با
  `groupBy`، سپس تجمیع با توابع بالا؛ بازه از `zonedDayStart` شروع می‌شود
  (ابتدای روز محلی تهران، نه نیمه‌شب UTC). این سرویس هیچ نوشتنی ندارد.
- `src/app/(app)/admin/analytics`: کارت‌های تلاش/میانگین نمره/کاربران فعال،
  جدول نرخ تکمیل درس‌ها، فهرست سؤال‌های سخت و نمودار DAU؛ حالت دادهٔ کم پیام
  روشن دارد. لینک «تحلیل» فقط برای `ADMIN` در ناوبری و منوی حساب دیده می‌شود.

## ۹٫۵ پروفایل، تنظیمات و منطقهٔ زمانی per-user (S4-C)

- `src/domain/settings/options.ts`: allow-list مشترک آواتارها (دو شخصیت پیکسلی
  `boy`/`girl`، پیش‌فرض `boy`) و منطقه‌های زمانی IANA؛ هیچ رشتهٔ آزاد یا آپلود
  فایلی پذیرفته نمی‌شود. `avatarFor` برای کلید قدیمی/ناشناس به آواتار پیش‌فرض
  برمی‌گردد. رسم پیکسلی در `src/components/avatar-art.tsx` است.
- `src/domain/validation/settings.ts`: Zod برای نام ۲–۴۰، آواتار/منطقهٔ مجاز،
  بولی‌های صدا/سکوت، ساعت‌های ۰–۲۳ با شروع ≠ پایان و ساعت یادآور ۰–۲۳؛ اگر
  یادآور فعال باشد، ساعت آن نباید داخل ساعات آرام باشد.
- `src/server/services/settings.ts`: خواندن `User` + `UserSetting` با پیش‌فرض‌های
  مستند و ذخیرهٔ تراکنشی (`user.update` + `userSetting.upsert`) تا فرم نیمه‌ذخیره
  نشود؛ `UserSetting` رابطهٔ یک‌به‌یک با `userId` یکتا و Cascade دارد. توکن لغو
  یادآور فقط در تراکنش و هنگام فعال‌بودن ساخته/حفظ می‌شود و با خاموش‌کردن `null`
  می‌شود.
- `src/app/(app)/settings` + `src/server/actions/settings.ts`: صفحهٔ RTL با
  آواتار رادیویی، ساعت آرام قابل‌عبور از نیمه‌شب و بخش «یادآور مطالعه»؛ خطای Zod با
  `?error` و موفقیت با `?saved=1`؛ پس از ذخیره `revalidatePath("/", "layout")`
  هدر/داشبورد را تازه می‌کند.
- **یادآور استریک ایمیلی (FR-38 / UC-15):** `src/domain/notifications/study-reminder.ts`
  قواعد خالص `isQuietHour`، `isStreakAtRisk` (شامل کارت مرخصی) و
  `shouldSendStudyReminder` را دارد؛ `src/server/email/study-reminder-email.ts` قالب
  فارسی RTL با escape مشترک `html.ts` می‌سازد؛ `src/server/services/study-reminders.ts`
  کاربران opt-in را در منطقهٔ زمانی خودشان ارزیابی می‌کند، `lastReminderSentOn` را
  اتمیک claim می‌کند (حداکثر یک ایمیل در روز محلی)، خطا را برمی‌گرداند و توکن لغو
  را مدیریت می‌کند. `src/app/api/reminders/run/route.ts` (`GET`/`POST` با
  `REMINDER_CRON_SECRET`) و `npm run reminders:run` زمان‌بند را اجرا می‌کنند.
  `src/app/reminders/unsubscribe` صفحهٔ تأیید عمومی با `noindex` است و
  `src/app/robots.ts` مسیر `/reminders/` را مسدود می‌کند؛ همان transport ایمیل
  بازیابی رمز (Resend/outbox/console) استفاده می‌شود و Push مرورگر پیاده نشده است.
- مرز روز: `getCurrentUser` و همهٔ سرویس‌های وابسته `User.timeZone` را به
  `localDayStart`/`zonedDayStart`/`weekRangeFor` می‌دهند. `getDailyStatus`,
  `getQuestBoard`, `submitAttempt`, `submitReview` و لیدربورد دوستان اکنون
  بازهٔ واقعی نیمه‌شب محلی خود کاربر را می‌گیرند؛ تاریخ‌های `@db.Date` دست‌نخورده
  می‌مانند و فقط محاسبات بعدی با منطقهٔ جدید انجام می‌شوند. انقضای کوئست هم به
  لحظهٔ واقعی نیمه‌شب محلی (نه نیمه‌شب UTC) منتقل شد.
- تحلیل ادمین عمداً روی روز محلی تهران می‌ماند تا اعداد سراسری بین ادمین‌ها ثابت
  باشد (ADR-027)؛ منطقهٔ شخصی روی گزارش سراسری اثر ندارد.

## ۹٫۶ همراه یادگیری که به یاد می‌آورد (بازطراحی S4-D · ADR-051)

> چرخهٔ قدیمی «امتیاز مراقبت / نوازش/غذا/بازی / گالری گونه‌ها / پنج مرحلهٔ
> `MASTER`» بازنشسته شد. داده‌ها و ستون‌های قدیمی برای سازگاری افزودنی
> باقی مانده‌اند ولی در قواعد جدید خوانده نمی‌شوند و API فقط سه اکشن
> `adopt | bubble | accessory` را می‌پذیرد. جزئیات تاریخی در ADR-029/030/031.

- `src/domain/companion.ts`: قواعد خالص و تست‌پذیر همراه:
  `companionDayRawGrowth`/`companionDailyGrowth`/`companionGrowthFor` با سقف هر
  دسته و سقف روزانهٔ `COMPANION_GROWTH` (درس `۱۰` حداکثر `۲`/روز، کوئست `۶`
  حداکثر `۳`/روز، پروندهٔ بسته `۱۲` حداکثر `۲`/روز، روز یادگیری `۴`، سقف کل
  `۳۰` در روز)؛ `companionStageFor`/`companionStageProgressFor` با چهار مرحلهٔ
  `BABY → SMALL → TEEN → ADULT` و آستانه‌های `0/30/90/200`؛ اعتبارسنجی/نرمال‌سازی
  نام همراه (`۲–۲۰` نویسه)؛ `companionPersonalityFor` با شاخه‌های قطعی
  `steady/curious/brave/adventurous` از عادت‌های مطالعه؛ `pickCompanionDailyWish`
  برای یک آرزوی روزانه از مرورهای موعددار/کوئست‌های باز/درس ضعیف/درس تازه یا
  استراحت؛ مرتب‌سازی و بریدن خاطره‌ها؛ یادگاری‌های مرحله‌ای
  (`bookmark` در SMALL، `scarf` در TEEN، `lamp` در ADULT)؛ `companionAbsenceFor`
  برای غیبت آرام (بیش از سه روز → `resting` و پیام گرم بازگشت، بدون جریمه)؛
  و سازندگان خالص خاطره (`companionAdoptionMemory`, `companionLessonMemory`,
  `companionQuestMemory`, `companionReviewMemory`, `companionCaseClosedMemory`,
  `companionStageMemory`) با `eventKey` یکتا. هیچ‌کدام `Math.random`، شبکه، Prisma
  یا React ندارند.
- `src/domain/pet.ts`: قواعد مشترک هویت/گزینه‌ها/واکنش/حال‌وهوا/ساعات آرام و
  پاداش همراهی (`petBondXpFor` با `۰/۱/۲/۳/۵` برای سازگاری نوع مرحله، اما رشد
  جدید فقط چهار مرحله و پاداش `۰/۱/۲/۳` می‌سازد) را نگه می‌دارد.
  `PET_ACTIVITY_LABEL`, `petMoodFor`, `pickIdleAction`, `pickReaction`,
  `isQuietHour`, `canShowBubble` و `bubbleEventFor` بدون تغییر رفتار برای
  حالت زنده/حباب استفاده می‌شوند.
- `src/server/db/companion.ts`: فقط‌خواندنی — `loadCompanionProgress` شمارش‌های
  واقعی (`LessonAttempt.completedAt != null`، مرورها و درس‌های متمایز) را با
  `loadCompanionGrowthSummary` جمع می‌زند: یک کوئری تجمیعی SQL روی
  `StreakDay`/`Quest.COMPLETED`/`CaseFile.CLOSED` که روز محلی پرونده‌ها را با
  `timeZone` تبدیل می‌کند، سقف هر روز را در همان‌جا اعمال می‌کند و فقط
  `growthScore`/`activeDays`/`todayGrowth`/`todayLessons` و شمارش کوئست/پرونده را
  برمی‌گرداند؛ `loadCompanionGrowthScore` برای سایدبار فقط همین یک کوئری را
  اجرا می‌کند. `loadCompanionMemories` خاطره‌ها را مرتب و با تاریخ محلی فارسی
  برمی‌گرداند. هیچ نوشتنی روی خواندن نیست.
- `src/server/services/companion-memories.ts`: `recordCompanionMemories` با
  `createMany({ skipDuplicates: true })` روی `eventKey` یکتا idempotent است؛
  `recordCompanionMemoriesBestEffort` خطا را می‌بلعد/لاگ می‌کند تا مسیر
  یادگیری هرگز به‌خاطر خاطره rollback/شکست نخورد.
- `src/server/services/pet.ts`: `getPetView` فقط‌خواندنی است و بدون ردیف `Pet`
  حالت `adopted: false` (بدون ساخت ردیف/خاطره/XP) برمی‌گرداند؛ `adoptCompanion`
  در یک تراکنش همراه (نام/گونه/`adoptedAt`) و خاطرهٔ `ADOPTION` را می‌سازد و
  انتخاب دوباره را با `locked` رد می‌کند (P2002 هم `locked`)؛
  `setPetAccessory` یادگاری را فقط اگر برای مرحلهٔ مشتق باز باشد ذخیره می‌کند و
  `null` آن را برمی‌دارد؛ `takePetBubble` فقط برای همراه انتخاب‌شده و با احترام
  به سکوت/ساعات آرام/cooldown (بدون نوشتن در حالت مسدود) کار می‌کند؛
  `getPetBond` مرحله/پاداش را از رشد مشتق می‌کند و در نبود `Pet` `null` می‌دهد؛
  `getPetPresence` فقط گونه/استریک/صحنه/خواب را با یک کوئری می‌خواند.
- `src/server/services/attempts.ts`: پس از commit تراکنش نمره/XP/کوئست/شاهد،
  خاطرهٔ درس (`lesson:{attemptId}`) و خاطرهٔ هر کوئست کامل‌شده
  (`quest:{attemptId}:{code}`) را best-effort ثبت می‌کند؛ پرداخت `pet_bond`
  مثل قبل فقط برای اولین درس کامل‌شدهٔ روز محلی و مشمول سقف روزانه است.
  `review.ts` پس از commit خاطرهٔ مرور (`review:{reviewSessionId}`) و
  `cases.ts` پس از بسته‌شدن پرونده خاطرهٔ `case:{caseId}` را best-effort ثبت
  می‌کنند. هیچ‌کدام نمره/XP/دسترسی را تغییر نمی‌دهند و پاسخ‌ها/idempotency
  حفظ می‌شوند.
- `POST /api/pet` با Zod discriminated union (`adopt | bubble | accessory`)؛
  احراز هویت، سقف بدنهٔ ۲KB و `Cache-Control: no-store` سمت سرور؛ نگاشت خطاها
  به `400/404/409/429`. پاسخ فقط `view`/`bubble` است و هیچ XP/نمره/دسترسی‌ای
  برنمی‌گرداند یا نمی‌سازد.
- `src/components/pet-studio.tsx` در `/pet`: پیش از انتخاب، فرم یک‌بارهٔ نام و
  گونه (سگ یا گربه) را نشان می‌دهد؛ بعد از آن اتاق و دفترچهٔ خاطره‌ها شامل
  نام/گونه/مرحله، حال‌وهوا/فعالیت/حباب، یادداشت غیبت آرام، آرزوی روزانه،
  امتیاز رشد و سقف امروز، شخصیت مطالعه‌محور، زمان‌بندی پاداش همراهی،
  یادگاری‌های اختیاری، خط زمانی خاطره‌ها، آینهٔ یادگیری فقط‌خواندنی و
  اشتباه روزانهٔ پت. `PetAvatar`, `PetRoom`, `PixelPet` و `usePetLive` بدون
  تغییر هویت بصری استفاده می‌شوند؛ `petMistake`, `mirror`, `soundEnabled` و
  `quiet` حفظ شده‌اند.

## ۹٫۷ پت گوشه‌ای پیکسلی (S5-A)

- `src/domain/pet-room.ts`: قواعد خالص صحنه و استریک — `sceneBucketForHour`
  (روز ۷–۱۶، غروب ۱۷–۲۰، شب بقیه) و `sceneBucketFor` که ساعت را با
  `Intl.DateTimeFormat` در `User.timeZone` می‌گیرد، `streakHearts` (همیشه پنج
  قلب، پرشده تا سقف ۵) و `petAsleepFor` (سه روز بی‌فعالیتی). هیچ‌کدام شبکه،
  `Math.random` یا Prisma ندارند و تست واحد دارند.
- `src/components/pixel-pet.tsx`: spriteهای برداری پیکسلی سگ/گربه روی
  شبکهٔ ۴۸×۴۰ با ژست‌های `idle/happy/sleeping` و `PixelHeart`؛ بدون تصویر
  خارجی یا فونت آیکن.
- `src/components/corner-pet.tsx`: پنل جنگل پیکسلی با سه پالت روز/غروب/شب از
  CSS variables، پنج قلب استریک، دکمهٔ کلیک روی پت، دکمهٔ بستن **داخل** پنل و
  بازگردانی از `localStorage` (`narm-corner-pet-hidden`). حباب گفتار بالای پنل
  پیام نتیجهٔ کوییز را نشان می‌دهد، با × بسته می‌شود و بعد از ۸ ثانیه خودش
  می‌رود؛ با تغییر مسیر دیگر در صفحهٔ بعد دیده نمی‌شود. در `/pet` رندر
  نمی‌شود، فقط نقش `LEARNER` آن را می‌بیند و با
  `prefers-reduced-motion: reduce` کاملاً ثابت است.
- `src/components/pet-events.ts`: رویداد مرورگر `narm:companion-reaction`.
  `quiz-form` پس از ارسال موفق، آرایهٔ درست/غلط هر پاسخ و یک `message` اختیاری
  می‌فرستد؛ پنل ابتدا برای هر پاسخ (`happy`/`sad`) و بعد نتیجهٔ کلی
  (`celebrate`/`happy`/`sad`) واکنش می‌دهد و سپس حباب را نشان می‌دهد. پت هیچ
  صدا، شبکه، XP یا نوشتن دیتابیس تولید نمی‌کند.
- `src/server/services/pet.ts`: `getPetPresence` فقط گونه/مرحله/آخرین روز فعال
  را با یک کوئری ایندکس‌شده می‌خواند و برخلاف `getPetView` شمارش تجمیعی رشد
  را تکرار نمی‌کند. `(app)/layout.tsx` آن را فقط برای یادگیرنده می‌گیرد و در
  نبود ردیف `Pet` پنلی رندر نمی‌شود.
- `next.config.ts` نشان dev نکست را به گوشهٔ مقابل برده و پنل با
  `--app-rail` فاصله می‌گیرد تا روی سایدبار/محتوای اصلی نیفتد.

## ۹٫۸ سلامت دورهٔ معلم (S5-B)

- `src/domain/authoring/course-health.ts`: آستانه‌ها و متن‌های خالص —
  `courseHealth` (نسبت فعال‌های ۷ روز و میانگین نمره → خوب/متوسط/نیاز به
  توجه)، `completionPercent`، `sortLessonsByCompletion` (بدترین نرخ اول؛
  درسِ بازنشده بعد از سنجیده‌شده‌ها) و `selectAtRiskStudents` (۷ روز بی‌فعالیتی،
  سقف ۱۰ نفر با شمارش باقی‌مانده). همهٔ متن‌ها فارسی و تست‌شده‌اند.
- `src/server/services/course-health.ts`: فقط‌خواندنی و محدود به یک دوره.
  مالکیت برای معلم (یا ادمین) بررسی می‌شود. میانگین نمره از بهترین تلاش
  **هر یادگیرنده در هر درس** گرفته می‌شود (`MAX` سپس `AVG`)، نه از همهٔ
  تلاش‌ها؛ دانشجوی هرگز‌شروع‌نکرده با `COALESCE(MAX(attempt), enrollment)` در
  فهرست خطر می‌آید. روزهای روند با `timeZone` بیننده محاسبه می‌شوند، نه
  `Asia/Tehran` هاردکد.
- `src/app/(app)/teacher/courses/[slug]/health/page.tsx`: سه عدد اصلی، جملهٔ
  دلیل/قدم بعدی، جدول درس‌ها با نرخ تکمیل و میانگین، نمودار میله‌ای ۱۴ روز و
  فهرست دانشجویان در خطر؛ فهرست دوره‌های معلم دکمهٔ ورود به همین صفحه را دارد.

## ۹٫۹ اشتراک اختیاری نتیجهٔ کوییز (S5-C)

- مدل `ResultShare` (migration مستقل): `token` یکتا، `attemptId` یکتا،
  `showName`، snapshot نمایشی `streak/level/petSpecies/petStage`، `expiresAt`
  و `revokedAt`. هیچ ردیفی تا کلیک کاربر ساخته نمی‌شود و snapshot هرگز در
  محاسبات XP/نمره استفاده نمی‌شود.
- `src/domain/share/result-share.ts`: توکن ۲۴ بایتی base64url (۳۲ کاراکتر)،
  `isShareActive` برای انقضا/لغو، `firstNameFor` (فقط نام کوچک یا `null`)،
  `sharePercent` و متن کارت/OG؛ خالص و تست‌شده.
- `src/server/services/result-share.ts` و `server/actions/result-share.ts`:
  ساخت/بازسازی idempotent با `upsert` روی `attemptId`، بررسی مالکیت تلاش
  دوباره سمت سرور، انقضای ۳۰ روزه و `revokeResultShare` فقط برای مالک.
  `AttemptResponse` حالا `attemptId` را برمی‌گرداند تا دکمهٔ اشتراک همان تلاش
  را هدف بگیرد.
- `src/app/r/[token]/page.tsx` و `.../card/route.tsx`: صفحهٔ `noindex` با
  Open Graph/Twitter و تصویر `next/og` در سه اندازهٔ استوری/مربع/OG با فونت
  وزیرمتن محلی. مسیر تصویر یک محدودکنندهٔ سبک درون‌حافظه دارد
  (۳۰ درخواست/۵ دقیقه به ازای IP) و در چند اینستنس باید به Redis منتقل شود.
- `src/components/share-result.tsx` در نتیجهٔ کوییز: چک‌باکس «نامم را نشان
  نده» (پیش‌فرض: نمایش نام کوچک) و دکمهٔ ساخت لینک؛ صفحهٔ عمومی دکمهٔ لغو را
  فقط به مالک نشان می‌دهد.

## ۹٫۱۰ سایدبار راست منوها (S5-D)

- `src/components/app-shell.tsx` تنها ناوبری صفحات داخلی و هدر را در یک کامپوننت
  کلاینت نگه می‌دارد تا ریل دسکتاپ و وضعیت کشوی موبایل مشترک بمانند.
  `(app)/layout.tsx` هدر و محتوا را داخل همین پوسته می‌گذارد.
- هدر بالا (sticky، ارتفاع `h-16`) برند، دکمهٔ منوی موبایل، استریک، `XpBar` (از
  `lg`)، `ThemeSwitcher` و `AccountMenu` را دارد؛ پروفایل و پیشرفت سطح همیشه در
  بالا می‌مانند و داخل سایدبار هیچ فوتری نیست. فوتر پایین صفحات داخلی هم حذف
  شده و `main` آخرین بخش پوسته است. نوار XP هدر `size="lg"` دارد (ضخیم‌تر از
  کارت‌ها) و چیپ سطح در ردیف جدا و بالای نوار می‌نشیند تا با آن هم‌پوشانی نکند؛
  قرص استریک هم ارتفاع ۳۶px و آیکون بزرگ‌تر دارد.
- در `lg` و بالاتر `<aside data-testid="app-sidebar">` با عرض `w-64` زیر هدر
  (`top-16`) روی لبهٔ `start-0` ثابت است و فقط `NavItems` را رندر می‌کند.
  ریل **همیشه باز** است و دکمهٔ جمع‌کردن ندارد؛ wrapper محتوا همیشه `lg:ps-64`
  دارد. چون ویژگی منطقی است، در RTL سمت راست و در LTR سمت چپ درست می‌نشیند.
- تنها استثنا صفحهٔ درس است (`/courses/[slug]/lessons/[lessonSlug]`): چون کوییز
  انتهای همان صفحه است و مسیر جدا ندارد، ریل در این صفحه رندر نمی‌شود و محتوا
  تمام عرض را می‌گیرد (`lg:ps-0`) تا تمرکز خواندن/کوییز حفظ شود.
- لینک‌ها از همان `linksForRole` می‌آیند: `LEARNER` (دوره‌ها، پیشرفت من، مرور،
  دوستان، لیدربورد، پت من)، `TEACHER` (+ پنل معلم) و `ADMIN` (دوره‌ها، پنل معلم،
  بازبینی، مصرف AI، تحلیل). لیدربورد فقط رتبهٔ هفتگی دوستان تأییدشده است، نه
  یک رتبه‌بندی عمومی؛ دسترسی‌ها تغییر نکرده‌اند.
- زیر `lg` دکمهٔ `data-testid="app-menu-button"` در هدر کشو را باز می‌کند.
  کشو یک `role="dialog" aria-modal` با `data-testid="app-mobile-drawer"` است:
  با Esc، کلیک بک‌دراپ یا انتخاب لینک بسته می‌شود، اسکرول `body` را قفل می‌کند،
  Tab را داخل پنل نگه می‌دارد و فوکوس را به دکمهٔ منو برمی‌گرداند.
- وضعیت کشو به مسیر گره خورده است (`drawerPath === pathname`) تا با لینک،
  Back/Forward یا انتخاب لینک، overlay کهنه نماند؛ نیازی به effect نویسندهٔ
  state نیست.
- انیمیشن `drawer-in` در `globals.css` تعریف شده و با `motion-safe` فقط وقتی
  کاربر انیمیشن را نمی‌خواهد حذف می‌شود.
- ناوبری در صورت فعال‌بودن `FEATURE_CASE_FILES` لینک «پرونده‌ها» (`/cases`) را
  اضافه می‌کند؛ خاموش‌بودن پرچم آن را از سایدبار و مسیر حذف می‌کند.

## ۹٫۱۱ اسپرینت ۶: پروندهٔ بسته، شواهد، اشتباه پت و بازخورد مفهومی

- **ویژگی‌ها (`lib/features.ts`):** `FEATURE_CASE_FILES`،
  `FEATURE_PET_MISTAKES` و `FEATURE_CONCEPTUAL_FEEDBACK` با پیش‌فرض فعال؛ مقادیر
  `false`/`0`/`off`/`no` خاموش‌کننده‌اند. UI و سرویس‌ها هر دو بررسی می‌کنند؛
  خاموش‌کردن داده را پاک نمی‌کند و مهاجرت معکوس ندارد.
- **شواهد (`server/services/evidence.ts`):** `recordEvidence` فقط درون تراکنش
  فراخوان می‌شود و `LearningEvidence` را با کلید یکتای `eventKey` و
  `skipDuplicates` درج می‌کند. کوییز (`quiz:{attemptId}:{questionId}`)، مرور
  (`review:{sessionId}:{questionId}`)، پرونده (`case:{answerId}`) و پت
  (`pet:{userId}:{day}`) تولیدکننده‌اند. این جدول هیچ XP/قفل/رتبه‌ای نمی‌سازد.
- **XP متمرکز (`server/services/xp.ts`):** `awardXp` باید داخل تراکنش و پس از
  `lockUserGamification` اجرا شود؛ جمع روز محلی را از `XpEvent` می‌خواند، سقف
  باقی‌مانده را آخر از همه اعمال می‌کند و با یکتایی
  `(userId, reason, sourceId)` idempotent است. وقتی مبلغ خام یا باقی‌ماندهٔ سقف
  صفر باشد ردیف `XpEvent` نمی‌نویسد؛ مسیر پرونده در همان حالت `CaseRewardClaim`
  را برای مصرف حق پاداش ثبت می‌کند.
- **پروندهٔ بسته (`domain/learning/cases.ts`، `server/services/cases.ts`،
  `server/db/cases.ts`):** ماشین حالت `CAUSE → CORRECTION → WAITING →
  VERIFICATION (مشتق از dueAt) → CLOSED`. `createCase` فقط از استخر
  `getReviewCandidateIds` (۱۴ روز اخیر) و سؤال گزینه‌ای با ≥۲ گزینه می‌سازد و
  با قفل کاربر، `CaseFile.activeKey` یکتا و شمارش فعال‌ها سقف ۳ را تضمین می‌کند.
  `submitCaseStep` مرحلهٔ جاری را اعتبارسنجی، پاسخ را با `requestKey` ذخیره،
  شاهد را ثبت و وضعیت را در همان تراکنش تغییر می‌دهد؛ اصلاح درست `dueAt` را
  ابتدای روز محلی دو روز بعد می‌گذارد. بستن موفق با `awardXp` (۱۲ XP،
  `reason=case_closed`، `sourceId=questionId`) و `CaseRewardClaim` یکتای
  `(userId, questionId)` در همان تراکنش انجام می‌شود.
- **تسلط (`domain/learning/mastery.ts`):** تابع خالص از شواهد ۳۰ روزه؛ فقط در
  `/cases` نمایش داده می‌شود و بر XP/رتبه/استریک/کوئست/دسترسی اثری ندارد.
- **اشتباه روزانهٔ پت (`domain/learning/pet-mistakes.ts`،
  `server/services/pet-mistakes.ts`):** انتخاب قطعی بر اساس درس ضعیف/مطالعه‌شده و
  پرهیز از نمایش‌های اخیر؛ اولین انتخاب روز در `PetMistakeDay` با یکتایی
  `(userId, day)` فریز می‌شود و پاسخ با `updateMany` شرطی فقط یک بار ثبت می‌شود.
  شاهد `source=PET_MISTAKE` ثبت می‌شود؛ هیچ XP/bond/مراقبت/استریک/کوئستی ندارد.
- **داشبورد و بازخورد مفهومی:** «امروز برای تو» حداکثر سه کارت دارد
  (`today-case-card` با `data-priority`، `today-pet-card`، `today-rhythm-card`)
  و بخش‌های قبلی داشبورد دست‌نخورده‌اند. `quiz-form` در صورت فعال‌بودن پرچم
  بازخورد مفهومی، «برداشت کلیدی»، «اشتباه رایج» و «الان می‌توانی…» را با
  `concept-feedback` و خلاصهٔ `concept-next` نشان می‌دهد؛ `Question.misconception`
  و `Question.takeaway` اختیاری‌اند و fallbackها فقط محتوای موجود را بازگو
  می‌کنند.
- **APIها:** `POST /api/cases` (ساخت)، `POST /api/cases/[caseId]/step` (مرحله)
  و `POST /api/pet/mistake` (پاسخ روزانه) با Zod، سقف بدنه، rate limit، auth و
  پاسخ `no-store`؛ خطاهای دامنه به ۴۰۰/۴۰۴/۴۰۹ نگاشت می‌شوند. `/cases` و
  `/pet` سمت سرور پرچم را بررسی می‌کنند.

## ۹٫۱۲ لیگ‌های هفتگی اختیاری (FR-50)

- `src/domain/social/league.ts`: ظرفیت ثابت ۲۰، نگاشت خالص `leagueTierForLevel`
  به سه سطح برنزی/نقره‌ای/طلایی، متادیتای فارسی سطح‌ها و `leagueWeekMarker` برای
  تبدیل روز شنبه به تاریخ UTC-نیمه‌شب مناسب `@db.Date`.
- `src/server/db/leagues.ts`: خواندن عضویت/اعضای گروه و تراکنش‌های ورود/خروج با
  `pg_advisory_xact_lock` روی کلید هفته؛ انتخاب اولین گروه باز هم‌سطح یا ساخت
  گروه بعدی، ایجاد idempotent عضویت با قید `(userId, weekStart)` و حذف عضویت
  هنگام خروج. گروه خالی باقی می‌ماند تا شماره‌اش پایدار بماند.
- `src/server/services/leagues.ts`: هفتهٔ مشترک `Asia/Tehran` با `weekRangeFor`،
  رتبه‌بندی اعضای همان گروه با `rankLeaderboard` و `weeklyXpByUserIds`، و
  نمای `LeagueOverview` (عضو/غیرعضو، گروه، رتبه و جدول). هیچ مسیری XP، استریک
  یا دادهٔ یادگیری را نمی‌نویسد؛ سطح هنگام ورود در عضویت تثبیت می‌شود.
- `src/server/actions/leagues.ts` و `src/app/(app)/league/page.tsx`: اکشن‌های
  ورود/خروج با `requireUser` و rate limit ۲۰/دقیقه؛ صفحهٔ RTL با کارت سطح‌ها،
  توضیح شفاف حریم خصوصی، جدول گروه و خروج. لینک «لیگ هفتگی» در گروه «رقابت»
  سایدبار یادگیرنده و کنار لینک لیدربورد دوستان آمده است.

## ۹٫۱۳ جست‌وجوی محتوا، امتیاز و گزارش (FR-51 تا FR-53)

- `src/domain/content/search.ts`: جست‌وجوی خالص و قطعی روی کاتالوگ؛
  `normalizeSearchText` نرمال‌سازی NFKC، ی/ک عربی، همزه‌ها، ة/ۀ، اعراب،
  نیم‌فاصله و ارقام فارسی/عربی را یک‌جا انجام می‌دهد. `searchContent` توکن‌های
  یکتا (حداکثر ۸) را می‌سازد، تطبیق همهٔ توکن‌ها را در عنوان/توضیح دوره یا
  عنوان/متن درس می‌خواهد، امتیاز عنوان‌محور و عبارت کامل می‌دهد و هر نوع را به
  ۱۲ نتیجه محدود می‌کند (`truncated`). `makeSearchExcerpt` بریدهٔ ساده و امن
  بدون Markdown نزدیک اولین تطابق می‌سازد.
- `src/domain/content/rating.ts` و `src/domain/validation/content.ts`: اعتبارسنجی
  مقدار صحیح ۱–۵، خلاصه‌سازی میانگین با یک رقم اعشار از جمع/شمارش، schemaهای
  Zod برای رأی، جست‌وجو، گزارش (نوع/دلیل/توضیح ≤۵۰۰) و تصمیم ادمین
  (`RESOLVED|DISMISSED` + یادداشت اختیاری).
- `src/server/db/content.ts`: خواندن فقط دوره‌های `PUBLISHED` با درس‌های
  مرتب، گروه‌بندی `CourseRating` برای میانگین/شمارش، خواندن رأی کاربر،
  `upsert` رأی با کلید یکتای `(userId, courseId)`، یافتن هدف منتشرشده با FK
  صریح و `targetKey`، جست‌وجوی گزارش قبلی گزارش‌دهنده و فهرست گزارش‌های `OPEN`
  همراه گزارش‌دهنده/دوره/درس.
- `src/server/services/content.ts`: `searchPublishedContent` نتیجهٔ خالص را با
  نشان امتیاز دوره‌ها ترکیب می‌کند؛ `rateCourse` فقط دورهٔ منتشرشده را می‌پذیرد؛
  `reportContent` پیش از درج گزارش تکراری را برمی‌گرداند و در برخورد با قید
  یکتا (`P2002`) ردیف هم‌زمان را بازخوانی می‌کند؛ `resolveContentReport` فقط
  برای `ADMIN` و در تراکنش با `updateMany(status=OPEN)` وضعیت، یادداشت،
  بررسی‌کننده و زمان را ثبت و `AuditLog` (`CONTENT_REPORT_RESOLVED` /
  `CONTENT_REPORT_DISMISSED`) می‌نویسد. گزارش بسته‌شده تعارض می‌دهد.
- `src/server/actions/content.ts`: اکشن‌های `rateCourseAction` و
  `reportContentAction` با `requireUser`، rate limit (۲۰ و ۱۰ در دقیقه)،
  `safeReturnTo`، پیام‌های flash و `revalidatePath`؛ `resolveContentReportAction`
  با `requireRole("ADMIN")` و flash نتیجه. خطاهای دامنه به پیام فارسی امن نگاشت
  می‌شوند.
- `components/content-search-form.tsx` و نوار بالای `components/app-shell.tsx`:
  تنها ورودی جست‌وجو در کل اپ (فرم GET با ورودی ۸۰نویسه‌ای) در نوار بالا قرار دارد؛
  در `/search` فقط نتایج، پیشنهادها و حالت‌های خالی/بدون نتیجه/خطا/محدودشده
  نمایش داده می‌شود و فرم تکراری در بدنهٔ صفحات نیست. `src/app/(app)/search/page.tsx`
  کارت دوره با `RatingBadge` و ردیف درس با بریده و لینک را نشان می‌دهد.
  `components/course-rating.tsx` نشان امتیاز و فرم رأی/به‌روزرسانی را در صفحهٔ
  دوره، فهرست دوره‌ها و جست‌وجو نشان می‌دهد. `components/content-report-form.tsx`
  فرم بازشو گزارش را در صفحهٔ دوره و درس قرار می‌دهد.
- `src/app/(app)/admin/moderation/page.tsx`: بخش «گزارش‌های محتوای در انتظار» با
  هدف/دلیل/توضیح/گزارش‌دهنده/زمان و فرم‌های رسیدگی/رد؛ مسدودکردن `/search` در
  `robots.ts`.
- **بدون اثر یادگیری:** جست‌وجو فقط‌خواندنی است؛ امتیاز و گزارش هیچ
  `XpEvent`، استریک، کوئست، نمرهٔ کوییز، شاهد یا دسترسی‌ای را تغییر نمی‌دهند و
  هیچ‌کدام محتوای منتشرنشده را برنمی‌گردانند.

## ۹٫۱۴ CSP سخت‌گیرانه با nonce در هر درخواست

- `src/domain/security/csp.ts`: `buildContentSecurityPolicy` خالص و تست‌شده؛
  nonce باید base64 معتبر باشد تا نتواند دستورالعمل تزریق کند. اسکریپت‌ها فقط
  `'self' 'nonce-…' 'strict-dynamic'` دارند (در dev `'unsafe-eval'` هم اضافه
  می‌شود) و `'unsafe-inline'` برای اسکریپت در هیچ محیطی مجاز نیست. استایل
  درون‌خطی React هنوز به `style-src 'self' 'unsafe-inline'` نیاز دارد.
  `upgrade-insecure-requests` فقط در production می‌آید و `connect-src` در dev
  `ws: wss:` را هم باز می‌کند.
- `src/proxy.ts`: برای هر درخواست سند (و server action/API) یک nonce تصادفی
  base64 از `crypto.randomUUID()` می‌سازد، CSP را روی هدر پاسخ می‌گذارد و همان
  nonce/CSP را در هدرهای درخواست برای Next و ریشهٔ layout می‌فرستد. assets
  ثابت، `_next/static` و `_next/image` و prefetchها از اجرای proxy مستثنا هستند.
- `src/app/layout.tsx`: layout ریشه async شد و `x-nonce` را می‌خواند؛ اسکریپت
  پیش از paint تم همان `nonce` را دارد. Next نیز nonce را به اسکریپت‌های
  hydration/flight خودش می‌دهد؛ در نبود nonce اسکریپت تم بدون nonce می‌ماند و
  مرورگر آن را اجرا نمی‌کند (fail-closed).
- `next.config.ts`: فقط هدرهای پایه (`nosniff`, `X-Frame-Options`,
  `Referrer-Policy`, `Permissions-Policy`, `X-DNS-Prefetch-Control` و HSTS در
  production) را روی همهٔ مسیرها می‌گذارد؛ CSP دیگر آنجا ساخته نمی‌شود.
- تست‌ها: `domain/security/csp.test.ts` ساخت/اعتبارسنجی/تفاوت dev و production
  را می‌سنجد؛ `e2e/security-headers.spec.ts` nonce تازه در دو درخواست، nonce
  یکسان همهٔ اسکریپت‌های HTML پاسخ، اجرای اسکریپت تم با nonce، نبود نقض CSP
  هنگام hydration و مسدودشدن اسکریپت تزریقی بدون nonce را تأیید می‌کند.

## ۱۰. مرزهای Sprint 1–6

داخل تا اینجا: احراز هویت، دوره/درس، کوییز سه‌نوعی و چرخشی، XP/سطح، پاداش
روزانه و استریک، تعیین سطح تشخیصی، مرور سبک، ۱۰ درس با نسخه‌های هم‌سطح،
گیت‌وی Mock AI و تولید کوییز کش‌شده در زمان تألیف، E2E، **S3-A: نشان‌های
داده‌محور** (`Badge`/`UserBadge`، ارزیابی خالص، اعطای idempotent داخل تراکنش
attempt، `/achievements` و نوار نشان داشبورد)، **S3-B: کوئست روزانه** (ساخت
lazy، پاداش یک‌باره زیر سقف روزانه)، **S3-C: مسیر تطبیقی** (موضوعات ضعیف،
فعالیت ۷ روز، قدم بعدی مشورتی)، **S3-D: Tutor سه‌حالته** با fallback، کش و
محافظت prompt injection، **S3-E: تألیف/بازبینی** (پیش‌نویس معلم، تأیید ادمین،
`AuditLog` و حذف `Course.published` به‌نفع `status`)، **S3-F: دوستان/لیدربورد**
(زوج متقارن با `pairKey` یکتا، XP هفتهٔ جاری به وقت بیننده از `XpEvent`)، **S3-G: بازخورد
پاسخ کوتاه** (نمرهٔ قطعی دست‌نخورده، `AttemptAnswer.feedback`، fallback امن)،
**S4-A: دفتر مصرف و سهمیهٔ AI** (`AiUsageLog` فقط برای provider واقعی، سقف
نرخ/بودجهٔ روزانه، suspend/restore با `AuditLog` و `/admin/ai-usage`)،
**S4-B: تحلیل ادمین فقط‌خواندنی** (`/admin/analytics`، بازهٔ روز محلی تهران،
نرخ تکمیل کاربران یکتا، سؤال سخت با `n≥5`، DAU صفر‌پر)، و
**S4-C: پروفایل/تنظیمات و منطقهٔ زمانی** (`/settings`، `User.timeZone` +
`UserSetting`، مرز روز شخصی در استریک/کوئست/مرور/لی‌دربورد، تست مرزی لس‌آنجلس)،
و **S4-D: Study Pet** (`Pet`/`PetReaction`، امتیاز مشتق، پنج مرحله، حباب
cooldown‌دار و بی‌صدا/ساعات آرام)، **S5-A: پت گوشه‌ای پیکسلی** (پنل یادگیرنده،
صحنهٔ روز/غروب/شب، واکنش کلیک و کوییز)، **S5-B: سلامت دورهٔ معلم** (گزارش
فقط‌خواندنی با بهترین تلاش هر یادگیرنده)، **S5-C: اشتراک اختیاری نتیجه**
(لینک تصادفی، انقضا/لغو و کارت تصویری) و **S5-D: سایدبار راست** (ناوبری ثابت
دسکتاپ، کشوی موبایل و همان لینک‌های نقش‌آگاه)، و **Sprint 6**: پرونده‌های بستهٔ
اشتباه (`/cases` و APIهای آن)، `LearningEvidence`، تسلط مشتق و فقط‌خواندنی،
اشتباه روزانهٔ پت، کارت‌های «امروز برای تو» و بازخورد مفهومی کوییز با پرچم‌های
محیطی، و جست‌وجوی محتوای منتشرشده (`/search`)، امتیازدهی دوره (`CourseRating`)
و گزارش محتوای نامناسب با صف رسیدگی ادمین (`ContentReport` + `AuditLog`).
همچنین CSP اسکریپت‌ها سخت‌گیرانه شد و به‌جای `'unsafe-inline'` از nonce تازه
در هر درخواست (`src/proxy.ts` + `src/app/layout.tsx`) استفاده می‌کند.

خارج: تولید زندهٔ کوییز برای یادگیرنده، streaming Tutor، فعال‌بودن پیش‌فرض
provider واقعی LLM (به‌صورت اختیاری با env روشن می‌شود)، تأیید با فاصلهٔ
پاسخ درست (تصمیم اقتصادی آینده؛ ADR-042)، و CSP بدون `'unsafe-inline'` برای
استایل/SRI.
