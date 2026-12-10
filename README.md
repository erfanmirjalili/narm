# نارم — اپلیکیشن یادگیری بازی‌وار (پروژهٔ ۵)

اپلیکیشنی برای یادگیری **طراحی سیستم (System Design)** با درس‌های کوتاه، کوییز، XP، سطح، استریک، کوئست روزانه، لیدربورد و یک **Study Pet** که با یادگیری کاربر رشد می‌کند.

> پروژهٔ درس **تحلیل و طراحی سیستم‌ها** — دانشگاه شیراز — پاییز ۱۴۰۵
> تیم دونفره · ۴ اسپرینت

---

## وضعیت فعلی: Sprint 1 ✅ · Sprint 2 ✅ · Sprint 3 ✅ (S3-A…S3-G) · Sprint 4 ✅ (S4-A…S4-E)

- [x] ساختار مخزن و پوشه‌ها
- [x] Next.js 16 + TypeScript + Tailwind CSS 4
- [x] Prisma + PostgreSQL
- [x] مدل‌های پایه و migrationها
- [x] seed محتوای System Design (۱ دوره، ۱۰ درس، ۴۲ سؤال در ۲ نسخه + ۸ سؤال تعیین سطح)
- [x] endpoint سلامت `/api/health`
- [x] احراز هویت Credentials + نقش‌ها + محافظت مسیرها
- [x] صفحه‌های دوره/درس + کوییز با نمره‌دهی سمت سرور
- [x] داشبورد پیشرفت + نمایش درصد پیشرفت در فهرست دوره‌ها
- [x] XP به‌صورت دفتر رویداد + سطح + سقف روزانه + idempotency
- [x] XP بهبود در تلاش تکراری؛ کاربر با هر شروع می‌تواند به سقف درس برسد
- [x] پاداش روزانه: اولین فعالیت `+۱۰`، استریک ۷ روزه `+۵۰`، هدف روزانه `+۲۰`
- [x] استریک با مرز روز تهران، نمایش در هدر/داشبورد و ریست پس از وقفه
- [x] چرخش نسخه‌های هم‌سطح کوییز با بهترین نمرهٔ مشترک در سطح درس
- [x] seed idempotent با شناسهٔ ثابت سؤال/گزینه؛ بدون پاک‌کردن تلاش‌ها
- [x] آزمون تعیین سطح تشخیصی ۸ سؤالی، قابل رد کردن/ادامه، فقط مشورتی
- [x] مرور سبک اشتباه‌های اخیر با XP یک‌باره و بدون فارم
- [x] گیت‌وی AI با Mock پیش‌فرض و تولید کوییز کش‌شده در زمان تألیف
- [x] نشان‌های داده‌محور با اعطای idempotent و صفحهٔ `/achievements`
- [x] کوئست روزانهٔ شخصی‌سازی‌شده با پاداش یک‌باره و انقضای پایان روز
- [x] مسیر تطبیقی: موضوعات ضعیف، فعالیت ۷ روز و قدم بعدی مشورتی
- [x] Tutor سه‌حالته با fallback، کش و محافظت prompt injection
- [x] رابط کاربری بازطراحی‌شده با توکن‌های معنایی و انتخاب تم روشن/تاریک/سیستم
- [x] منوی حساب با XP، سطح و خروج؛ ناوبری فعال و نوار پیشرفت مشترک
- [x] حالت‌های loading / empty / error / not-found
- [x] تست واحد، یکپارچه (PostgreSQL) و E2E (Playwright)
- [x] CI با GitHub Actions + سرویس PostgreSQL + اجرای E2E
- [x] تأیید سلامت: `/api/health` → `200 / database: up`
- [x] نشان‌های داده‌محور با اعطای خودکار idempotent و صفحهٔ `/achievements` (S3-A)
- [x] تألیف معلم و moderation: پیش‌نویس → بازبینی → انتشار، پیش‌نویس AI و `AuditLog` (S3-E)
- [x] دوستان با زوج متقارن و لیدربورد هفتگی دوشنبه–یکشنبه به وقت بیننده (S3-F)
- [x] بازخورد کیفی پاسخ کوتاه با نمرهٔ قطعی، `AttemptAnswer.feedback` و fallback (S3-G)
- [x] دفتر مصرف AI، سقف نرخ/بودجهٔ توکن روزانه و پنل ادمین `/admin/ai-usage` با suspend/restore و تنظیم سقف/کلیدهای قابلیت (S4-A)
- [x] تحلیل ادمین در `/admin/analytics`: نرخ تکمیل درس‌ها، میانگین نمره، سؤال‌های سخت و DAU با بازهٔ ۷/۳۰/۹۰ روز (S4-B)
- [x] پروفایل و تنظیمات در `/settings`: نام، آواتار، منطقهٔ زمانی IANA، صدا/سکوت/ساعات آرام پت؛ مرز روز شخصی برای استریک/کوئست/مرور/لی‌دربورد (S4-C)
- [x] Study Pet در داشبورد: گونهٔ سگ/گربه/خرچنگ، پنج مرحلهٔ رشد مشتق از درس/کوئست/روز فعال، حباب cooldown‌دار با ضدتکرار و احترام به سکوت/ساعات آرام؛ بدون XP (S4-D)

