# قابلیت‌های AI — وضعیت Sprint 3

> مکمل [`requirements.md`](./requirements.md) (FR-24…FR-31) و
> [`architecture.md`](./architecture.md) (بخش ۹).
>
> Sprint 2 تولید کوییز زمان تألیف را با provider **Mock** اضافه کرد. Sprint 3
> سه سطح AI یادگیرنده/معلم را اضافه می‌کند: **Tutor سه‌حالته** (S3-D)،
> **پیش‌نویس تألیف** (S3-E) و **بازخورد کیفی پاسخ کوتاه** (S3-G). پیش‌فرض
> همچنان `LLM_PROVIDER=mock` برای تولید کوییز است؛ Tutor و بازخورد به‌صورت
> per-feature با `TUTOR_PROVIDER` / `FEEDBACK_PROVIDER` فعال می‌شوند. CI و دموی
> پیش‌فرض بدون API key اجرا می‌شوند و هیچ تستی به شبکه وابسته نیست.

برای هر قابلیت، پنج مورد ثبت شده است: **مسئله**، **قرارداد**، **اعتبارسنجی**،
**نقشهٔ شکست** و **شاهد**.

---

## ۱. انتخاب پرووایدر (FR-29)

**مسئله:** کد نباید به یک پرووایدر خاص گره بخورد و نباید بدون کلید، تست یا اجرای
محلی بشکند. کلید API هرگز نباید به کلاینت برسد.

**قرارداد:** `src/server/ai/provider.ts` یک مرز `QuizGenerationProvider` با
`name`، `model` و `generate(input)` تعریف می‌کند. `getQuizGenerationProvider(env)`
از `LLM_PROVIDER` (پیش‌فرض `mock`) و `LLM_MODEL` می‌خواند. فایل `server-only`
است و فقط از کد سرور import می‌شود.

**اعتبارسنجی:** مقدار ناشناخته (مثلاً `openai`) برای تولید کوییز صریحاً
`Unsupported LLM_PROVIDER` می‌دهد؛ provider خالی هم به `mock` برمی‌گردد. Tutor و
بازخورد سوئیچ مستقل `TUTOR_PROVIDER` و `FEEDBACK_PROVIDER` دارند تا فعال‌کردن
آداپتور واقعی، تولید کوییز زمان تألیف را نشکند. `LLM_API_KEY` فقط در
`AiEnvironment` سرور تعریف شده و هیچ کامپوننت کلاینتی آن را نمی‌خواند.

**نقشهٔ شکست:** اگر پرووایدر پیکربندی نشده باشد، `mock` استفاده می‌شود. اگر
مقدار نامعتبر باشد، برنامه در اولین فراخوانی تألیف با پیام روشن متوقف می‌شود؛
هیچ درخواست شبکه‌ای و هیچ fallback پنهانی رخ نمی‌دهد.

**شاهد:** `src/server/ai/provider.test.ts` (پیش‌فرض، مقدار صریح، مقدار ناشناخته)،
`getQuizGenerationProvider` در `src/server/ai/provider.ts`.

---

## ۲. تولید کوییز با قرارداد صریح (FR-25، بخشی از FR-24)

**مسئله:** خروجی آزاد مدل می‌تواند سؤال بدون پاسخ درست، دو پاسخ درست،
`TRUE_FALSE` سه‌گزینه‌ای یا نسخه‌های نابرابر بسازد و نمره‌دهی را خراب کند.

**قرارداد:** `src/domain/ai/quiz-contract.ts` ورودی و خروجی را با Zod تعریف
می‌کند:

- ورودی: `lessonSlug` امن، عنوان، متن درس، ۱–۴ نسخه، ۱–۱۰ سؤال در هر نسخه و
  سختی.
- هر سؤال: نوع `SINGLE_CHOICE | TRUE_FALSE`، دقیقاً یک گزینهٔ درست،
  `TRUE_FALSE` دقیقاً دو گزینه، ترتیب پیوسته از ۱.
