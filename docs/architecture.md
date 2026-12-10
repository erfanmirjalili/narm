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
| واحد دامنه | Vitest | XP، سطح، نمره‌دهی، نرمال‌سازی پاسخ فارسی، چرخش نسخهٔ کوییز، روز محلی/استریک/پاداش روزانه، قاعدهٔ تعیین سطح، انتخاب/سقف مرور، قرارداد AI، throttle، تم، Zod |
| محتوا | Vitest | invariant نسخه‌های seed: تعداد و نوع برابر، دقیقاً یک گزینهٔ درست، ترتیب یکتا، هشت سؤال تعیین سطح، دسترس‌بودن سطح ۳ |
| یکپارچه | Vitest + PostgreSQL | تراکنش attempt، برابری `SUM(XpEvent)=User.xp`، idempotency، XP بهبود، سقف روزانه، نمره‌دهی نسخهٔ انتخابی، استریک/هدف و ریست پس از وقفه، ذخیره/ادامهٔ تعیین سطح، پرداخت یک‌بارهٔ XP مرور، کش و رد خروجی نامعتبر AI، کوئست lazy/سقف/انقضا، مسیر تطبیقی، کش و امنیت Tutor |
| E2E | Playwright | ثبت‌نام → درس → کوییز → XP پایدار و داشبورد؛ تعیین سطح و بازگشت به داشبورد؛ مرور اشتباه‌ها و پرداخت یک‌باره؛ محافظت مسیر؛ خطای ورود؛ پایداری تم؛ ۳۲۰px؛ نشان؛ کوئست روزانه؛ مسیر تطبیقی؛ سه حالت Tutor و تزریق prompt |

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
- `src/domain/social/week.ts`: بازهٔ دوشنبه ۰۰:۰۰ تا دوشنبه ۰۰:۰۰ به وقت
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
- `src/app/(app)/friends` و `/leaderboard`: فرم افزودن، درخواست‌های دریافتی/
  ارسالی، حذف دوست، جدول رتبه‌ها با هایلایت خود کاربر، رتبهٔ بیرون از ۱۰ و
  حالت خالی.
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

- `src/domain/settings/options.ts`: allow-list مشترک آواتارها (۶ نماد ثابت،
  پیش‌فرض `owl`) و منطقه‌های زمانی IANA؛ هیچ رشتهٔ آزاد یا آپلود فایلی پذیرفته
  نمی‌شود. `avatarFor` برای کلید قدیمی/ناشناس به جغد برمی‌گردد.
- `src/domain/validation/settings.ts`: Zod برای نام ۲–۴۰، آواتار/منطقهٔ مجاز،
  بولی‌های صدا/سکوت و ساعت‌های ۰–۲۳ با شروع ≠ پایان.
- `src/server/services/settings.ts`: خواندن `User` + `UserSetting` با پیش‌فرض‌های
  مستند و ذخیرهٔ تراکنشی (`user.update` + `userSetting.upsert`) تا فرم نیمه‌ذخیره
  نشود؛ `UserSetting` رابطهٔ یک‌به‌یک با `userId` یکتا و Cascade دارد.
- `src/app/(app)/settings` + `src/server/actions/settings.ts`: صفحهٔ RTL با
  آواتار رادیویی و ساعت آرام قابل‌عبور از نیمه‌شب؛ خطای Zod با `?error` و موفقیت
  با `?saved=1`؛ پس از ذخیره `revalidatePath("/", "layout")` هدر/داشبورد را
  تازه می‌کند.
- مرز روز: `getCurrentUser` و همهٔ سرویس‌های وابسته `User.timeZone` را به
  `localDayStart`/`zonedDayStart`/`weekRangeFor` می‌دهند. `getDailyStatus`,
  `getQuestBoard`, `submitAttempt`, `submitReview` و لیدربورد دوستان اکنون
  بازهٔ واقعی نیمه‌شب محلی خود کاربر را می‌گیرند؛ تاریخ‌های `@db.Date` دست‌نخورده
  می‌مانند و فقط محاسبات بعدی با منطقهٔ جدید انجام می‌شوند. انقضای کوئست هم به
  لحظهٔ واقعی نیمه‌شب محلی (نه نیمه‌شب UTC) منتقل شد.
- تحلیل ادمین عمداً روی روز محلی تهران می‌ماند تا اعداد سراسری بین ادمین‌ها ثابت
  باشد (ADR-027)؛ منطقهٔ شخصی روی گزارش سراسری اثر ندارد.

## ۹٫۶ Study Pet نیمه‌کازمتیک (S4-D)

- `src/domain/pet.ts`: قواعد خالص و بدون وابستگی — گونه‌ها/مراحل/رویدادها،
  `careScoreFor` (درس ۱۰، کوئست ۱۵، روز فعال ۵، سقف ۶۰ برای تعامل)،
  `stageFor`/`stageProgressFor` با آستانه‌های `0/40/120/300/600`،
  `canChangeSpecies` (فقط baby/small)، `petBondXpFor` (`0/1/2/3/5` بر اساس
  مرحله)، `petMoodFor` (خواب‌آلود/افتخار/سرحال/کنجکاو/آرام از ساعت، سکوت،
  استریک، درس امروز و فعال‌بودن)، `pickIdleAction` از استخر وابسته به حال‌وهوا،
  `isQuietHour` با پنجرهٔ چرخشی، `canShowBubble` (۱۰ دقیقه) و `pickReaction`
  وزن‌دار با hash قطعی FNV-1a. هیچ‌کدام `Math.random` یا شبکه ندارند.