---

## پیش‌نیازها

- Node.js **22 یا بالاتر**
- npm **11 یا بالاتر**
- PostgreSQL **17** (نصب بومی)

---

## راه‌اندازی (بدون Docker — مسیر اصلی)

### ۱) نصب وابستگی‌ها

```powershell
cd web
npm install
```

### ۲) ساخت دیتابیس

در `psql`:

```sql
CREATE DATABASE narm
  WITH ENCODING 'UTF8'
       LC_COLLATE 'C'
       LC_CTYPE 'C'
       TEMPLATE template0;
```

### ۳) فایل محیطی + schema + دادهٔ نمونه (یک دستور)

از ریشهٔ مخزن:

```powershell
.\scripts\setup-db.ps1
```

این اسکریپت رمز `postgres` را مخفی می‌پرسد، `web/.env` را با URL امن و یک `AUTH_SECRET` تصادفی می‌سازد (اگر قبلاً وجود داشته باشد نگه می‌دارد)، migrationها را اعمال و seed را اجرا می‌کند. اگر PowerShell اجرای اسکریپت را بلاک کرد:

```powershell
powershell -executionpolicy bypass -file .\scripts\setup-db.ps1
```

<details>
<summary>راه دستی (بدون اسکریپت)</summary>

```powershell
cd web
Copy-Item .env.example .env
notepad .env
```

در `web/.env` رمز واقعی `postgres` را جایگزین `CHANGE_ME` کن و برای `AUTH_SECRET` یک مقدار تصادفی بگذار:

```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/narm?schema=public"
AUTH_SECRET="..."
```

تولید secret:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

اگر رمز شامل `@`، `:`، `/`، `#`، `?`، `&` یا `%` است، باید URL-encode شود (مثلاً `@` → `%40`).

سپس:

```powershell
npx prisma migrate deploy
npm run db:seed
```

</details>

### ۴) فعال‌کردن اختیاری AI واقعی

به‌صورت پیش‌فرض همهٔ قابلیت‌های AI با provider قطعی `mock` اجرا می‌شوند و به کلید
نیازی نیست. اگر کلید OpenAI یا یک سرویس سازگار داری، فقط در `web/.env` (که
gitignore شده) این‌ها را اضافه کن:

```env
TUTOR_PROVIDER="openai"
FEEDBACK_PROVIDER="openai"
LLM_API_KEY="sk-..."
# اختیاری:
LLM_MODEL="gpt-4o-mini"
LLM_BASE_URL=""
```

