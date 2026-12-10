# Sprint 1 — هستهٔ یادگیری و XP

**بازه:** آذر ۱۴۰۵ · **وضعیت:** تکمیل‌شده (آمادهٔ دمو و بازبینی)
**هدف:** یک کاربر واقعی بتواند ثبت‌نام کند، درس بخواند، کوییز بدهد، XP/سطح
بگیرد و بعد از refresh همان پیشرفت را ببیند.

---

## ۱. محدوده

### داخل محدوده

- ثبت‌نام/ورود/خروج با Credentials، هش bcrypt، کوکی HttpOnly، محافظت مسیرها.
- نقش‌های `LEARNER` / `TEACHER` / `ADMIN` و guard سمت سرور.
- فهرست دوره‌ها، جزئیات دوره، ثبت‌نام در دوره، صفحهٔ درس با Markdown.
- کوییز `SINGLE_CHOICE` / `TRUE_FALSE` / `SHORT_TEXT` با نمره‌دهی سمت سرور.
- پاسخ کوتاه با تطبیق نرمال‌شده (`acceptedAnswers`) — برچسب «بازخورد خودکار».
- XP به‌صورت دفتر رویداد، سطح، سقف روزانه، ضدتکرار، idempotency.
- سیستم طراحی با توکن‌های معنایی و انتخاب تم (روشن/تاریک/هماهنگ با سیستم).
- حالت‌های loading / empty / error / not-found.
- تست واحد + یکپارچه + E2E، CI، مستندات.

### خارج از محدوده (طبق برنامه)

تعیین سطح، استریک، نشان، کوئست روزانه، دوستان/لیدربورد، تولید کوییز AI، مربی AI،
مسیر تطبیقی، دستیار نویسندگی، بازخورد AI پاسخ تشریحی، پنل معلم، Study Pet.

---

## ۲. کارهای انجام‌شده

### پیکربندی

- [x] حذف `cacheComponents`/`partialPrefetching` (ADR-011)
- [x] `AUTH_SECRET` در `.env.example` و `.env`
- [x] نصب `next-auth@beta`, `bcryptjs`, `server-only`, `react-markdown`, `remark-gfm`
- [x] شاخهٔ `feat/sprint-1`

### دیتابیس و دامنه

- [x] migration `20261209000000_sprint1_attempt_idempotency`
  - `Question.acceptedAnswers String[]`
  - `LessonAttempt.idempotencyKey` + `@@unique([userId, idempotencyKey])`
  - `XpEvent.sourceId` + `@@unique([userId, reason, sourceId])`
- [x] `domain/gamification/rules.ts` — تنها منبع اعداد XP/سطح
- [x] `domain/scoring.ts` — نمره‌دهی خالص + نرمال‌سازی فارسی/عربی/اعداد
- [x] `domain/validation/{auth,attempt}.ts` — schemaهای Zod
- [x] `domain/throttle.ts` — محدودیت تلاش ورود
- [x] حذف `lib/xp.ts` قدیمی و انتقال تست‌ها

### احراز هویت

- [x] `server/auth/password.ts` (bcrypt cost 12)
- [x] `server/auth/config.ts` (Credentials، JWT، فقط id/role)
- [x] `app/api/auth/[...nextauth]/route.ts`
- [x] `server/auth/guards.ts` — خواندن تازهٔ کاربر از دیتابیس
- [x] `server/auth/redirects.ts` — جلوگیری از open redirect
- [x] Server Actions: ثبت‌نام، ورود، خروج
- [x] Throttle تلاش ناموفق (۵ بار / ۱۵ دقیقه، in-memory)

### صفحه‌ها و داده

- [x] `(auth)/login`, `(auth)/register` با پیام خطای فارسی و انتخاب تم
- [x] `(app)/layout.tsx` با هدر چسبان، ناوبری فعال، XP bar و منوی حساب (خروج داخل منو)
- [x] `/courses` و `/courses/[slug]` با درصد پیشرفت هر دوره
- [x] `/dashboard` — آمار، دوره‌های من، فعالیت اخیر و دکمهٔ ادامهٔ یادگیری
- [x] `/courses/[slug]/lessons/[lessonSlug]` + Markdown
- [x] `components/quiz-form.tsx` — انتخاب پاسخ، ارسال، بازخورد، درس بعدی
- [x] `loading.tsx`, `error.tsx`, `not-found.tsx` (گروه اپ + ۴۰۴ و خطای سراسری)
- [x] لینک «پرش به محتوای اصلی» برای کیبورد
- [x] صفحهٔ خانه با hero، پیش‌نمایش مسیر، CTA ورود/ثبت‌نام و معرفی
- [x] `components/{theme-toggle,account-menu,main-nav,progress-bar,icons}.tsx`
- [x] توکن‌های رنگ معنایی در `globals.css` + اسکریپت تم پیش از paint

### ثبت پاسخ و XP

- [x] `POST /api/lessons/[lessonId]/attempt`
- [x] `server/services/attempts.ts` — تراکنش نمره‌دهی + XP + enrollment
- [x] idempotency با کلید کلاینت و یکتایی دیتابیس
- [x] `quizXp` با سقف روزانه ۳۰۰، پاداش اولین تکمیل و XP بهبود در تکرار
- [x] پاسخ API شامل نمره، درست/غلط، پاسخ صحیح، توضیح، XP، سطح، `levelUp`

