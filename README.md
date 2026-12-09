# نارم — اپلیکیشن یادگیری بازی‌وار (پروژهٔ ۵)

اپلیکیشنی برای یادگیری **طراحی سیستم (System Design)** با درس‌های کوتاه، کوییز، XP، سطح، استریک، کوئست روزانه، لیدربورد و یک **Study Pet** که با یادگیری کاربر رشد می‌کند.

> پروژهٔ درس **تحلیل و طراحی سیستم‌ها** — دانشگاه شیراز — پاییز ۱۴۰۵
> تیم دونفره · ۴ اسپرینت

---

## وضعیت فعلی: فاز ۰

- [x] ساختار مخزن و پوشه‌ها
- [x] Next.js 16 + TypeScript + Tailwind CSS 4
- [x] Prisma + PostgreSQL
- [x] مدل‌های پایه و اولین migration
- [x] seed محتوای نمونهٔ System Design (۱ دوره، ۲ درس)
- [x] endpoint سلامت `/api/health`
- [x] تست واحد قوانین XP/Level (Vitest)
- [x] CI با GitHub Actions + سرویس PostgreSQL
- [x] اجرای migration و seed روی دیتابیس محلی (`narm`، UTF8)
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

این اسکریپت رمز `postgres` را مخفی می‌پرسد، `web/.env` را با URL امن می‌سازد، migrationها را اعمال و seed را اجرا می‌کند. اگر PowerShell اجرای اسکریپت را بلاک کرد:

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

در `web/.env` رمز واقعی `postgres` را جایگزین `CHANGE_ME` کن:

```env
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/narm?schema=public"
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
| `npm test` | تست‌های واحد (Vitest) |
| `npm run db:generate` | تولید Prisma Client |
| `npm run db:migrate` | ساخت/اعمال migration در توسعه |
| `npm run db:migrate:deploy` | اعمال migrationهای موجود |
| `npm run db:seed` | درج محتوای نمونه |
| `npm run db:studio` | Prisma Studio |

---

## ساختار پروژه

```
Narm_project/
├── .github/workflows/ci.yml   # CI: lint, typecheck, test, build
├── docs/                      # سند تحلیل و طراحی، UML، ERD
├── prompts/                   # promptهای LLM (از اسپرینت ۲)
├── scripts/setup-db.ps1       # راه‌اندازی دیتابیس محلی + seed
├── web/                       # اپ Next.js
│   ├── prisma.config.ts       # تنظیمات Prisma (schema، seed)
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts
│   └── src/
│       ├── app/
│       │   ├── api/health/route.ts
│       │   ├── layout.tsx
│       │   └── page.tsx
│       └── lib/
│           ├── prisma.ts
│           ├── xp.ts
│           └── xp.test.ts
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

اسپرینت ۱: احراز هویت و نقش‌ها، مرور دوره/درس، کوییز با نمره‌دهی سمت سرور، XP/Level و سند طراحی نسخهٔ ۱.