نمونهٔ مدل رایگان OpenRouter:

```env
TUTOR_PROVIDER="openai"
FEEDBACK_PROVIDER="openai"
LLM_BASE_URL="https://openrouter.ai/api/v1"
LLM_MODEL="nvidia/nemotron-3.5-super-vl:free"
LLM_API_KEY="sk-or-v1-..."
LLM_TIMEOUT_MS="20000"
LLM_MAX_ATTEMPTS="1"
```

مدل‌های `:free` روی استخر مشترک اجرا می‌شوند و ممکن است کند یا با `429`
محدود شوند؛ کد در این حالت به پاسخ قطعی fallback می‌کند. با کمتر از ۱۰ دلار
اعتبار OpenRouter سقف ۵۰ درخواست در روز اعمال می‌شود. endpointهای رایگان ممکن
است promptها را لاگ/ترین کنند؛ نام یا ایمیل کاربر به مدل فرستاده نمی‌شود، اما
اگر این سیاست مناسب نیست `mock` را نگه دار.

`LLM_PROVIDER="mock"` را دست نزن؛ تولید کوییز زمان تألیف عمداً mock-only است.
کلید را در کد، کلاینت یا مخزن commit نکن. تست‌ها، CI و دموی پیش‌فرض همیشه با
`mock` اجرا می‌شوند.

از Sprint 4 هر فراخوانی provider واقعی در `AiUsageLog` ثبت می‌شود و سهمیهٔ
هر کاربر اعمال می‌شود (پیش‌فرض: ۲۰ درخواست در دقیقه و ۱۰۰٬۰۰۰ توکن در روز):

```env
AI_RATE_LIMIT_PER_MINUTE="20"
AI_DAILY_TOKEN_BUDGET="100000"   # 0 = بدون سقف
# قیمت اختیاری برای تخمین هزینه (مدل رایگان: 0)
LLM_PRICE_INPUT_PER_1M="0"
LLM_PRICE_OUTPUT_PER_1M="0"
```

مدیر در `/admin/ai-usage` مصرف، هزینه و کاربران پرمصرف را می‌بیند و می‌تواند
دسترسی AI یک کاربر را موقتاً suspend/restore کند؛ ورود، درس و کوییز باز
می‌مانند و فقط فراخوانی‌های هزینه‌دار AI بسته می‌شوند.

همان پنل، سقف نرخ/بودجه و دو کلید «Tutor فعال» و «بازخورد پاسخ کوتاه فعال» را
هم دارد. تا اولین ذخیره، مقادیر از env خوانده می‌شوند؛ بعد از آن ردیف `AiSetting`
مرجع است و هر تغییر در `AuditLog` ثبت می‌شود. خاموش‌کردن یک قابلیت آن را به
پاسخ قطعی برمی‌گرداند و به نمره/XP دست نمی‌زند.

### ۵) اجرا

```powershell
npm run dev
```

- اپ: <http://localhost:3000>
- سلامت سرور: <http://localhost:3000/api/health>

### حساب‌های دمو (فقط توسعه)

همهٔ حساب‌ها با رمز مشترک `narm-dev-1405` ساخته می‌شوند:

| نقش | ایمیل |
|---|---|
| یادگیرنده | `learner@narm.dev` |
| معلم | `teacher@narm.dev` |
| مدیر | `admin@narm.dev` |

