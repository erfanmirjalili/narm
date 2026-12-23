# طرح دیتابیس و ERD — نارم

> نسخهٔ ۱٫۱ · اسپرینت ۲
> بخش «پیاده‌شده» با `web/prisma/schema.prisma` و migrationها هم‌خوان است.
> جدول‌های جدید Sprint 2 (تعیین سطح، مرور، کش AI) در بخش ۳ آمده‌اند. بخش
> «برنامه‌ریزی‌شده» هدف Sprintهای بعد است.

## ۱. ERD هسته (فاز ۰ + اسپرینت ۱)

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
  User ||--o| UserSetting : "تنظیمات"
  User ||--o| Pet : "پت"

  User {
    string id PK
    string email UK
    string name
    string passwordHash
    enum role "LEARNER|TEACHER|ADMIN"
    int xp
    int level
    int currentStreak
    int longestStreak
    datetime lastActiveDay "nullable, @db.Date"
    string timeZone "IANA, default Asia/Tehran"
    string avatar "allow-list key, default boy"
    datetime createdAt
    datetime updatedAt
  }

  UserSetting {
    string id PK
    string userId UK
    boolean soundEnabled
    boolean petMuted
    int quietHoursStart "0-23"
    int quietHoursEnd "0-23"
    boolean studyReminderEnabled "default false"
    int studyReminderHour "default 20, 0-23"
    datetime lastReminderSentOn "nullable, @db.Date"
    string reminderUnsubscribeToken "nullable, unique"
  }

  Pet {
    string id PK
    string userId UK
    enum species "DOG|CAT|CRAB"
    int careBonus "max 60"
    datetime lastBubbleAt "nullable"
    datetime lastInteractionAt "nullable"
  }

  Course {
    string id PK
    string slug UK
    string title
    string description
    enum status "DRAFT|PENDING_REVIEW|PUBLISHED|UNPUBLISHED|REJECTED"
    string authorId FK "nullable, owner teacher"
    string reviewNote "nullable"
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
    json feedback "nullable"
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
| `User` | هویت، نقش، XP/سطح کش‌شده، منطقهٔ زمانی و آواتار | `email` یکتا؛ `role` پیش‌فرض LEARNER؛ `timeZone` پیش‌فرض `Asia/Tehran`؛ `avatar` از allow-list |
| `Course` | دورهٔ یادگیری | `slug` یکتا؛ `status` تنها دروازهٔ نمایش؛ `authorId` مالک محتوا |
| `Lesson` | درس | یکتا `(courseId, slug)`؛ index روی `(courseId, order)` |
| `Question` | سؤال | `type` سه‌حالته؛ `acceptedAnswers` برای پاسخ کوتاه؛ index `(lessonId, order)` |
| `Option` | گزینه | `isCorrect` فقط سمت سرور خوانده می‌شود |
| `Enrollment` | عضویت در دوره | یکتا `(userId, courseId)` |
| `LessonAttempt` | یک تلاش کامل | یکتا `(userId, idempotencyKey)`؛ index `(userId, lessonId)` |
| `AttemptAnswer` | پاسخ هر سؤال | `optionId` یا `textAnswer` (نه هر دو)؛ `feedback` فقط برای `SHORT_TEXT` |
| `XpEvent` | دفتر XP | یکتا `(userId, reason, sourceId)`؛ index `(userId, createdAt)` |

### چرا XP دفتر رویداد است؟

`User.xp` فقط یک کش برای نمایش سریع است. منبع حقیقت `SUM(XpEvent.amount)` است.
مزایا: قابل حسابرسی، ضدتقلب، قابل بازسازی، و امکان گزارش «XP این هفته» بدون
جدول اضافه (با بازهٔ `createdAt`). **قاعده:** هر تغییر `User.xp` باید در همان
تراکنش یک `XpEvent` بسازد؛ تست یکپارچگی این برابری را چک می‌کند.

### چرا `LessonAttempt` جدا از `Enrollment`؟

پیشرفت (عضویت) و عملکرد (تلاش) دو مفهوم‌اند: کاربر می‌تواند چند بار تلاش کند،
یا عضو شود و هنوز تلاش نکرده باشد.

## ۳. جدول‌های Sprint ۲ (پیاده‌شده)

| جدول | نقش | قید یکتا / کلید |
|---|---|---|
| `StreakDay` | روزهای فعالیت برای استریک | `(userId, day)` |
| `PlacementQuestion` + `PlacementOption` | بانک ۸ سؤال تشخیصی، جدا از کوییز درس | شناسهٔ ثابت seed؛ index `(order)` و `(questionId, order)` |
| `PlacementResult` | وضعیت/نمره/پاسخ‌ها و درس پیشنهادی | `userId` یکتا (اپ تک‌دوره‌ای) |
| `ReviewSession` | یک دور مرور کامل | `(userId, idempotencyKey)` |
| `ReviewAnswer` | پاسخ هر سؤال در مرور | `(sessionId, questionId)` |
| `AiQuizGeneration` | کش خروجی معتبر کوییز تألیفی | `cacheKey` یکتا؛ index `(lessonSlug)`, `(createdAt)` |
| `Badge` + `UserBadge` | تعریف و اعطای نشان (S3-A) | `code` یکتا؛ `(userId, badgeId)` یکتا؛ index `(userId, earnedAt)` |
| `Quest` | کوئست روزانه + پیشرفت (S3-B) | `(userId, day, code)` یکتا؛ index `(userId, status)` |
| `AiResponseCache` | کش پاسخ معتبر Tutor (S3-D) | `cacheKey` یکتا؛ index `(feature)`, `(createdAt)` |
| `AuditLog` | ردپای تغییرناپذیر اقدامات تألیف/moderation (S3-E) | index `(actorId, createdAt)`, `(targetType, targetId)`؛ `actorId` FK آبشاری |
| `Course.status/authorId/reviewNote/reviewedBy` | گردش تألیف و بازبینی (S3-E) | index `(status)`, `(authorId)`؛ وضعیت پیش‌فرض `DRAFT` |
| `Friendship` | دوستی متقارن (S3-F) | `pairKey` یکتا از دو userId مرتب‌شده؛ index `(requesterId, status)`, `(addresseeId, status)` |
| `AiUsageLog` | دفتر فراخوانی providerهای واقعی (S4-A) | index `(feature, createdAt)`, `(userId, createdAt)`؛ `userId` FK آبشاری؛ `costUsd Decimal(12,6)` |
| `User.aiBlockedAt/aiBlockReason` | suspend دسترسی AI توسط ادمین (S4-A) | nullable؛ ورود/درس/کوییز را نمی‌بندد |
| `AiSetting` | سقف نرخ/بودجهٔ روزانه و کلیدهای خاموش‌کردن Tutor/بازخورد (S4-A) | ردیف یکتای `global`؛ نبودش یعنی env + فعال؛ `updatedById` FK اختیاری `SetNull` |
| `UserSetting` | صدا/سکوت/ساعات آرام پت + ترجیح و وضعیت یادآور استریک (S4-C/FR-38) | `userId` یکتا؛ FK آبشاری؛ ساعت‌ها ۰–۲۳؛ `studyReminderEnabled` پیش‌فرض `false`؛ `reminderUnsubscribeToken` یکتای nullable؛ `lastReminderSentOn` تاریخ محلی آخرین ارسال |
| `Pet` | هویت یک‌بارهٔ همراه یادگیری (S4-D، بازطراحی ADR-051) | `userId` یکتا؛ FK آبشاری؛ `name` پیش‌فرض «همراه» برای ردیف‌های قدیمی؛ `adoptedAt`؛ `species`؛ `accessoryKey` اختیاری؛ `careBonus`/`lastInteractionAt` فقط سازگاری افزودنی و بی‌اثر در قواعد جدید؛ مراحل/رشد مشتق‌اند |
| `PetMemory` | دفترچهٔ خاطره‌های مشترک همراه (ADR-051) | `eventKey` یکتا؛ FK کاربر آبشاری؛ index `(userId, occurredAt)`؛ فقط نمایشی و بدون XP/قفل |
| `PetReaction` | متن‌های از پیش‌نوشتهٔ واکنش (S4-D) | `code` یکتا؛ index `(species, stage, event, weight)`؛ seed ۱۲۰ ردیف |
| `LeagueGroup` + `LeagueMembership` | گروه‌های هفتگی هم‌سطح برای لیگ اختیاری (FR-50) | `LeagueGroup`: `(weekStart, tier, groupNumber)` یکتا و index `(weekStart, tier)`؛ `LeagueMembership`: `(userId, weekStart)` یکتا، index `(groupId)` و `(weekStart, tier)`؛ FK گروه/کاربر آبشاری؛ enum `LeagueTier` |

`PlacementResult.answers` یک JSON با شکل
`[{ questionId, optionId | null }]` است؛ `optionId: null` یعنی سؤال رد شده و در
نمره‌دهی شرکت نمی‌کند. حذف کاربر همهٔ این ردیف‌ها را آبشاری پاک می‌کند.

### ۳٫۱ جدول‌های Sprint 6

| جدول / enum | نقش | قید یکتا / ایندکس مهم |
|---|---|---|
| `LearningEvidence` | شاهد خام و تغییرناپذیر یادگیری؛ بدون XP/قفل | `eventKey` یکتا؛ index `(userId, lessonId, occurredAt)`, `(userId, kind, isCorrect)`, `(userId, source, sourceId)`؛ `lessonId`/`userId` آبشاری، `questionId` `SetNull` |
| `CaseFile` | پروندهٔ بستهٔ یک اشتباه؛ وضعیت صریح و `dueAt` | `activeKey` یکتا (فعال = `${userId}:${questionId}`، بسته = `null`)؛ index `(userId, status, dueAt)`, `(userId, createdAt)`؛ FK کاربر/درس/سؤال آبشاری |
| `CaseFileAnswer` | پاسخ هر مرحله + snapshot نتیجه برای replay | `(caseId, requestKey)` یکتا؛ `(caseId, stage, attempt)` یکتا؛ index `caseId`؛ `questionId`/`selectedOptionId` `SetNull` |
| `CaseRewardClaim` | مصرف حق جایزهٔ بستن پرونده برای هر سؤال | `(userId, questionId)` یکتا؛ `caseId` یکتا؛ index `(userId, createdAt)` |
| `PetMistake` + `PetMistakeOption` | اشتباه رایج seed‌شده و گزینه‌ها (۱۴ مورد، هر کدام ۴ گزینه) | `PetMistake.id` ثابت seed؛ index `(active, order)`, `(lessonId)`؛ `(mistakeId, order)`؛ FK درس `SetNull`، گزینه آبشاری |
| `PetMistakeDay` | انتخاب فریز‌شدهٔ روز محلی و پاسخ یک‌باره | `(userId, day)` یکتا؛ index `(userId, createdAt)`, `(mistakeId)`؛ FK کاربر/اشتباه آبشاری، گزینه `SetNull` |
| enumها | `EvidenceKind` (`DIAGNOSE/APPLY/DELAYED/CONFIDENCE`)، `HelpLevel` (`NONE/HINT/FULL`)، `LearningEvidenceSource`، `VerificationKind` (`TRANSFER/RECALL`)، `CaseStatus`، `CaseStage` | — |
| `Question.misconception/takeaway` | بازخورد مفهومی اختیاری تألیف‌شده | nullable؛ fallback در دامنه |

### ۳٫۲ جدول‌های جست‌وجو، امتیاز و گزارش (Sprint 6)

| جدول / enum | نقش | قید یکتا / ایندکس مهم |
|---|---|---|
| `CourseRating` | یک امتیاز ۱–۵ برای هر یادگیرنده/دوره؛ رأی دوباره همان ردیف را به‌روز می‌کند | `(userId, courseId)` یکتا؛ index `(courseId)`؛ FK کاربر/دوره آبشاری؛ میانگین/شمارش مشتق و بدون ستون ذخیره‌شده |
| `ContentReport` | گزارش محتوای نامناسب دوره/درس + وضعیت و نتیجهٔ رسیدگی ادمین | `(reporterId, targetKey)` یکتا؛ index `(status, createdAt)`, `(courseId)`, `(lessonId)`؛ FK گزارش‌دهنده/دوره/درس آبشاری و `resolvedById` `SetNull` |
| enumهای گزارش | `ContentReportTarget` (`COURSE/LESSON`)، `ContentReportReason` (`INAPPROPRIATE/MISLEADING/SPAM/OTHER`)، `ContentReportStatus` (`OPEN/RESOLVED/DISMISSED`) | `targetType` با وجود `lessonId` هم‌خوان است و `targetKey` به شکل `course:<id>` یا `lesson:<id>` |
| `AuditAction` جدید | `CONTENT_REPORT_RESOLVED` و `CONTENT_REPORT_DISMISSED` در `AuditLog` | `targetType=ContentReport` و `targetId=report.id`؛ `meta` فقط `targetKey`/`reason`/یادداشت غیرحساس دارد |

`ContentReport` هم FK صریح (`courseId`/`lessonId`) برای یکپارچگی ارجاعی دارد و
هم `targetKey` را برای یکتایی ضدتکرار نگه می‌دارد؛ `note` و `resolutionNote`
اختیاری‌اند و در نبود متن `null` ذخیره می‌شوند. جست‌وجو جدول جداگانه ندارد و
مستقیم از `Course`/`Lesson` منتشرشده و `CourseRating` می‌خواند.

## ۴. جدول‌های برنامه‌ریزی‌شده (S4)

همهٔ جدول‌ها و فیلدهای برنامه‌ریزی‌شدهٔ Sprint 4 پیاده شدند (`AiUsageLog`،
`User.aiBlockedAt/aiBlockReason`، `AiSetting`، `User.timeZone/avatar`،
`UserSetting`، `Pet` و `PetReaction`). جدول جدیدی برای Sprint 4 باقی نمانده است.
در بازطراحی همراه یادگیری (ADR-051) جدول افزودنی `PetMemory` و ستون‌های
`Pet.name`/`adoptedAt`/`accessoryKey` اضافه شدند؛ ستون‌های قدیمی حذف نشدند.

> `User` در Sprint 2 فیلدهای `currentStreak`, `longestStreak`, `lastActiveDay` را
> دارد. روز فعالیت با `User.timeZone` (پیش‌فرض `Asia/Tehran`) محاسبه می‌شود؛
> روزهای ذخیره‌شده مهاجرت نمی‌کنند و فقط محاسبات بعدی از منطقهٔ جدید استفاده
> می‌کنند.

## ۵. ناوردا (Invariants)

1. `SUM(XpEvent) = User.xp` — همیشه.
2. هر `AttemptAnswer` دقیقاً یکی از `optionId`/`textAnswer` را دارد؛ `feedback`
   فقط برای پاسخ‌های `SHORT_TEXT` معنا دارد (برای گزینه‌ای `null` است).
3. هر `Question` از نوع `SINGLE_CHOICE` دقیقاً **یک** گزینهٔ درست دارد (در سطح سرویس
   و تست؛ دیتابیس قید مستقیم ندارد چون درج گزینه‌ها مرحله‌ای است).
4. `LessonAttempt.maxScore` برابر مجموع وزن سؤال‌های آن درس در لحظهٔ تلاش.
5. `Quest` پس از `expiresAt` قابل تکمیل نیست (بررسی سمت سرور).
6. حذف `User` → حذف آبشاری داده‌های وابسته (Cascade در schema).
7. `Course.status != PUBLISHED` → هیچ مسیر یادگیرنده آن را برنمی‌گرداند؛ فقط
   `PUBLISHED` در فهرست/جزئیات/کوییز/Tutor/مرور دیده می‌شود. `DRAFT`/`REJECTED`
   فقط برای نویسنده یا ادمین قابل خواندن است.
8. یک `(userId, idempotencyKey)` فقط یک `LessonAttempt` می‌سازد؛ ارسال دوباره همان
   نتیجه را برمی‌گرداند و XP جدید نمی‌دهد.
9. یک `(userId, reason, sourceId)` فقط یک `XpEvent` می‌سازد؛ هر منبع پاداش حداکثر یک بار.
10. `PlacementResult.userId` یکتاست؛ تعیین سطح یک نتیجه به‌ازای هر کاربر دارد و
    `optionId: null` در `answers` یعنی سؤال رد شده (بدون نمره).
11. `ReviewAnswer` فقط از سؤال‌های واجد شرایط همان جلسه است و
    `(sessionId, questionId)` یکتاست؛ `XpEvent` مرور `sourceId=questionId` دارد.
12. `AiQuizGeneration` فقط خروجی معتبر و منطبق با درخواست را نگه می‌دارد؛
    `cacheKey` یکتاست و خطا/خروجی نامعتبر کش نمی‌شود.
13. نشان هیچ `XpEvent` نمی‌نویسد؛ `(userId, badgeId)` یکتا است و اعطای تکراری
    بی‌صدا رد می‌شود (S3-A).
14. `AiResponseCache` فقط خروجی معتبر و امن را نگه می‌دارد؛ خطای provider،
    خروجی نامعتبر و پاسخ نشت‌دهندهٔ حالت راهنما کش نمی‌شوند و `cacheKey`
    یکتاست (S3-D).
15. هر گذار `Course.status` فقط از جدول مجاز و در یک تراکنش با یک `AuditLog`
    انجام می‌شود؛ ویرایش محتوا فقط در `DRAFT`/`REJECTED` (S3-E).
16. `AuditLog` هرگز حذف/ویرایش نمی‌شود؛ `meta` فقط فرادادهٔ غیرحساس دارد و حذف
    نویسنده/ادمین ردیف‌های audit را حذف نمی‌کند (بجز Cascade کاربر actor).
17. `Friendship.pairKey` یکتاست و از دو userId مرتب‌شده ساخته می‌شود؛ برای هر زوج
    حداکثر یک ردیف وجود دارد و `requesterId != addresseeId` (S3-F).
18. لیدربورد هفتگی فقط `XpEvent`های `[شنبه ۰۰:۰۰ تهران، شنبه بعد)` و فقط
    دوستان `ACCEPTED` + خود کاربر را جمع می‌زند؛ از `User.xp` استفاده نمی‌کند.
19. `AttemptAnswer.feedback` فقط برای `SHORT_TEXT` نوشته می‌شود، همیشه بعد از
    commit شدن نمره/XP است و نمره را تغییر نمی‌دهد؛ خروجی AI نامعتبر/خطا در
    `AiResponseCache` با `feature=short_answer_feedback` کش نمی‌شود (S3-G).
20. `AiUsageLog` فقط برای providerهای واقعی (`metered`) نوشته می‌شود؛ mock و
    پاسخ کش‌شده ردیفی نمی‌سازند. بودجهٔ روزانه از مجموع توکن‌های امروز همان
    کاربر محاسبه می‌شود و suspend فقط AI را می‌بندد، نه ورود/درس/کوییز (S4-A).
    `AiSetting` یک ردیف `global` است؛ نبودش یعنی env + فعال‌بودن هر دو قابلیت.
    هر تغییر آن با `AI_SETTINGS_UPDATED` در `AuditLog` ثبت می‌شود و مقادیرش در
    بازهٔ ایمن clamp می‌شوند.
21. تحلیل ادمین (S4-B) هیچ جدول یا فیلد جدیدی ندارد و فقط‌خواندنی است: از
    `LessonAttempt` و `AttemptAnswer` می‌خواند، بازه را با ابتدای روز محلی تهران
    محدود می‌کند و سؤال سخت را فقط با `n≥5` و خطای اکیداً بیش از ۵۰٪ نشان
    می‌دهد؛ هیچ تلاش/XP/نشان/کوئستی را تغییر نمی‌دهد.
22. `User.timeZone` یک IANA zone از allow-list است (پیش‌فرض `Asia/Tehran`) و مرز
    روز استریک/کوئست/مرور/لی‌دربورد است؛ `UserSetting` حداکثر یک ردیف به‌ازای
    کاربر دارد، هیچ XP/دسترسی‌ای را تغییر نمی‌دهد و با حذف کاربر آبشاری پاک
    می‌شود (S4-C).
23. `Pet` حداکثر یک ردیف به‌ازای کاربر دارد و نمره/دسترسی را تغییر نمی‌دهد.
    در بازطراحی همراه یادگیری (ADR-051) هویت نام/گونه **یک‌بار** در `Pet` ذخیره
    می‌شود؛ ردیف‌های قدیمی با پیش‌فرض‌های `name="همراه"` و `adoptedAt=now()`
    به‌عنوان همراه انتخاب‌شده پذیرفته می‌شوند. رشد روزانه (`COMPANION_GROWTH`،
    سقف `۳۰`/روز) و مرحلهٔ چهارگانه (`BABY/SMALL/TEEN/ADULT` با آستانه‌های
    `0/30/90/200`) در `src/domain/companion.ts` از درس کامل‌شده (۱۰، سقف ۲)،
    کوئست کامل‌شده (۶، سقف ۳)، پروندهٔ بسته (۱۲، سقف ۲) و روز یادگیری (۴)
    مشتق می‌شوند و خواندن صفحه هیچ نوشتنی ندارد. `careBonus`/`lastInteractionAt`
    فقط برای سازگاری افزودنی‌اند و در رشد/پاداش اثری ندارند؛ `accessoryKey` فقط
    یادگاری بازشدهٔ مرحله است. `PetMemory` (`eventKey` یکتا) تنها خط زمانی
    idempotent و بهترین‌تلاش پس از commit یادگیری است. تنها اثر XP همراه،
    `XpEvent(reason=pet_bond, sourceId=کلید روز محلی)` است که مسیر attempt فقط
    با اولین درس روز و محدود به باقی‌ماندهٔ سقف روزانه می‌نویسد. حال‌وهوا و
    حرکت محیطی همراه مشتق و نمایشی‌اند و ستون دیتابیسی ندارند (S4-D).
24. `LearningEvidence.eventKey` یکتاست و هر ردیف به پاسخ/جلسهٔ واقعی گره خورده
    است؛ درج با `skipDuplicates` تکرار شبکه را بی‌اثر می‌کند و تلاش مستقل جدید
    ردیف جدید می‌سازد. این جدول هیچ XP/قفل/رتبه/استریک/کوئستی نمی‌سازد (S6).
25. پروندهٔ فعال برای هر `(userId, questionId)` حداکثر یکی است (`activeKey`
    یکتا) و هر کاربر حداکثر ۳ پروندهٔ فعال دارد؛ گذارهای مجاز فقط از ماشین
    حالت سرور و درون تراکنش با قفل کاربر انجام می‌شود. `VERIFICATION` فقط از
    `WAITING` + رسیدن `dueAt` مشتق می‌شود و بستن/تغییر پروندهٔ بسته ممکن نیست
    (S6).
26. `dueAt` پس از اصلاح درست، ابتدای روز محلی دو روز بعد به UTC است (نه ۴۸
    ساعت مطلق)؛ تغییر بعدی `User.timeZone` مقدار ذخیره‌شده را تغییر نمی‌دهد و
    اصلاح مجدد پس از تأیید ناموفق موعد تازه با منطقهٔ زمانی فعلی می‌سازد (S6).
27. هر `(userId, questionId)` حداکثر یک `CaseRewardClaim` و یک `XpEvent` با
    `reason=case_closed` دارد؛ `CaseRewardClaim` حتی با پرداخت صفر ساخته
    می‌شود و حق پاداش را برای همیشه مصرف می‌کند. `XpEvent` فقط وقتی
    `paidXp > 0` نوشته می‌شود و `XpEvent.sourceId = questionId` است. `paidXp`
    ذخیره‌شده در پرونده مبلغ واقعی پرداختی است (S6).
28. `CaseFileAnswer` با `(caseId, requestKey)` یکتاست و snapshot نتیجه را
    نگه می‌دارد؛ همان کلید با انتخاب متفاوت رد می‌شود و تکرار همان درخواست
    نتیجهٔ ذخیره‌شده را برمی‌گرداند بدون شاهد/XP دوم (S6).
29. `PetMistakeDay` برای هر `(userId, day)` حداکثر یک ردیف دارد و اولین انتخاب
    روز را فریز می‌کند؛ پاسخ فقط یک بار با شرط `answeredAt = null` ثبت می‌شود.
    این قابلیت هیچ XP، bond، مراقبت، استریک یا کوئستی تغییر نمی‌دهد و شاهد آن
    فقط با `source=PET_MISTAKE` و `eventKey=pet:{userId}:{localDay}` است (S6).
30. نتیجهٔ تسلط در `/cases` مشتق خالص `LearningEvidence` است و جدول/ستون
    جداگانه‌ای ندارد؛ پرچم‌های `FEATURE_*` فقط نمایش/جهش را خاموش می‌کنند و
    هیچ ردیفی را حذف نمی‌کنند (S6).
31. یادآور استریک (FR-38) به‌صورت پیش‌فرض خاموش است؛ ارسال فقط برای ردیف‌های
    `studyReminderEnabled=true` در ساعت محلی `studyReminderHour` و بیرون از
    ساعات آرام انجام می‌شود. `lastReminderSentOn` حداکثر یک ارسال در هر روز
    محلی را تضمین می‌کند و `reminderUnsubscribeToken` یکتا با خاموش‌شدن `null`
    می‌شود؛ این ستون‌ها هیچ XP/نمره/دسترسی‌ای را تغییر نمی‌دهند.
32. `CourseRating` برای هر `(userId, courseId)` حداکثر یک ردیف دارد و مقدار فقط
    عدد صحیح ۱ تا ۵ است؛ رأی دوباره همان ردیف را به‌روز می‌کند. میانگین و شمارش
    از همین ردیف‌ها مشتق‌اند و رأی هیچ `XpEvent`/استریک/دسترسی‌ای نمی‌سازد یا
    تغییر نمی‌دهد.
33. `ContentReport` برای هر `(reporterId, targetKey)` حداکثر یک ردیف دارد؛ هدف
    باید دوره یا درس `PUBLISHED` باشد و `lessonId` فقط برای `targetType=LESSON`
    پر می‌شود. گزارش تکراری یا هم‌زمان ردیف دوم نمی‌سازد و نام گزارش‌دهنده فقط
    در مسیر ادمین خوانده می‌شود.
34. هر گذار گزارش از `OPEN` به `RESOLVED`/`DISMISSED` فقط با نقش `ADMIN`، در
    تراکنش با شرط `status=OPEN` و همراه با ثبت `resolvedById`/`resolvedAt`/
    `resolutionNote` و یک `AuditLog` (`CONTENT_REPORT_RESOLVED` یا
    `CONTENT_REPORT_DISMISSED`) انجام می‌شود؛ گزارش بسته‌شده تغییرناپذیر است و
    این گذار XP/استریک/دسترسی را تغییر نمی‌دهد.
35. `PetMemory.eventKey` یکتاست و هر خاطره فقط با رویداد واقعی (انتخاب همراه،
    درس، کوئست، مرور، بستن پرونده یا مرحله) و با کلید یکتای همان منبع ساخته
    می‌شود؛ درج‌ها idempotent (`skipDuplicates`) و پس از commit مسیر اصلی
    best-effort هستند. `Pet.adoptedAt` و نام/گونه پس از انتخاب تغییر نمی‌کنند،
    `accessoryKey` فقط یکی از یادگاری‌های قفل‌گشایی‌شدهٔ مرحله یا `null` است و
    خاطره/یادگاری هیچ XP، دسترسی یا قفل محتوایی نمی‌سازد.

## ۶. استراتژی migration و seed

- هر تغییر schema → یک migration با نام تاریخ‌دار؛ هرگز ویرایش migration قدیمی.
- `prisma migrate deploy` در CI و محیط تازه؛ `migrate dev` فقط محلی.
- seed **idempotent** است: `upsert` دوره/درس/سؤال/گزینه با شناسهٔ ثابت؛ اجرای
  دوباره داده تکراری نمی‌سازد و تلاش‌های موجود را پاک نمی‌کند. فقط سؤال/گزینه‌ای
  که از seed حذف شده باشد پاک می‌شود (و در آن حالت پاسخ‌های وابسته هم آبشاری
  حذف می‌شوند؛ حذف محتوا باید آگاهانه باشد).
- دادهٔ نمونه: یک دورهٔ System Design + ۱۱ درس + ۴۲ سؤال (۲۱ در هر نسخه) + ۸
  سؤال تعیین سطح + ۱۴ اشتباه رایج پت + سه حساب دمو
  (`learner`/`teacher`/`admin`).
- `PetMistake`ها با شناسهٔ ثابت و `upsert` به‌همراه گزینه‌ها seed می‌شوند؛
  اجرای دوبارهٔ seed ردیف تکراری نمی‌سازد و پاسخ‌های `PetMistakeDay` را پاک
  نمی‌کند.
- رمز دیتابیس فقط در `.env` محلی؛ CI مقدار خودش را دارد.

## ۷. حریم خصوصی و نگهداشت

- `passwordHash` هرگز در پاسخ API یا لاگ نمی‌آید.
- `AiUsageLog` محتوای prompt/پاسخ را ذخیره نمی‌کند؛ فقط فراداده.
- `AiResponseCache.input` فقط حالت، عنوان درس، متن سؤال، پاسخ خود یادگیرنده و
  سطح است؛ ایمیل/نام/داده حساس در آن نیست و متن پاسخ درست در حالت راهنما
  اصلاً در prompt قرار نمی‌گیرد.
- `AuditLog.meta` نباید رمز یا کلید داشته باشد.
- `ContentReport` شامل شناسهٔ گزارش‌دهنده و متن آزاد گزارش است؛ فهرست آن فقط در
  `/admin/moderation` برای `ADMIN` خوانده می‌شود و در prompt هیچ provider AI
  فرستاده نمی‌شود. `CourseRating` فقط مقدار عددی و کلید کاربر/دوره دارد و
  میانگین/شمارش عمومی نمایش داده می‌شود.
- `Pet.name`، `Pet.species`، `Pet.accessoryKey` و `PetMemory` (عنوان/شرح تولیدشده
  از رویدادهای یادگیری خود کاربر) فقط در `/pet` و پاسخ‌های API صاحب حساب دیده
  می‌شوند و در prompt هیچ provider AI فرستاده نمی‌شوند؛ حذف حساب آن‌ها را آبشاری
  پاک می‌کند.
- زمان‌ها UTC؛ محاسبهٔ «روز» با منطقهٔ زمانی ثابت `Asia/Tehran` انجام می‌شود.
- حذف حساب کاربر: حذف آبشاری + پاک‌شدن cache لیدربورد.

## ۸. کارایی

| مسیر | ایندکس لازم |
|---|---|
| فهرست درس‌های دوره | `Lesson(courseId, order)` |
| سؤال‌های درس | `Question(lessonId, variant, order)` |
| تلاش‌های کاربر | `LessonAttempt(userId, lessonId)` |
| XP هفته | `XpEvent(userId, createdAt)` |
| مرور اخیر | `AttemptAnswer(attemptId)` + `LessonAttempt(userId, lessonId)` |
| کش AI | `AiQuizGeneration(lessonSlug)`, `(createdAt)`؛ `AiResponseCache(cacheKey)` + `(feature)` |
| مصرف AI | `AiUsageLog(userId, createdAt)` + `(feature, createdAt)` |
| بازخورد پاسخ کوتاه | `AttemptAnswer(attemptId)`؛ `AiResponseCache(cacheKey)` با `feature=short_answer_feedback` |
| لیدربورد | `XpEvent(userId, createdAt)` + `Friendship(pairKey)` |
| صف تأیید محتوا | `Course(status)` + `Course(authorId)` |
| پرونده‌های فعال/آماده | `CaseFile(userId, status, dueAt)` + `CaseFile(userId, createdAt)` |
| پاسخ‌های یک پرونده / replay | `CaseFileAnswer(caseId)` + یکتایی‌های `(caseId, stage, attempt)` و `(caseId, requestKey)` |
| حق جایزهٔ پرونده | `CaseRewardClaim(userId, questionId)` یکتا + `(userId, createdAt)` |
| شواهد و تسلط | `LearningEvidence(userId, lessonId, occurredAt)` + `(userId, kind, isCorrect)` + `eventKey` |
| اشتباه روزانهٔ پت | `PetMistakeDay(userId, day)` یکتا + `(userId, createdAt)`؛ `PetMistake(active, order)` |
| امتیاز دوره | `CourseRating(userId, courseId)` یکتا + `(courseId)` برای گروه‌بندی میانگین |
| گزارش محتوا و صف | `ContentReport(status, createdAt)` برای صف `OPEN` + `(reporterId, targetKey)` یکتا + `(courseId)`/`(lessonId)` |
| خاطره‌های همراه | `PetMemory(eventKey)` یکتا + `(userId, occurredAt)` |

## ۹. نقشهٔ مهاجرت از فاز ۰

| اسپرینت | تغییر |
|---|---|
| ۱ | `Question.acceptedAnswers`؛ `LessonAttempt.idempotencyKey` + یکتایی؛ `XpEvent.sourceId` + یکتایی — migration `20261209000000_sprint1_attempt_idempotency` |
| ۲ | `Question.variant` + `LessonAttempt.variant`؛ `StreakDay`؛ `PlacementQuestion/Option/Result`؛ `ReviewSession/Answer`؛ `AiQuizGeneration` — migrationهای `sprint2_*` |
| ۳ | `Badge`, `UserBadge` — migration `20261209150000_sprint3_badges`؛ `Quest` — migration `20261209160000_sprint3_quests`؛ `AiResponseCache` — migration `20261209170000_sprint3_tutor_cache`؛ `Course.status/authorId/review*` + `AuditLog` — migration `20261209180000_sprint3_authoring` (backfill `published=true` → `PUBLISHED`، سپس حذف `published`)؛ `Friendship` — migration `20261209190000_sprint3_friendship`؛ `AttemptAnswer.feedback` — migration `20261209200000_sprint3_short_answer_feedback` |
| ۴ | `AiUsageLog`, `User.aiBlockedAt/aiBlockReason`, `AuditAction` جدید — migration `20261210104535_sprint4_ai_usage`؛ `User.timeZone/avatar` + `UserSetting` — migration `20261210130000_sprint4_profile_settings`؛ `Pet`, `PetReaction` — migration `20261210140000_sprint4_pet`؛ `AiSetting` + `AI_SETTINGS_UPDATED` — migration `20261210124438_sprint4_ai_settings` |
| ۵ | `ResultShare` — migration `20261211140000_sprint5_result_share`؛ آواتار پیکسلی بدون تغییر schema (`20261213100000_pixel_avatars`) |
| ۶ | enumهای شاهد/پرونده/پت، `LearningEvidence`، `CaseFile`، `CaseFileAnswer`، `CaseRewardClaim`، `PetMistake`، `PetMistakeOption`، `PetMistakeDay` و ستون‌های اختیاری `Question.misconception/takeaway` — migration `20261219000000_sprint6_learning_evidence` (فقط افزودنی، بدون backfill) |
| ۶+ | `PasswordResetToken` — migration `20261222000000_password_reset`؛ `FriendInvite` — migration `20261222010000_friend_invites`؛ ستون‌های یادآور استریک روی `UserSetting` — migration `20261223000000_study_reminders` (فقط افزودنی، پیش‌فرض خاموش، بدون backfill)؛ `LeagueGroup`/`LeagueMembership` + enum `LeagueTier` — migration `20261223010000_weekly_leagues` (فقط افزودنی)؛ `ContentReport`/`CourseRating` + enumها و دو مقدار `AuditAction` — migration `20261223020000_content_feedback` (فقط افزودنی، بدون backfill)؛ هویت همراه (`Pet.name/adoptedAt/accessoryKey`) و `PetMemory` + enum `PetMemoryKind` — migration `20261223030000_companion_memories` (فقط افزودنی، پیش‌فرض نام برای ردیف‌های قدیمی) |