### محتوا و دمو

- [x] چهار درس: مقیاس‌پذیری، تعادل بار، کش، صف پیام
- [x] یک سؤال `SHORT_TEXT` با چند پاسخ پذیرفته‌شده
- [x] سه حساب دمو: `learner@narm.dev`, `teacher@narm.dev`, `admin@narm.dev`
- [x] رمز مشترک دمو: `narm-dev-1405` (فقط توسعه)

### تست و CI

- [x] Vitest: قواعد XP، نمره‌دهی، throttle، redirect، Zod، تم (۷۱ تست)
- [x] Vitest یکپارچه: تراکنش attempt، برابری `SUM(XpEvent)=User.xp`،
      idempotency، تکرار بدون پیشرفت، جبران با بهبود، سقف روزانه، درس/سؤال نامعتبر
- [x] Playwright: محافظت مسیر، خطای ورود، ثبت‌نام → کوییز → XP پایدار → داشبورد،
      حساب دمو، پایداری انتخاب تم بعد از reload، عدم سرریز افقی در ۳۲۰px
      (صفحه‌های مهمان و واردشده) — ۷ تست
- [x] `globalTeardown` برای پاک‌کردن کاربران `*@narm.test` بعد از هر اجرای E2E
- [x] CI: `AUTH_SECRET`, کش مرورگر Playwright، اجرای E2E

---

## ۳. قواعد بازی (Sprint 1)

| قاعده | مقدار | جای تغییر |
|---|---|---|
| XP تکمیل درس (بار اول) | ۱۰ | `domain/gamification/rules.ts` |
| XP هر پاسخ درست | ۵ | همان |
| پاداش کوییز بی‌غلط (بار اول) | ۱۰ | همان |
| سقف XP روزانه | ۳۰۰ | همان |
| آستانهٔ سطح L | `50·(L−1)·L` | همان |
| تکرار بدون بهبود | ۰ XP | همان |
| پاسخ درست جدید در تکرار | ۵ | همان |
| اولین پرفکت پس از بهبود | ۱۰ | همان |
| پاسخ کوتاه | تطبیق نرمال‌شده | `domain/scoring.ts` |

---

## ۴. معیارهای پذیرش (DoD)

- [x] `npm run lint`، `typecheck`، `test`، `build` سبز.
- [x] `/api/health` → `200` و `database: up`.
- [x] ثبت‌نام/ورود/خروج واقعی و پایدار بعد از restart.
- [x] مسیر محافظت‌شده بدون نشست → `/login?next=...`.
- [x] ارسال دوبارهٔ همان تلاش → XP دوباره، نه؛ نتیجهٔ قبلی، بله.
- [x] تکرار بدون پیشرفت → ۰ XP؛ تکرار با بهبود → XP پاسخ‌های جدید.
- [x] سقف روزانه در سرویس و تست.
- [x] `SUM(XpEvent) = User.xp` در تست یکپارچه.
- [x] UI در عرض ۳۲۰px بدون سرریز افقی (تست خودکار E2E).
- [x] حالت خالی/خطا/لودینگ/۴۰۴ وجود دارد.
- [x] E2E در CI.

---

## ۵. اجرای دمو (پیشنهادی، ۴ دقیقه)

1. `/` → معرفی و CTA.
2. ثبت‌نام یک کاربر تازه → ورود خودکار → `/courses`.
3. ورود به دوره → درس اول → پاسخ به کوییز → دیدن نمره، توضیح، XP و سطح.
4. `F5` → XP در هدر باقی است (دادگان واقعی).
5. «پیشرفت من» → آمار، درصد دوره و فعالیت اخیر؛ همه از دیتابیس.
6. انتخاب تم از هدر → تاریک → refresh → تم حفظ می‌شود.
7. تکرار درس با نمرهٔ بهتر → XP پاسخ‌های جدید؛ تکرار بدون بهبود → پیام «XP نداشت».
8. منوی حساب → خروج → رفتن به `/courses` → ریدایرکت به login.
9. ورود با `learner@narm.dev` → همان پیشرفت.
10. برای دموی تمیز (XP از صفر): `npm run db:reset-progress -- learner@narm.dev`.

---

## ۶. ریسک‌ها و بدهی فنی آگاهانه

| مورد | توضیح | برنامه |
|---|---|---|
| Throttle در حافظه | با چند instance کار نمی‌کند | Redis در صورت نیاز؛ مستند شده |
| seed با شناسهٔ ثابت | حالا `upsert` می‌شود؛ تلاش‌ها پاک نمی‌شوند | انجام شد (Sprint 2) |
| بودجهٔ محتوای Sprint 1 | ۴ درس = حداکثر ۱۲۵ XP؛ سطح ۳ ممکن نیست | گسترش محتوا + استریک/کوئست در Sprint 2 |
| پاسخ کوتاه بدون AI | فقط تطبیق نرمال‌شده | بازخورد AI در Sprint 2 پیاده نشد؛ خارج از دامنه ماند |
| منطقهٔ زمانی | روز XP با UTC | در Sprint 2 مرز روز `Asia/Tehran` شد؛ `User.timezone` هنوز نیست |
| ترجیح تم | در `localStorage` مرورگر، نه پروفایل | همگام‌سازی اختیاری در Sprint بعد |
| Cache Components خاموش | بدون کش صفحه‌های عمومی | بازبینی در Sprint 4 |