> این رمزها فقط برای دمو و E2E هستند. در محیط واقعی باید حذف/تغییر کنند.
>
> **مسیر تألیف:** با `teacher@narm.dev` به «پنل معلم» برو؛ پیش‌نویس بساز، درس و
> سؤال اضافه کن و «ارسال برای بازبینی» بزن. با `admin@narm.dev` در «صف بازبینی»
> تأیید/رد کن. دوره فقط بعد از تأیید برای یادگیرنده دیده می‌شود.
>
> **مسیر دوستان:** با دو حساب وارد شو، از `/friends` با ایمیل دقیق درخواست بده،
> با حساب دوم بپذیر و در `/leaderboard` رتبهٔ XP همین هفته (دوشنبه–یکشنبه تهران)
> را ببین. بدون دوست، لیدربورد حالت خالی و رتبهٔ خودت را نشان می‌دهد.
>
> **بازخورد پاسخ کوتاه:** در درس «کش (Caching)» پاسخ کوتاه را بده؛ بعد از ثبت،
> زیر همان سؤال «بازخورد نوشتاری» و «قدم بعدی» را می‌بینی. نمره و XP فقط از
> منطق قطعی می‌آیند.
>
> **تنظیمات و منطقهٔ زمانی:** از منوی حساب به `/settings` برو؛ نام و آواتار را
> عوض کن و منطقهٔ زمانی را از لیست انتخاب کن. از آن به بعد مرز روز استریک،
> کوئست، سقف XP و لیدربورد با همان منطقه حساب می‌شود؛ داده‌های قبلی جابه‌جا
> نمی‌شوند. صدا/سکوت/ساعات آرام فقط رفتار پت را کنترل می‌کنند.
>
> **پت مطالعه:** در داشبورد کارت پت را ببین؛ با یک درس/کوئست/روز فعال رشد
> می‌کند، «یک حرف بزن» حداکثر هر ۱۰ دقیقه یک حباب می‌دهد و «نوازش/غذا» فقط
> امتیاز مراقبت را (تا سقف ۶۰) بالا می‌برد. سکوت یا ساعات آرام حباب را خاموش
> می‌کند و هیچ‌کدام XP یا نمره نمی‌سازند.

### ریست پیشرفت (فقط توسعه)

اگر می‌خواهی XP و تلاش‌های یک حساب را پاک کنی و درس‌ها را از صفر بازی کنی:

```powershell
npm run db:reset-progress -- learner@narm.dev

# یا برای همهٔ حساب‌ها
npm run db:reset-progress -- --all
```

حساب، ثبت‌نام و محتوا دست‌نخورده می‌مانند؛ فقط تلاش‌ها، رویدادهای XP،
روزهای استریک (`StreakDay`) و مقدار `User.xp`/`User.level`/استریک صفر می‌شوند.
این اسکریپت در `NODE_ENV=production` اجرا نمی‌شود مگر با `ALLOW_PROGRESS_RESET=1`.

### مسیرهای اصلی

| مسیر | دسترسی | توضیح |
|---|---|---|
| `/` | عمومی | معرفی + CTA |
| `/register`, `/login` | عمومی | ثبت‌نام و ورود |
| `/courses` | نیازمند ورود | فهرست دوره‌ها + پیشرفت هر دوره |
| `/dashboard` | نیازمند ورود | آمار، دوره‌های من و فعالیت اخیر |
| `/courses/[slug]` | نیازمند ورود | جزئیات و ثبت‌نام دوره |
| `/courses/[slug]/lessons/[lessonSlug]` | نیازمند ورود | درس + کوییز |
| `/placement` | نیازمند ورود | آزمون تعیین سطح و نتیجه |
| `/review` | نیازمند ورود | مرور اشتباه‌های اخیر |
| `/achievements` | نیازمند ورود | کتابخانهٔ نشان‌ها (کسب‌شده/قفل) |
| `/friends`, `/leaderboard` | نیازمند ورود | دوستان و رتبه‌بندی هفتگی |
| `/settings` | نیازمند ورود | نام، آواتار، منطقهٔ زمانی و تنظیمات صدا/پت |
| `/admin/ai-usage` | ادمین | مصرف/هزینهٔ AI و suspend/restore دسترسی AI |
| `/admin/analytics` | ادمین | نرخ تکمیل، میانگین نمره، سؤال سخت و DAU |
| `POST /api/lessons/[id]/attempt` | نیازمند ورود | نمره‌دهی و XP |
| `POST /api/placement` | نیازمند ورود | شروع، پاسخ، رد کردن، پایان و شروع دوبارهٔ آزمون |
| `POST /api/review` | نیازمند ورود | نمره‌دهی مرور |
| `/api/health` | عمومی | سلامت اپ و دیتابیس |