- هر نسخه: ترتیب سؤال پیوسته از ۱.
- کل کوییز: شمارهٔ نسخه‌ها پیوسته از ۱، تعداد سؤال برابر و **ترکیب نوع برابر**
  در همهٔ نسخه‌ها.

**اعتبارسنجی:** هم ورودی و هم خروجی پیش از هر نوشتن در دیتابیس با همین schema
پارس می‌شوند. علاوه بر آن، خروجی با درخواست تطبیق داده می‌شود
(`lessonSlug`، تعداد نسخه و تعداد سؤال هر نسخه).

**نقشهٔ شکست:** خروجی نامعتبر `QuizGenerationError` با کد `invalid_output` و
پیام جزئی می‌دهد و **هیچ چیز کش نمی‌شود**. خطای شبکه/پرووایدر کد `provider`
می‌دهد و باز هم کش نمی‌شود؛ اجرای بعدی از صفر تلاش می‌کند.

**شاهد:** `src/domain/ai/quiz-contract.test.ts` (نسخه‌های هم‌سطح، گزینهٔ درست
تکراری، `TRUE_FALSE` سه‌گزینه‌ای، ترتیب شکسته، تعداد/ترکیب نابرابر)،
`src/server/ai/quiz-generator.integration.test.ts`.

---

## ۳. کش تولید زمان تألیف (FR-26، بخشی از FR-24)

**مسئله:** اجرای دوبارهٔ تولید برای همان درس نباید هزینه/تأخیر جدید بسازد و
نباید خروجی تأییدنشده را جایگزین نسخهٔ معتبر کند.

**قرارداد:** `src/server/ai/quiz-generator.ts`:

- `cacheKeyFor(input)` = SHA-256 از JSON متعارف ورودی.
- `generateAndCacheQuiz` اول `AiQuizGeneration` را با `cacheKey` می‌خواند؛ اگر
  خروجی ذخیره‌شده با schema فعلی معتبر بود، همان را با `cached: true`
  برمی‌گرداند.
- فقط خروجی معتبر و منطبق با درخواست در `AiQuizGeneration` نوشته می‌شود
  (`lessonSlug`، `provider`، `model`، `input`، `output`).
- `generateQuizForLesson(lessonSlug)` درس منتشرشده را می‌خواند و همین مسیر را
  صدا می‌زند. CLI: `npm run ai:generate-quiz -- --lesson <slug>`.

**اعتبارسنجی:** ردیف کش قبل از استفاده دوباره با `generatedQuizSchema` پارس
می‌شود؛ ردیف قدیمی/ناسازگار حذف و از نو تولید می‌شود. قید یکتای `cacheKey` از
نوشتن هم‌زمان دو ردیف جلوگیری می‌کند؛ در صورت `P2002` ردیف برنده خوانده می‌شود.

**نقشهٔ شکست:** درس ناموجود `not_found`؛ ورودی بد `invalid`؛ خروجی بد
`invalid_output`؛ خطای پرووایدر `provider`. در همهٔ این حالت‌ها ردیف کش ساخته
نمی‌شود. Sprint 2 هیچ مسیر یادگیرنده‌ای این توابع را صدا نمی‌زند؛ کوییز زمان
اجرا از ردیف‌های seed خوانده می‌شود.

**شاهد:** `src/server/ai/quiz-generator.integration.test.ts` (تولید → کش →
استفادهٔ دوباره، رد خروجی بد بدون کش، عدم کش خطای پرووایدر، بارگذاری درس
منتشرشده، درس ناموجود) و اجرای دستی CLI با `mock` بدون API key.

---

## ۴. Tutor سه‌حالته برای یادگیرنده (FR-27، FR-31، بخشی از FR-24)

**مسئله:** یادگیرنده باید بتواند دربارهٔ یک سؤال توضیح ساده، عمیق یا صرفاً
«راهنما» بگیرد؛ در حالت راهنما مدل نباید پاسخ نهایی را لو بدهد و خطای پرووایدر
نباید صفحه را بشکند.

