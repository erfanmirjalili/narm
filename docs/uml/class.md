# نمودار کلاس — نارم

> نسخهٔ ۱٫۱ · اسپرینت ۲
> مدل دامنه + سرویس‌های منطقی. کلاس‌های پیاده‌شدهٔ Sprint 2 با
> `web/prisma/schema.prisma` هم‌خوان‌اند؛ کلاس‌های نشان/کوئست/دوستان/پت/لاگ
> (`S3+`) هنوز طراحی‌اند و در schema وجود ندارند.

```mermaid
classDiagram
  direction LR

  class User {
    +String id
    +String email
    +String name
    +String passwordHash
    +Role role
    +Int xp
    +Int level
    +Int currentStreak
    +Int longestStreak
    +Date lastActiveDay
    +DateTime createdAt
  }

  class Course {
    +String id
    +String slug
    +String title
    +String description
    +Boolean published
    +DateTime createdAt
    +DateTime updatedAt
  }

  class Lesson {
    +String id
    +String courseId
    +String slug
    +String title
    +String content
    +Int order
    +Int xpReward
  }

  class Question {
    +String id
    +String lessonId
    +QuestionType type
    +String prompt
    +String explanation
    +Int order
    +Int variant
    +String[] acceptedAnswers
  }

  class Option {
    +String id
    +String questionId
    +String text
    +Boolean isCorrect
    +Int order
  }

  class Enrollment {
    +String id
    +String userId
    +String courseId
    +DateTime createdAt
  }

  class LessonAttempt {
    +String id
    +String userId
    +String lessonId
    +String idempotencyKey
    +Int score
    +Int maxScore
    +DateTime completedAt
  }

  class AttemptAnswer {
    +String id
    +String attemptId
    +String questionId
    +String optionId
    +String textAnswer
    +Boolean isCorrect
  }

  class XpEvent {
    +String id
    +String userId
    +Int amount
    +String reason
    +String sourceId
    +DateTime createdAt
  }

  class StreakDay {
    +String id
    +String userId
    +Date day
    +Int lessonsCompleted
    +Int correctAnswers
    +Int totalAnswers
    +Boolean goalAwarded
    +DateTime createdAt
  }

  class Badge {
    +String id
    +String code
    +String title
    +String description
    +String rule
    +Int threshold
  }

  class UserBadge {
    +String userId
    +String badgeId
    +DateTime awardedAt
  }

  class Quest {
    +String id
    +String userId
    +Date day
    +String title
    +String topic
    +Int xpReward
    +QuestStatus status
    +DateTime expiresAt
  }

  class Friendship {
    +String id
    +String requesterId
    +String addresseeId
    +FriendStatus status
    +DateTime createdAt
  }

  class PlacementResult {
    +String id
    +String userId
    +PlacementStatus status
    +Int score
    +Int maxScore
    +String recommendedLessonId
    +Json answers
    +DateTime startedAt
    +DateTime completedAt
  }

  class PlacementQuestion {
    +String id
    +QuestionType type
    +String prompt
    +String explanation
    +Int difficulty
    +Int order
  }

  class PlacementOption {
    +String id
    +String questionId
    +String text
    +Boolean isCorrect
    +Int order
  }

  class ReviewSession {
    +String id
    +String userId
    +String idempotencyKey
    +Int score
    +Int maxScore
    +Int xpAwarded
    +DateTime createdAt
  }

  class ReviewAnswer {
    +String id
    +String sessionId
    +String questionId
    +String optionId
    +String textAnswer
    +Boolean isCorrect
  }

  class AiQuizGeneration {
    +String id
    +String cacheKey
    +String lessonSlug
    +String provider
    +String model
    +Json input
    +Json output
    +DateTime createdAt
  }

  class Pet {
    +String id
    +String userId
    +String name
    +DateTime adoptedAt
    +PetSpecies species
    +String accessoryKey
    +DateTime lastBubbleAt
    +String lastReactionCode
  }

  class PetMemory {
    +String id
    +String userId
    +String eventKey
    +PetMemoryKind kind
    +String title
    +String detail
    +DateTime occurredAt
  }

  class PetReaction {
    +String id
    +String code
    +PetSpecies species
    +PetStage stage
    +PetEvent event
    +String text
    +Int weight
  }

  class AiUsageLog {
    +String id
    +String userId
    +AiFeature feature
    +Int promptTokens
    +Int completionTokens
    +Decimal costUsd
    +String status
    +Int latencyMs
    +DateTime createdAt
  }

  class AuditLog {
    +String id
    +String actorId
    +String action
    +String targetType
    +String targetId
    +Json meta
    +DateTime createdAt
  }

  class XpEngine {
    +award(userId, reason, amount, sourceId) XpAward
    +levelFor(xp) int
    +xpIntoLevel(xp) int
    +dailyCapReached(userId, day) bool
  }

  class StreakEngine {
    +recordActivity(userId, at, timezone) StreakState
    +isAtRisk(userId, now) bool
  }

  class ScoringService {
    +score(attemptInput) AttemptResult
    +validateOneCorrectOption(question) bool
  }

  class QuestPlanner {
    +planForDay(userId, day) Quest[]
    +weakTopics(userId, days) TopicScore[]
  }

  class CompanionRules {
    +companionDailyGrowth(day) int
    +companionStageFor(growth) CompanionStage
    +companionPersonalityFor(facts) Personality
    +pickCompanionDailyWish(input) Wish
    +companionAbsenceFor(facts) Absence
    +unlockedAccessories(stage) string[]
  }

  class PetReactionEngine {
    +onEvent(event, pet, prefs) Bubble?
    +stageFor(growth) CompanionStage
    +personalityFor(facts) Personality
  }

  class LlmGateway {
    +complete(request) LlmResult
    -validateSchema(payload) T
    -cacheKey(request) string
    +checkBudget(userId, day) bool
  }

  class AnalyticsService {
    +completionRates(range) Metric[]
    +hardestQuestions(range) Metric[]
    +activeUsers(range) Metric[]
  }

  User "1" --> "*" Enrollment
  User "1" --> "*" LessonAttempt
  User "1" --> "*" XpEvent
  User "1" --> "*" Quest
  User "1" --> "*" UserBadge
  User "1" --> "1" Pet
  User "1" --> "*" PetMemory
  User "1" --> "*" AiUsageLog
  User "1" --> "*" StreakDay
  User "1" --> "0..1" PlacementResult
  User "1" --> "*" ReviewSession

  PlacementQuestion "1" --> "*" PlacementOption
  Lesson "1" --> "*" PlacementResult : recommendedLesson
  ReviewSession "1" --> "*" ReviewAnswer
  Question "1" --> "*" ReviewAnswer
  Option "1" --> "*" ReviewAnswer

  Course "1" --> "*" Lesson
  Course "1" --> "*" Enrollment
  Lesson "1" --> "*" Question
  Question "1" --> "*" Option
  Lesson "1" --> "*" LessonAttempt

  LessonAttempt "1" --> "*" AttemptAnswer
  Question "1" --> "*" AttemptAnswer
  Option "1" --> "*" AttemptAnswer

  Badge "1" --> "*" UserBadge
  Friendship --> User : requester
  Friendship --> User : addressee

  Pet "1" --> "*" PetReaction : uses templates
  Pet "1" --> "*" PetMemory : remembers

  XpEngine ..> XpEvent : creates
  XpEngine ..> User : updates
  StreakEngine ..> StreakDay : writes
  ScoringService ..> LessonAttempt : creates
  ScoringService ..> AttemptAnswer : creates
  QuestPlanner ..> Quest : creates
  PetReactionEngine ..> PetReaction : selects
  PetReactionEngine ..> CompanionRules : delegates
  LlmGateway ..> AiUsageLog : logs
  AnalyticsService ..> LessonAttempt : reads
```