---

## رابط کاربری و تم

- طراحی با **توکن‌های رنگ معنایی** در `web/src/app/globals.css` انجام می‌شود
  (`--canvas`, `--surface`, `--ink`, `--brand`, `--accent`, …)؛ کامپوننت‌ها فقط
  از utilityهایی مثل `bg-surface`، `text-ink` و `border-line` استفاده می‌کنند.
- تم تاریک با کلاس `.dark` روی `<html>` و بازتعریف همان توکن‌ها اعمال می‌شود؛
  بنابراین هر دو تم همیشه هماهنگ می‌مانند و هیچ کلاس `dark:` پراکنده‌ای لازم نیست.
- دکمهٔ انتخاب تم در هدر سه حالت **روشن / تاریک / هماهنگ با سیستم** دارد.
  انتخاب در `localStorage` (کلید `narm-theme`) ذخیره می‌شود و اسکریپت کوچکی در
  `app/layout.tsx` پیش از اولین paint آن را اعمال می‌کند تا فلش تم رخ ندهد.
  در حالت «سیستم»، تغییر تم سیستم‌عامل به‌صورت زنده دنبال می‌شود.
- خروج از حساب به داخل **منوی حساب** منتقل شده است: نام، ایمیل، نقش، XP/سطح و
  لینک‌های میان‌بر؛ در موبایل هم همین منو در دسترس است.
- نوارهای پیشرفت از یک کامپوننت مشترک (`ProgressBar`) با toneهای
  `brand | accent | inverse` و ویژگی‌های `role="progressbar"`/`aria-valuetext`
  استفاده می‌کنند.
- دسترسی‌پذیری: لینک «پرش به محتوای اصلی»، `:focus-visible` سراسری، بستن
  منوها با `Escape` یا کلیک بیرون، و رنگ متن جدا (`--on-brand`) برای کنتراست
  کافی روی دکمه‌های رنگی در هر دو تم.

> ترجیح تم فعلاً سمت مرورگر است و به پروفایل کاربر وصل نیست؛ همگام‌سازی
> بین دستگاه‌ها از کاندیداهای Sprint 2 است.

---

## راه‌اندازی با Docker (اختیاری)

اگر Docker Desktop داری:

```powershell
docker compose up -d
```

