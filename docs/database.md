# طرح دیتابیس و ERD — نارم

> نسخهٔ ۱٫۰ · اسپرینت ۱
> بخش «پیاده‌شده» دقیقاً با `web/prisma/schema.prisma` و migration
> `20261208000000_init` هم‌خوان است. بخش «برنامه‌ریزی‌شده» هدف اسپرینت‌های بعد است.

## ۱. ERD پیاده‌شده (فاز ۰ + اسپرینت ۱)

```mermaid
erDiagram
  User ||--o{ Enrollment : "ثبت‌نام"
  Course ||--o{ Enrollment : "دارد"
  Course ||--o{ Lesson : "شامل"
  Lesson ||--o{ Question : "دارد"
  Question ||--o{ Option : "گزینه‌ها"
  User ||--o{ LessonAttempt : "تلاش"
  Lesson ||--o{ LessonAttempt : "در"
  LessonAttempt ||--o{ AttemptAnswer : "پاسخ‌ها"
  Question ||--o{ AttemptAnswer : "برای"
  Option |o--o{ AttemptAnswer : "انتخاب‌شده"
  User ||--o{ XpEvent : "کسب"

  User {
    string id PK
    string email UK
    string name
    string passwordHash
    enum role "LEARNER|TEACHER|ADMIN"
    int xp
    int level
    datetime createdAt
    datetime updatedAt
  }

  Course {
    string id PK
    string slug UK
    string title
    string description
    bool published
    datetime createdAt
    datetime updatedAt
  }

  Lesson {
    string id PK
    string courseId FK
    string slug
    string title
    string content
    int order
    int xpReward
    datetime createdAt
    datetime updatedAt
  }

  Question {
    string id PK
    string lessonId FK
    enum type "SINGLE_CHOICE|TRUE_FALSE|SHORT_TEXT"
    string prompt
    string explanation
    int order
    string[] acceptedAnswers "for SHORT_TEXT"
  }

  Option {
    string id PK
    string questionId FK
    string text
    bool isCorrect
    int order
  }

  Enrollment {
    string id PK
    string userId FK
    string courseId FK
    datetime createdAt
  }

  LessonAttempt {
    string id PK
    string userId FK
    string lessonId FK
    string idempotencyKey "nullable, unique per user"
    int score
    int maxScore
    datetime completedAt
    datetime createdAt
  }

  AttemptAnswer {
    string id PK
    string attemptId FK
    string questionId FK
    string optionId FK "nullable"
    string textAnswer "nullable"
    bool isCorrect
  }

  XpEvent {
    string id PK
    string userId FK
    int amount
    string reason
    string sourceId "nullable, unique per user+reason"
    datetime createdAt
  }
```

## ۲. جدول‌ها و تصمیم‌ها

| جدول | نقش | قیدهای مهم |
|---|---|---|
| `User` | هویت، نقش، XP/سطح کش‌شده | `email` یکتا؛ `role` پیش‌فرض LEARNER |
| `Course` | دورهٔ یادگیری | `slug` یکتا؛ `published` دروازهٔ نمایش |
| `Lesson` | درس | یکتا `(courseId, slug)`؛ index روی `(courseId, order)` |
| `Question` | سؤال | `type` سه‌حالته؛ `acceptedAnswers` برای پاسخ کوتاه؛ index `(lessonId, order)` |
| `Option` | گزینه | `isCorrect` فقط سمت سرور خوانده می‌شود |
| `Enrollment` | عضویت در دوره | یکتا `(userId, courseId)` |
| `LessonAttempt` | یک تلاش کامل | یکتا `(userId, idempotencyKey)`؛ index `(userId, lessonId)` |
| `AttemptAnswer` | پاسخ هر سؤال | `optionId` یا `textAnswer` (نه هر دو) |
| `XpEvent` | دفتر XP | یکتا `(userId, reason, sourceId)`؛ index `(userId, createdAt)` |

### چرا XP دفتر رویداد است؟

`User.xp` فقط یک کش برای نمایش سریع است. منبع حقیقت `SUM(XpEvent.amount)` است.
مزایا: قابل حسابرسی، ضدتقلب، قابل بازسازی، و امکان گزارش «XP این هفته» بدون
جدول اضافه (با بازهٔ `createdAt`). **قاعده:** هر تغییر `User.xp` باید در همان
تراکنش یک `XpEvent` بسازد؛ تست یکپارچگی این برابری را چک می‌کند.

### چرا `LessonAttempt` جدا از `Enrollment`؟

پیشرفت (عضویت) و عملکرد (تلاش) دو مفهوم‌اند: کاربر می‌تواند چند بار تلاش کند،
یا عضو شود و هنوز تلاش نکرده باشد.

## ۳. جدول‌های برنامه‌ریزی‌شده (S2–S4)