## توضیح تصمیم‌های مدل

- **`XpEvent` به‌جای فقط یک عدد:** XP یک دفتر رویداد است. `User.xp` کش است و
  می‌تواند بازسازی شود؛ این کار ضدتقلب و قابل‌حسابرسی است.
- **`ScoringService` در دامنه، نه در route:** نمره‌دهی خالص و تست‌پذیر است و
  کلید پاسخ هرگز از لایهٔ داده بیرون نمی‌رود.
- **`LlmGateway` تنها دروازه:** هیچ سرویسی مستقیماً به SDK پرووایدر وابسته نیست؛
  تعویض Mock/واقعی فقط env است.
- **`PetReaction` داده‌محور:** متن‌ها در دیتابیس‌اند تا افزودن واکنش نیاز به deploy نداشته باشد.
- **`Pet` و `PetMemory` (ADR-051):** هویت یک‌باره، رشد/شخصیت/آرزو/یادگاری مشتق و خاطره‌های idempotent؛ `Pet` ستون مرحله یا امتیاز مراقبت ندارد و خاطره‌ها فقط خط زمانی‌اند (بدون XP/قفل).
- **`AiUsageLog` و `AuditLog` جدا:** یکی برای هزینه/کارایی، دیگری برای پاسخگویی اقدامات مدیریتی.
- **کلاس‌های `S3+`:** `Badge`/`UserBadge`/`Quest`/`Friendship`/`Pet`/`PetMemory`/`PetReaction`/
  `AiUsageLog`/`AuditLog` اکنون در schema هستند؛ این نمودار تصویر طراحی جاری است و
  پیاده‌سازی Sprint ۶ با migrationهای تاریخ‌دار آمده است.
- **قیدهای یکتا:** `Enrollment(userId, courseId)`، `UserBadge(userId, badgeId)`،
  `Quest(userId, day, code)`، `LessonAttempt(userId, idempotencyKey)`،
  `PlacementResult(userId)`، `ReviewSession(userId, idempotencyKey)`،
  `ReviewAnswer(sessionId, questionId)` و `AiQuizGeneration(cacheKey)` از تکرار
  جلوگیری می‌کنند.
