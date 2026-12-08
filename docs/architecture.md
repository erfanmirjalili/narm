# معماری — نسخهٔ اول

## لایه‌ها

طبق صورت‌پروژه، لایه‌ها باید جدا بمانند: **interface / logic / data / AI**.

```
┌──────────────────────────────────────────────┐
│ Interface (Next.js App Router, React, RTL)   │
│  pages, components, forms, states            │
└──────────────────────┬───────────────────────┘
                       │
┌──────────────────────▼───────────────────────┐
│ Logic (domain)                               │
│  xp rules, streak, quests, pet reactions,    │
│  scoring, validation                         │
└──────────────────────┬───────────────────────┘
                       │
┌──────────────────────▼───────────────────────┐
│ Data (Prisma + PostgreSQL)                   │
│  schema, migrations, repositories, seed      │
└──────────────────────┬───────────────────────┘
                       │
┌──────────────────────▼───────────────────────┐
│ AI (Sprint 2+)                               │
│  llm gateway, prompts/, JSON validation,     │
│  caching, logging, fallback                  │
└──────────────────────────────────────────────┘
```

## پوشه‌های پیشنهادی در `web/src`

```
src/
├── app/                 # routes و صفحات
│   ├── (auth)/          # ورود/ثبت‌نام (اسپرینت ۱)
│   ├── courses/         # دوره و درس (اسپرینت ۱)
│   ├── dashboard/       # پیشرفت (اسپرینت ۳)
│   ├── admin/           # پنل ادمین (اسپرینت ۴)
│   └── api/             # route handlers
├── components/          # UI مشترک
├── lib/                 # ابزارها، prisma، auth
├── domain/              # قوانین خالص (XP، استریک، پت)
└── server/              # سرویس‌ها و دسترسی داده
```

## اصول

- منطق خالص (XP، استریک، واکنش پت) بدون وابستگی به Next.js و DB نوشته شود تا unit test ساده باشد.
- route handlerها فقط validation، فراخوانی سرویس و ساخت پاسخ انجام دهند.
- LLM فقط از سرور صدا زده شود؛ کلید در env.
- هر فیچر AI: schema خروجی + validation + cache + fallback + لاگ.
- زمان و پاداش‌ها سمت سرور تعیین شوند (anti-cheat).

## جریان نمونه (بعداً)

```
POST /api/lessons/:id/attempt
  → validate input
  → score answers (server)
  → award XP + XpEvent
  → update level
  → (Sprint 4) award food + pet growth
  → return result + next state
```
