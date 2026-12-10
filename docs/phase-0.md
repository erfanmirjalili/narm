# فاز ۰ — راه‌اندازی و اسکلت

## هدف

ساخت اسکلت سالم پروژه به‌گونه‌ای که هر فیچر بعدی روی آن سوار شود:

- اپ بالا بیاید
- دیتابیس وصل باشد
- schema اولیه و migration وجود داشته باشد
- CI سبز باشد
- مستندات اجرا آماده باشد

## تصمیم‌های قطعی

| موضوع | تصمیم |
|---|---|
| پلتفرم | وب |
| فریم‌ورک | Next.js 16 (App Router) + TypeScript |
| UI | Tailwind CSS 4 + فارسی RTL |
| دیتابیس | PostgreSQL 17 (نصب بومی) |
| ORM | Prisma 6 |
| تست | Vitest (و Playwright در اسپرینت ۱) |
| CI | GitHub Actions + سرویس PostgreSQL |
| Docker | اختیاری؛ مسیر اصلی اجرا بدون Docker |
| پرووایدر AI | از اسپرینت ۲، provider-agnostic |
| پت | کازمتیک با پاداش همراهی کوچک، بدون مرگ، واکنش از پیش‌نوشته و انیمیشن |
| محتوا | System Design |

## خروجی‌های فاز ۰

- [x] `web/` با Next.js + TS + Tailwind
- [x] `.gitignore` ریشه و web
- [x] `prisma/schema.prisma` با مدل‌های پایه
- [x] migration اولیه
- [x] `prisma/seed.ts` با یک دوره و دو درس System Design
- [x] `src/lib/xp.ts` + تست واحد
- [x] `/api/health`
- [x] `.github/workflows/ci.yml`
- [x] `README.md`
- [x] اجرای migration و seed روی دیتابیس محلی (`narm`، UTF8)
- [x] `prisma.config.ts` (به‌جای کلید منسوخ `package.json#prisma`)
- [x] `scripts/setup-db.ps1` برای راه‌اندازی یک‌دستوری دیتابیس
- [x] اولین کامیت‌ها ثبت شدند (`78b0980`، `fe30943`)

## تأیید نهایی (۹ دسامبر ۲۰۲۶)

| بررسی | نتیجه |
|---|---|
| `prisma validate` | ✅ schema valid |
| `prisma migrate status` | ✅ up to date |
| `prisma db seed` | ✅ idempotent |
| `npm test` | ✅ ۶/۶ |
| `npm run typecheck` | ✅ بدون خطا |
| `npm run lint` | ✅ بدون خطا |
| `npm run build` | ✅ سبز |
| `/api/health` | ✅ ۲۰۰ / database up |
| داده | ۱ دوره · ۲ درس · ۴ سؤال · ۱۶ گزینه |

## مدل‌های فعلی

`User`, `Course`, `Lesson`, `Question`, `Option`, `Enrollment`, `LessonAttempt`, `AttemptAnswer`, `XpEvent`

## تعریف Done

- `npm install && npm run dev` کار کند
- `/api/health` پاسخ `status: ok` بدهد
- یک دوره و دو درس در دیتابیس باشد
- `npm test` و `npm run build` سبز باشند
- اولین کامیت ثبت شده باشد

## قدم بعدی (اسپرینت ۱)

1. Auth.js + نقش‌ها
2. صفحهٔ دوره/درس
3. کوییز و نمره‌دهی سمت سرور
4. Rules Engine کامل XP/Level
5. سند طراحی نسخهٔ ۱ (Use Case / Class / Sequence / ERD)