سپس در `web/.env` از پورت **5433** استفاده کن:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5433/narm?schema=public"
```

بقیهٔ مراحل (migrate/seed/dev) مثل قبل است.

---

## اسکریپت‌ها

| دستور | کار |
|---|---|
| `npm run dev` | اجرای محیط توسعه |
| `npm run build` | build تولیدی |
| `npm run lint` | ESLint |
| `npm run typecheck` | بررسی TypeScript |
| `npm test` | تست‌های واحد + یکپارچه (Vitest؛ یکپارچه به PostgreSQL نیاز دارد) |
| `npm run test:e2e` | E2E با Playwright (نیازمند build و دیتابیس) |
| `npm run test:e2e:ui` | اجرای E2E در حالت UI |
| `npm run test:e2e:install` | نصب مرورگر Chromium برای Playwright |
| `npm run db:generate` | تولید Prisma Client |
| `npm run db:migrate` | ساخت/اعمال migration در توسعه |
| `npm run db:migrate:deploy` | اعمال migrationهای موجود |
| `npm run db:seed` | درج محتوای نمونه |
| `npm run db:reset-progress` | پاک‌کردن XP و تلاش‌ها برای شروع دوباره (فقط توسعه) |
| `npm run db:studio` | Prisma Studio |
| `npm run ai:generate-quiz -- --lesson <slug>` | تولید/خواندن کوییز تألیفی با Mock (بدون API key) |

---

## ساختار پروژه

```
Narm_project/
├── .github/workflows/ci.yml   # CI: lint, typecheck, test, build, e2e
├── docs/                      # سند تحلیل و طراحی، UML، ERD، معماری، Sprint 1 و 2
├── prompts/                   # promptهای LLM (از اسپرینت ۲)
├── scripts/setup-db.ps1       # راه‌اندازی دیتابیس محلی + migration + seed
├── web/                       # اپ Next.js
│   ├── e2e/                   # تست‌های Playwright
│   ├── playwright.config.ts
│   ├── prisma.config.ts
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts
│   └── src/
│       ├── app/
│       │   ├── (auth)/        # login, register
│       │   ├── (app)/         # صفحه‌های محافظت‌شده (courses, dashboard, …)
│       │   ├── api/           # health, auth, attempt
│       │   └── page.tsx
│       ├── components/        # UI و فرم کوییز
│       ├── domain/            # XP، نمره‌دهی، اعتبارسنجی، throttle
│       ├── server/            # auth، actions، db، services
│       ├── lib/prisma.ts
│       └── types/
├── docker-compose.yml         # PostgreSQL اختیاری
└── README.md
```

---

## تصمیم‌های ثبت‌شده

- **پلتفرم:** وب
- **دیتابیس:** PostgreSQL 17 (بومی)
- **ORM:** Prisma 6
- **UI:** فارسی RTL + Tailwind CSS 4
- **AI:** provider-agnostic؛ Mock پیش‌فرض، تولید کوییز زمان تألیف، Tutor سه‌حالته، بازخورد کیفی پاسخ کوتاه، دفتر مصرف/سهمیه و کلیدهای خاموش‌کردن قابلیت برای providerهای واقعی
- **تألیف:** گردش `Course.status` + `AuditLog`؛ پیش‌نویس AI فقط با تأیید معلم ذخیره می‌شود
- **پت:** کازمتیک، بدون مرگ، واکنش‌های از پیش‌نوشته (حالت A)
- **محتوا:** System Design

---

## قدم بعدی

Sprint 2 کامل شد: چرخش نسخه، استریک/پاداش روزانه، تعیین سطح تشخیصی، مرور سبک،
۱۰ درس و گیت‌وی Mock AI. Sprint 3 کامل شد: نشان‌ها، کوئست
روزانه، مسیر تطبیقی، Tutor سه‌حالته، گردش تألیف/moderation با `AuditLog`،
دوستان/لیدربورد هفتگی و بازخورد کیفی پاسخ کوتاه. Sprint 4 هم کامل شد: S4-A
(دفتر مصرف AI، سهمیه، تنظیمات/کلیدهای قابلیت و پنل ادمین)، S4-B (تحلیل ادمین)،
S4-C (پروفایل/تنظیمات و منطقهٔ زمانی per-user)، S4-D (Study Pet) و S4-E (بستن،
migration از صفر و دمو).
جزئیات Sprint 1 در
[`docs/sprint-1.md`](./docs/sprint-1.md)، Sprint 2 در
[`docs/sprint-2.md`](./docs/sprint-2.md)، Sprint 3 در
[`docs/sprint-3.md`](./docs/sprint-3.md)، Sprint 4 در
[`docs/sprint-4.md`](./docs/sprint-4.md)، قابلیت‌های AI در
[`docs/ai.md`](./docs/ai.md) و معماری در
[`docs/architecture.md`](./docs/architecture.md) است.

> محدودیت آگاهانه: throttle ورود، rate limit و سهمیهٔ AI در حافظهٔ همان فرایند
> نگه داشته می‌شوند و برای چند instance کافی نیست؛ در استقرار واقعی باید به
> Redis منتقل شوند. streaming پاسخ Tutor هنوز پیاده نشده است.