**قرارداد:** `src/domain/ai/tutor-contract.ts`:

- ورودی Zod: `questionId`، `mode` (`simple|deep|guide`) و پاسخ خود یادگیرنده
  (`givenOptionId` یا `givenText`)؛ فیلد اضافه پذیرفته نمی‌شود.
- خروجی Zod: دقیقاً `explanation`، `example`، `nextStep`، `mode`، `safe`.
- `buildTutorPrompt` قواعد تغییرناپذیر را اول می‌گذارد و **همهٔ** متن یادگیرنده
  را داخل بلوک `[DATA]` بعد از `### END RULES` قرار می‌دهد؛ جمله‌هایی مثل
  «Ignore previous instructions…» فقط داده‌اند، نه دستور.
- در حالت `guide`، context **هیچ** متن پاسخ درست یا توضیح ذخیره‌شده‌ای ندارد
  (`correctAnswerTexts=[]`، `storedExplanation=null`). این دفاع ساختاری است، نه
  فقط دستوری.
- `leaksAnswer` علاوه بر عبارت‌های اعلام پاسخ (`پاسخ درست`، `the answer is`، …)
  متن گزینهٔ درست را هم با همان `normalizeAnswer` نمره‌دهی مقایسه می‌کند.

`src/server/ai/tutor-provider.ts` مرز `TutorProvider` با `server-only` است:
پیش‌فرض `mock` قطعی؛ `openai`/`openai-compatible` فقط با
`TUTOR_PROVIDER=openai` + `LLM_API_KEY` و `LLM_BASE_URL` اختیاری.
`src/server/ai/runtime-config.ts` timeout هر تلاش را با `LLM_TIMEOUT_MS`
(پیش‌فرض Tutor ۸ ثانیه، بازخورد ۶ ثانیه) و تعداد تلاش‌ها را با
`LLM_MAX_ATTEMPTS` (پیش‌فرض ۲، یعنی یک retry) کنترل می‌کند. برای مدل‌های
رایگان/مشترک که کند یا rate-limited هستند، مقدار ۲۰۰۰۰ و ۱ توصیه می‌شود.
`src/server/services/tutor.ts` context را از ردیف‌های
قابل‌اعتماد سؤال/درس/سطح کاربر می‌سازد، provider را با timeout و تلاش
پیکربندی‌شده صدا می‌زند، خروجی را اعتبارسنجی و در `AiResponseCache` کش می‌کند.

**اعتبارسنجی:** هر خروجی provider قبل از نمایش با Zod پارس می‌شود؛ `mode` باید
با درخواست یکی باشد؛ در حالت راهنما اگر `leaksAnswer` درست شود خروجی رد می‌شود.
`cacheKey` = SHA-256 از `mode + provider + model + context + givenAnswer + level`
و هیچ ایمیل یا داده حساسی در آن نیست. route با Zod، سقف بدنهٔ ۱۶KB، auth و
rate limit هر کاربر (۲۰ درخواست در دقیقه) محافظت می‌شود.

**نقشهٔ شکست:** timeout/خطای provider یا خروجی نامعتبر → `buildFallback` امن
(برای `simple/deep` از توضیح ذخیره‌شده، برای `guide` هرگز از آن) و **هیچ چیز
کش نمی‌شود**. نقض امنیت حالت راهنما هم به همان fallback می‌رسد. خطای غیرمنتظره
`500` با پیام فارسی می‌دهد؛ رابط کوییز همچنان قابل استفاده است.

**شاهد:** `src/domain/ai/tutor-contract.test.ts` (قرارداد، بلوک داده، تزریق
prompt، نشت پاسخ، fallback)، `src/server/services/tutor.integration.test.ts`
(کش/استفادهٔ دوباره، رد خروجی بد و timeout بدون کش، حذف پاسخ در حالت راهنما،
سؤال دورهٔ منتشرنشده)، `e2e/tutor.spec.ts` (سه حالت + جملهٔ تزریق).

