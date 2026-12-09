# نمودار کلاس — نارم

> نسخهٔ ۱٫۰ · اسپرینت ۱
> مدل دامنه + سرویس‌های منطقی. فیلدهای زیرمجموعهٔ «S2+» هنوز در schema پیاده نشده‌اند
> و صرفاً هدف طراحی‌اند؛ بقیه با `web/prisma/schema.prisma` هم‌خوان‌اند.

```mermaid
classDiagram
  direction LR

  class User {
    +String id
    +String email
    +String passwordHash
    +Role role
    +String displayName
    +String timezone
    +Int xp
    +Int level
    +Int streakCount
    +Date lastActiveDay
    +Boolean petMuted
    +DateTime createdAt
  }

  class Course {
    +String id
    +String slug
    +String title
    +String description
    +Boolean published
    +String authorId
    +ContentStatus status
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
    +String source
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
    +String userId
    +Date day
    +String timezone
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
    +String courseId
    +Int level
    +Int score
    +DateTime createdAt
  }

  class Pet {
    +String id
    +String userId
    +PetSpecies species
    +Int carePoints
    +PetStage stage
    +DateTime lastReactionAt
  }

  class PetReaction {
    +String id
    +String species
    +PetStage stage
    +String event
    +String template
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

  class PetReactionEngine {
    +onEvent(event, pet, prefs) Bubble?
    +stageFor(carePoints) PetStage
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
  User "1" --> "*" AiUsageLog
  User "1" --> "*" StreakDay
  User "1" --> "*" PlacementResult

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
  Course --> User : author

  XpEngine ..> XpEvent : creates
  XpEngine ..> User : updates
  StreakEngine ..> StreakDay : writes
  ScoringService ..> LessonAttempt : creates
  ScoringService ..> AttemptAnswer : creates
  QuestPlanner ..> Quest : creates
  PetReactionEngine ..> PetReaction : selects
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
- **`AiUsageLog` و `AuditLog` جدا:** یکی برای هزینه/کارایی، دیگری برای پاسخگویی اقدامات مدیریتی.
- **قیدهای یکتا:** `Enrollment(userId, courseId)`، `UserBadge(userId, badgeId)`،
  `Quest(userId, day, code)` و `LessonAttempt(userId, idempotencyKey)` از تکرار جلوگیری می‌کنند.