| جدول | اسپرینت | نقش | قید یکتا / کلید |
|---|---|---|---|
| `StreakDay` | ۲ | روزهای فعالیت | `(userId, day)` |
| `Badge` + `UserBadge` | ۲ | تعریف و اعطای نشان | `code`؛ `(userId, badgeId)` |
| `PlacementResult` | ۲ | نتیجهٔ تعیین سطح | `(userId, courseId)` آخرین |
| `Quest` | ۳ | کوئست روزانه | `(userId, day, code)` |
| `Friendship` | ۳ | دوستی دوطرفه | `(requesterId, addresseeId)` |
| `AiUsageLog` | ۳ | مصرف/هزینهٔ AI | index `(feature, createdAt)` |
| `Pet` | ۴ | وضعیت پت | `userId` یکتا |
| `PetReaction` | ۴ | قالب واکنش‌ها | `(species, stage, event, weight)` |
| `AuditLog` | ۴ | حسابرسی اقدامات ادمین | index `(actorId, createdAt)` |
| `UserSetting` | ۴ | صدا، سکوت، منطقهٔ زمانی | `userId` یکتا |

> `User` در اسپرینت ۲–۴ فیلدهای `displayName`, `timezone`, `streakCount`,
> `lastActiveDay` را می‌گیرد؛ افزودنشان با migration جدا انجام می‌شود.

## ۴. ناوردا (Invariants)

1. `SUM(XpEvent) = User.xp` — همیشه.
2. هر `AttemptAnswer` دقیقاً یکی از `optionId`/`textAnswer` را دارد.
3. هر `Question` از نوع `SINGLE_CHOICE` دقیقاً **یک** گزینهٔ درست دارد (در سطح سرویس
   و تست؛ دیتابیس قید مستقیم ندارد چون درج گزینه‌ها مرحله‌ای است).
4. `LessonAttempt.maxScore` برابر مجموع وزن سؤال‌های آن درس در لحظهٔ تلاش.
5. `Quest` پس از `expiresAt` قابل تکمیل نیست (بررسی سمت سرور).
6. حذف `User` → حذف آبشاری داده‌های وابسته (Cascade در schema).
7. `Course.published = false` → هیچ مسیر یادگیرنده آن را برنمی‌گرداند.
8. یک `(userId, idempotencyKey)` فقط یک `LessonAttempt` می‌سازد؛ ارسال دوباره همان
   نتیجه را برمی‌گرداند و XP جدید نمی‌دهد.
9. یک `(userId, reason, sourceId)` فقط یک `XpEvent` می‌سازد؛ هر منبع پاداش حداکثر یک بار.

## ۵. استراتژی migration و seed

- هر تغییر schema → یک migration با نام تاریخ‌دار؛ هرگز ویرایش migration قدیمی.
- `prisma migrate deploy` در CI و محیط تازه؛ `migrate dev` فقط محلی.
- seed **idempotent** است: `upsert` دوره/درس و بازسازی سؤال‌های همان درس؛
  اجرای دوباره داده تکراری نمی‌سازد. (بازسازی سؤال‌ها تلاش‌های قبلی همان درس را
  پاک می‌کند؛ این رفتار فقط برای محیط توسعه/دمو پذیرفتنی است.)
- دادهٔ نمونه: یک دورهٔ System Design + چهار درس + نه سؤال (۳۰ گزینه، شامل یک
  سؤال پاسخ کوتاه) + سه حساب دمو (`learner`/`teacher`/`admin`).
- رمز دیتابیس فقط در `.env` محلی؛ CI مقدار خودش را دارد.

## ۶. حریم خصوصی و نگهداشت

- `passwordHash` هرگز در پاسخ API یا لاگ نمی‌آید.
- `AiUsageLog` محتوای prompt/پاسخ را ذخیره نمی‌کند؛ فقط فراداده.
- `AuditLog.meta` نباید رمز یا کلید داشته باشد.
- زمان‌ها UTC؛ محاسبهٔ «روز» با `User.timezone`.
- حذف حساب کاربر: حذف آبشاری + پاک‌شدن cache لیدربورد.

## ۷. کارایی

| مسیر | ایندکس لازم |
|---|---|
| فهرست درس‌های دوره | `Lesson(courseId, order)` |
| سؤال‌های درس | `Question(lessonId, order)` |
| تلاش‌های کاربر | `LessonAttempt(userId, lessonId)` |
| XP هفته | `XpEvent(userId, createdAt)` |
| لیدربورد | `XpEvent(createdAt)` + فیلتر دوستان (پس از S3) |
| صف تأیید محتوا | `Course(published)` + وضعیت (پس از S2) |

## ۸. نقشهٔ مهاجرت از فاز ۰

| اسپرینت | تغییر |
|---|---|
| ۱ | `Question.acceptedAnswers`؛ `LessonAttempt.idempotencyKey` + یکتایی؛ `XpEvent.sourceId` + یکتایی — migration `20261209000000_sprint1_attempt_idempotency` |
| ۲ | `User.timezone/displayName/streakCount`؛ `StreakDay`, `Badge`, `UserBadge`, `PlacementResult`, `Question.source` |
| ۳ | `Quest`, `Friendship`, `AiUsageLog` |
| ۴ | `Pet`, `PetReaction`, `UserSetting`, `AuditLog`, `Course.authorId/status` |