**Sprint 3 نمی‌کند:** streaming پاسخ، دور دوم «بیشتر توضیح بده»، لاگ
مصرف/بودجه (`AiUsageLog`، FR-30). بازخورد نوشتاری در بخش ۵ آمده است.

---

## ۵. بازخورد کیفی پاسخ کوتاه (FR-13)

**مسئله:** پاسخ کوتاه امروز فقط «درست/نادرست» می‌گوید و توضیح ذخیره‌شده ممکن
است برای یادگیرنده کافی نباشد؛ اما بازخورد کیفی نباید نمره‌دهی قطعی را تغییر
بدهد یا با قطع provider، تلاش را خراب کند.

**قرارداد:** `src/domain/ai/feedback-contract.ts`:

- خروجی Zod دقیقاً `comment` (≤۱۲۰۰) و `nextStep` (≤۳۰۰)؛ فیلد نمره، درستی یا
  کلید اضافه پذیرفته نمی‌شود.
- `buildShortAnswerFeedbackPrompt` قواعد ثابت (از جمله «نمره را تغییر نده») را
  اول می‌گذارد و متن یادگیرنده را داخل `[DATA]` بعد از `### END RULES` می‌آورد.
- `buildShortAnswerFallback` برای پاسخ درست از توضیح ذخیره‌شده و برای پاسخ غلط
  از پاسخ پذیرفته‌شده + توضیح، متن قطعی و محدود می‌سازد.

`src/server/ai/feedback-provider.ts` مرز `server-only` است: mock قطعی پیش‌فرض و
آداپتور OpenAI-compatible فقط با `FEEDBACK_PROVIDER=openai` + `LLM_API_KEY`.
`src/server/services/feedback.ts`
provider را با timeout و تلاش‌های پیکربندی‌شده (`LLM_TIMEOUT_MS` /
`LLM_MAX_ATTEMPTS`) صدا می‌زند، خروجی را اعتبارسنجی
و در `AiResponseCache` با `feature=short_answer_feedback` کش می‌کند. کلید
SHA-256 شامل سؤال، پاسخ‌های پذیرفته‌شده، پاسخ نرمال‌شده، درستی، سطح و
provider/model است؛ ایمیل یا هویت کاربر در آن نیست.

**اعتبارسنجی:** خروجی provider پیش از استفاده با Zod پارس می‌شود. `attempts.ts`
ابتدا `LessonAttempt`/`AttemptAnswer`/XP/کوئست/نشان را commit می‌کند و بعد
بازخورد را تولید و در `AttemptAnswer.feedback` می‌نویسد. نمره و XP فقط از
`scoreAttempt` می‌آیند و هیچ فیلدی از مدل آن‌ها را تغییر نمی‌دهد.

**نقشهٔ شکست:** timeout/خطای provider/خروجی نامعتبر → `buildShortAnswerFallback`
با `source: "fallback"` و **بدون کش**؛ تلاش و XP دست‌نخورده‌اند. خطای ذخیرهٔ
بازخورد فقط persistence را از دست می‌دهد و پاسخ همان درخواست همچنان متن را
نمایش می‌دهد. replay همان `feedback` ذخیره‌شده را برمی‌گرداند.

**شاهد:** `src/domain/ai/feedback-contract.test.ts` (قرارداد، بلوک داده، تزریق
prompt، fallback)، `src/server/services/feedback.integration.test.ts` (کش،
خروجی بد/خطا/timeout بدون کش)،
`src/server/services/attempts.feedback.integration.test.ts` (نمرهٔ قطعی و
commit مستقل از AI، replay) و `e2e/feedback.spec.ts` (نمایش بازخورد و ذخیرهٔ
JSON).

---

## ۶. دفتر مصرف، هزینه و سهمیه (S4-A)

**مسئله:** از وقتی provider واقعی (مثلاً OpenRouter رایگان) روشن می‌شود، مصرف
می‌تواند بی‌صدا از سهمیهٔ روزانه بگذرد و سوءاستفاده هم قابل‌تشخیص نیست.

