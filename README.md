# نارم — اپلیکیشن یادگیری بازی‌وار (پروژهٔ ۵)

اپلیکیشنی برای یادگیری **طراحی سیستم (System Design)** با درس‌های کوتاه، کوییز، XP، سطح، استریک، کوئست روزانه، لیدربورد و یک **Study Pet** که با یادگیری کاربر رشد می‌کند.

> پروژهٔ درس **تحلیل و طراحی سیستم‌ها** — دانشگاه شیراز — پاییز ۱۴۰۵
> تیم دونفره · ۴ اسپرینت

---

## وضعیت فعلی: Sprint 1 ✅

- [x] ساختار مخزن و پوشه‌ها
- [x] Next.js 16 + TypeScript + Tailwind CSS 4
- [x] Prisma + PostgreSQL
- [x] مدل‌های پایه و migrationها
- [x] seed محتوای System Design (۱ دوره، ۴ درس، ۹ سؤال)
- [x] endpoint سلامت `/api/health`
- [x] احراز هویت Credentials + نقش‌ها + محافظت مسیرها
- [x] صفحه‌های دوره/درس + کوییز با نمره‌دهی سمت سرور
- [x] داشبورد پیشرفت + نمایش درصد پیشرفت در فهرست دوره‌ها
- [x] XP به‌صورت دفتر رویداد + سطح + سقف روزانه + idempotency
- [x] حالت‌های loading / empty / error / not-found
- [x] تست واحد، یکپارچه (PostgreSQL) و E2E (Playwright)
- [x] CI با GitHub Actions + سرویس PostgreSQL + اجرای E2E
- [x] تأیید سلامت: `/api/health` → `200 / database: up`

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

### ۴) اجرا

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

### مسیرهای اصلی

| مسیر | دسترسی | توضیح |
|---|---|---|
| `/` | عمومی | معرفی + CTA |
| `/register`, `/login` | عمومی | ثبت‌نام و ورود |
| `/courses` | نیازمند ورود | فهرست دوره‌ها + پیشرفت هر دوره |
| `/dashboard` | نیازمند ورود | آمار، دوره‌های من و فعالیت اخیر |
| `/courses/[slug]` | نیازمند ورود | جزئیات و ثبت‌نام دوره |
| `/courses/[slug]/lessons/[lessonSlug]` | نیازمند ورود | درس + کوییز |
| `POST /api/lessons/[id]/attempt` | نیازمند ورود | نمره‌دهی و XP |
| `/api/health` | عمومی | سلامت اپ و دیتابیس |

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
| `npm run db:studio` | Prisma Studio |

---

## ساختار پروژه

```
Narm_project/
├── .github/workflows/ci.yml   # CI: lint, typecheck, test, build, e2e
├── docs/                      # سند تحلیل و طراحی، UML، ERD، معماری، Sprint 1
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
- **AI:** provider-agnostic؛ از اسپرینت ۲
- **پت:** کازمتیک، بدون مرگ، واکنش‌های از پیش‌نوشته (حالت A)
- **محتوا:** System Design

---

## قدم بعدی

Sprint 2: تعیین سطح، استریک و نشان، منطقهٔ زمانی کاربر، و شروع لایهٔ AI
(تولید کوییز و بازخورد پاسخ تشریحی با Mock پیش‌فرض). جزئیات Sprint 1 در
[`docs/sprint-1.md`](./docs/sprint-1.md) و معماری در
[`docs/architecture.md`](./docs/architecture.md) است.

> محدودیت آگاهانه: throttle ورود در حافظهٔ فرایند است و برای چند instance
> کافی نیست؛ در استقرار واقعی باید به Redis منتقل شود.