- `src/domain/pet-reactions.ts`: ۱۲۰ ردیف seed (۳ گونه × ۵ مرحله × ۴ رویداد × ۲
  متن) با کد یکتا؛ seed با `upsert` آن‌ها را idempotent می‌نویسد و ردیف‌های
  قدیمی/ناشناس را پاک می‌کند.
- `src/server/services/pet.ts`: `getPetView` فقط‌خواندنی است و امتیاز/مرحله را
  از شمارش `LessonAttempt.completedAt != null`، `Quest.COMPLETED` و
  `StreakDay(lessonsCompleted > 0)` به‌علاوهٔ `Pet.careBonus` می‌سازد؛ خواندن
  داشبورد ردیف `Pet` نمی‌سازد. حال‌وهوا هم از همان view و با شمارش درس‌های
  امروز/استریک محاسبه می‌شود و فقط نمایشی است. `getPetBond` برای مسیر تلاش،
  مرحله و پاداش را محاسبه می‌کند و در نبود `Pet` مقدار `null` می‌دهد.
  `interactWithPet` (نوازش/غذا/بازی، cooldown یک‌دقیقه، سقف ۶۰)،
  `changePetSpecies` (قفل از teen) و `takePetBubble` (سکوت/ساعات آرام/cooldown
  → `null` بدون نوشتن) تنها مسیرهای نوشتن‌اند.
- `src/server/services/attempts.ts`: پس از XP درس/روزانه/کوئست، اگر پت فعال
  باشد و اولین درس کامل‌شدهٔ روز محلی باشد، یک `XpEvent` با
  `reason=pet_bond` و `sourceId=کلید روز محلی` در همان تراکنش نوشته می‌شود؛
  مقدار با باقی‌ماندهٔ سقف روزانه `Math.min` می‌شود و
  `createMany + skipDuplicates` روی قید یکتای `(userId, reason, sourceId)`
  پرداخت دوباره را حتی در تلاش‌های هم‌زمان غیرممکن می‌کند.
- `POST /api/pet` با Zod discriminated union (`pet|feed|play|bubble|species`)؛
  احراز هویت دوباره سمت سرور و خطای ۴۲۹/۴۰۹ برای cooldown/قفل. پاسخ فقط `view`
  یا `bubble` است؛ نوشتن XP فقط در مسیر attempt انجام می‌شود و پاسخ API پت هیچ
  XP/نمره/دسترسی‌ای برنمی‌گرداند.
- `src/components/pet-avatar.tsx`: آواتار CSS-only با حرکت محیطی مستقل از واکنش،
  واکنش کوتاه به نوازش/غذا/بازی/حباب، جشن و کاغذرنگی برای نتیجهٔ کوییز و
  اندازهٔ وابسته به مرحله؛ همهٔ انیمیشن‌ها زیر
  `prefers-reduced-motion: no-preference` هستند.
- `src/components/use-pet-live.ts`: قلاب حالت زنده؛ هر ۴–۶ ثانیه یک حرکت از
  استخر حال‌وهوا انتخاب می‌کند، در تب مخفی متوقف می‌شود، با کاهش حرکت یا خاموش
  بودن حالت زنده به ژست آرام/چرت برمی‌گردد و در `pet-studio` با
  `localStorage` ذخیره می‌شود.
- `src/components/pet-card.tsx` در داشبورد و `src/components/pet-studio.tsx` در
  `/pet`: کارت خلاصه و اتاق کامل با پیش‌نمایش بزرگ، صحنهٔ روز/شب، گالری گونه‌ها،
  امتیاز مراقبت، حال‌وهوا، فعالیت فعلی، نوار پیشرفت، دکمه‌های نوازش/غذا/بازی/حباب
  و زمان‌بندی پاداش همراهی. حباب در `aria-live="polite"` و با `data-testid` تست
  می‌شود؛ بی‌صدا/ساعات آرام دکمهٔ حباب را غیرفعال و دلیل را نشان می‌دهد.
- `src/components/quiz-form.tsx`: اگر پت فعال باشد، پس از کوییز یک واکنش
  تشویقی/جشن با آواتار همان گونه و مرحله نشان می‌دهد؛ نمره و XP از این واکنش
  اثر نمی‌گیرند.
- پت هیچ نشان/کوئست/محدودیتی نمی‌سازد و نمره/دسترسی را تغییر نمی‌دهد؛ تنها اثر
  بازی‌وارش پاداش همراهی کوچک و سقف‌دار است. `soundEnabled` فقط نمایش است و
  موتور صوتی در MVP وجود ندارد.

## ۱۰. مرزهای Sprint 1–4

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
cooldown‌دار و بی‌صدا/ساعات آرام).

خارج: تولید زندهٔ کوییز برای یادگیرنده، streaming Tutor و فعال‌بودن
پیش‌فرض provider واقعی LLM (به‌صورت اختیاری با env روشن می‌شود).
