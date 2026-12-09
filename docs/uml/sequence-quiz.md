# نمودار توالی — ارسال کوییز و اعطای XP

> یوزکیس: **UC-02 تکمیل درس** (با include به UC-03)
> نکتهٔ امنیتی: پاسخ درست هرگز در پاسخ `GET` درس به کلاینت نمی‌رود؛ فقط در سرور
> با کلید دیتابیس مقایسه می‌شود.

```mermaid
sequenceDiagram
  autonumber
  actor L as یادگیرنده
  participant UI as صفحهٔ درس (RSC + فرم)
  participant GET as GET /api/lessons/:id
  participant API as POST /api/lessons/:id/attempt
  participant V as Zod
  participant S as ScoringService
  participant DB as PostgreSQL
  participant X as XpEngine
  participant P as PetReactionEngine

  L->>UI: باز کردن درس
  UI->>GET: درخواست محتوا
  GET->>DB: lesson + questions + options (بدون isCorrect)
  DB-->>GET: محتوا
  GET-->>UI: HTML/RSC درس
  UI-->>L: نمایش محتوا و کوییز

  L->>UI: انتخاب پاسخ‌ها و «ارسال»
  UI->>API: { answers[], idempotencyKey }
  API->>V: اعتبارسنجی ساختار و شناسه‌ها
  alt ورودی نامعتبر
    V-->>API: خطای فیلد
    API-->>UI: 400 + پیام مشخص
  else معتبر
    API->>DB: بررسی idempotencyKey قبلی
    alt قبلاً ثبت شده
      DB-->>API: نتیجهٔ قبلی
      API-->>UI: همان نتیجه (بدون XP دوباره)
    else جدید
      API->>DB: کلید پاسخ + نوع سؤال‌ها
      API->>S: score(answers, keys)
      S-->>API: score, maxScore, perAnswer[]
      API->>DB: BEGIN
      API->>DB: INSERT LessonAttempt + AttemptAnswer[]
      API->>X: award(userId, "lesson_completed", ...)
      X->>DB: SELECT مجموع XP امروز (سقف ۳۰۰)
      X->>DB: INSERT XpEvent + UPDATE User.xp/level
      X->>DB: UPSERT StreakDay + استریک
      X->>DB: ارزیابی Badgeها (idempotent)
      X-->>API: xpGained, level, levelUp, newBadges
      API->>P: onEvent("lesson_completed")
      P->>DB: خواندن قالب واکنش + cooldown
      P-->>API: bubble? (کازمتیک، اختیاری)
      API->>DB: COMMIT
      API-->>UI: { score, perAnswer, xpGained, level, bubble }
      UI-->>L: بازخورد، XP، Level Up
    end
  end
```

## نقاط شکست و رفتار

| نقطه | رفتار |
|---|---|
| اعتبارسنجی | ۴۰۰ با پیام فیلد؛ هیچ نوشتنی انجام نمی‌شود |
| خطای ذخیره | rollback کامل؛ کاربر پیام «دوباره تلاش کن» می‌بیند |
| ارسال دوباره | `idempotencyKey` یکتا → همان نتیجه، بدون XP اضافه |
| سقف روزانه | نمره ثبت می‌شود، XP صفر، پیام «سقف امروز» |
| پت | خطای پت هرگز باعث rollback کوییز نمی‌شود (best-effort، بعد از commit اصلی) |