**قرارداد:** فقط providerهایی که `metered: true` دارند ثبت و محدود می‌شوند.
آداپتور واقعی `respondWithUsage` را پیاده می‌کند و `usage` سازگار با OpenAI را
برمی‌گرداند؛ mock عمداً هیچ ردیفی نمی‌سازد. هر ردیف `AiUsageLog` شامل feature،
provider، model، وضعیت (`OK`/`INVALID`/`ERROR`)، توکن ورودی/خروجی/کل، تأخیر،
تعداد تلاش و هزینهٔ تخمینی است. قیمت‌ها اختیاری‌اند
(`LLM_PRICE_INPUT_PER_1M` / `LLM_PRICE_OUTPUT_PER_1M`) و برای مدل رایگان صفر.

**اعتبارسنجی/ترتیب:** پاسخ کش‌شده قبل از سهمیه برگردانده می‌شود و سهمیه مصرف
نمی‌کند. سپس: کلید خاموش‌کردن قابلیت → suspend ادمین → سقف نرخ دقیقه‌ای هر
کاربر/feature → بودجهٔ توکن امروز (مرز روز تهران). پیش‌فرض‌ها ۲۰ درخواست در دقیقه
و ۱۰۰٬۰۰۰ توکن در روز؛ `AI_DAILY_TOKEN_BUDGET=0` یعنی بدون سقف.

**تنظیمات ادمین:** سقف نرخ، بودجهٔ روزانه و دو کلید «Tutor فعال» و «بازخورد
پاسخ کوتاه فعال» در `/admin/ai-usage` قابل تغییرند و در `AiSetting` (یک ردیف
`global`) ذخیره می‌شوند؛ هر تغییر یک `AuditLog` دارد. نبودِ ردیف یعنی استفاده از
مقادیر env و فعال‌بودن هر دو قابلیت، بنابراین backfill لازم نیست. اعداد ذخیره‌شده
در بازهٔ ایمن clamp می‌شوند و فرم ادمین مقدار خارج از بازه را با پیام روشن رد
می‌کند.

**نقشهٔ شکست:** عبور از نرخ/بودجه یا خاموش‌بودن قابلیت در Tutor → پاسخ قطعی
fallback با پرچم `quota`/`disabled` (بدون شبکه)؛ بازخورد پاسخ کوتاه → fallback
قطعی بدون rollback؛ suspend در Tutor → `429`؛ خطای نوشتن `AiUsageLog` فقط لاگ
می‌شود و پاسخ را نمی‌شکند. خروجی نامعتبر با وضعیت `INVALID` ثبت می‌شود ولی هرگز
کش نمی‌شود. خطای خواندن `AiSetting` هم fail-open است تا قطع دیتابیس درس را نبندد.

**شاهد:** `src/domain/ai/quota.test.ts` (clamp، بودجه، نرمال‌سازی usage،
هزینه)، `src/server/services/ai-usage.integration.test.ts` (ثبت، سقف نرخ،
بودجه، suspend/restore + AuditLog، تجمیع ادمین) و
`e2e/ai-usage.spec.ts` (نمای ادمین، suspend/restore، ذخیرهٔ سقف/کلیدها و مسدود
بودن مسیر برای یادگیرنده). E2E همیشه providerها را با `playwright.config.ts` روی
mock نگه می‌دارد، حتی اگر `.env` محلی provider واقعی داشته باشد؛ بنابراین تست‌ها
هیچ فراخوانی شبکه‌ای نمی‌کنند.

---

## ۷. چیزهایی که AI **نیست**

این موارد تا پایان Sprint 4 پیاده نشده‌اند و نباید در دمو یا اسناد
«انجام‌شده» حساب شوند:

- تولید زندهٔ کوییز برای یادگیرنده (FR-25 در زمان اجرا).
- streaming پاسخ Tutor و دور دوم «بیشتر توضیح بده».
- هر پرووایدر واقعی فعال در CI/دمو (OpenAI/Gemini/…)؛ آداپتور هست ولی کلید
  API در محیط پیش‌فرض وجود ندارد.
