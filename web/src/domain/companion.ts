/**
 * Companion that remembers — pure, deterministic companion rules.
 *
 * The companion grows from persisted learning events with a hard per-day cap,
 * develops a study-habit personality, remembers shared moments and offers one
 * small daily wish. Nothing here grants XP, gates content or punishes absence:
 * it is a narrative layer on top of the existing learning rules.
 */

import {
  hashSeed,
  type PetMood,
  type PetSpecies,
  type PetStage,
} from "@/domain/pet";

export const COMPANION_STAGES = ["BABY", "SMALL", "TEEN", "ADULT"] as const;
export type CompanionStage = (typeof COMPANION_STAGES)[number];

export const COMPANION_STAGE_META: Record<
  CompanionStage,
  { label: string; minGrowth: number; note: string }
> = {
  BABY: {
    label: "تازه‌به‌دنیا",
    minGrowth: 0,
    note: "تازه با هم آشنا شده‌اید؛ هر قدم کوچک شروع یک خاطره است.",
  },
  SMALL: {
    label: "کوچک",
    minGrowth: 30,
    note: "با درس‌ها و روزهای یادگیری کنار تو بزرگ‌تر شده است.",
  },
  TEEN: {
    label: "نوجوان",
    minGrowth: 90,
    note: "عادت‌های مطالعه‌ات را می‌شناسد و با آن‌ها شکل گرفته است.",
  },
  ADULT: {
    label: "همراه بالغ",
    minGrowth: 200,
    note: "همراهی است که مسیر یادگیری‌ات را از نزدیک به یاد دارد.",
  },
};

/**
 * Growth points from real learning events. Each day's inputs are clamped
 * before summing so repeating a lesson or clicking can never farm growth, and
 * the whole day is capped at `dailyCap`.
 */
export const COMPANION_GROWTH = {
  lesson: 10,
  lessonDailyCap: 2,
  quest: 6,
  questDailyCap: 3,
  closedCase: 12,
  closedCaseDailyCap: 2,
  learningDay: 4,
  dailyCap: 30,
} as const;

export type CompanionGrowthDayInput = {
  lessons: number;
  quests: number;
  closedCases: number;
  /** True when at least one persisted activity row exists for that local day. */
  learningDay: boolean;
};

function safeCount(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
}

function cappedCount(value: number, cap: number): number {
  return Math.min(cap, safeCount(value));
}

/** Points earned for one local day before the daily cap is applied. */
export function companionDayRawGrowth(input: CompanionGrowthDayInput): number {
  const lessons = cappedCount(input.lessons, COMPANION_GROWTH.lessonDailyCap);
  const quests = cappedCount(input.quests, COMPANION_GROWTH.questDailyCap);
  const closedCases = cappedCount(
    input.closedCases,
    COMPANION_GROWTH.closedCaseDailyCap,
  );
  return (
    lessons * COMPANION_GROWTH.lesson +
    quests * COMPANION_GROWTH.quest +
    closedCases * COMPANION_GROWTH.closedCase +
    (input.learningDay ? COMPANION_GROWTH.learningDay : 0)
  );
}

/** Capped growth points for one local day. */
export function companionDailyGrowth(input: CompanionGrowthDayInput): number {
  return Math.min(
    COMPANION_GROWTH.dailyCap,
    Math.max(0, Math.trunc(companionDayRawGrowth(input))),
  );
}

/** Sum of capped daily growth over the given local days. */
export function companionGrowthFor(
  days: readonly CompanionGrowthDayInput[],
): number {
  return days.reduce((sum, day) => sum + companionDailyGrowth(day), 0);
}

export function companionStageFor(growthScore: number): CompanionStage {
  const score = Math.max(0, Number.isFinite(growthScore) ? Math.trunc(growthScore) : 0);
  let stage: CompanionStage = "BABY";
  for (const candidate of COMPANION_STAGES) {
    if (score >= COMPANION_STAGE_META[candidate].minGrowth) stage = candidate;
  }
  return stage;
}

export type CompanionStageProgress = {
  stage: CompanionStage;
  nextStage: CompanionStage | null;
  /** Growth still needed for the next stage; 0 at the top stage. */
  remaining: number;
  /** 0–100 progress inside the current stage. */
  percent: number;
};

export function companionStageProgressFor(
  growthScore: number,
): CompanionStageProgress {
  const score = Math.max(0, Number.isFinite(growthScore) ? Math.trunc(growthScore) : 0);
  const stage = companionStageFor(score);
  const index = COMPANION_STAGES.indexOf(stage);
  const nextStage = COMPANION_STAGES[index + 1] ?? null;

  if (!nextStage) {
    return { stage, nextStage: null, remaining: 0, percent: 100 };
  }

  const current = COMPANION_STAGE_META[stage].minGrowth;
  const next = COMPANION_STAGE_META[nextStage].minGrowth;
  const span = Math.max(1, next - current);
  return {
    stage,
    nextStage,
    remaining: Math.max(0, next - score),
    percent: Math.min(100, Math.round(((score - current) / span) * 100)),
  };
}

/** True when a legacy stored stage is one of the four active companion stages. */
export function isCompanionStage(stage: unknown): stage is CompanionStage {
  return (
    typeof stage === "string" &&
    (COMPANION_STAGES as readonly string[]).includes(stage)
  );
}

// ---------------------------------------------------------------------------
// Adoption identity
// ---------------------------------------------------------------------------

export const PET_NAME_MIN = 2;
export const PET_NAME_MAX = 20;

const NAME_ALLOWED =
  /^[A-Za-z0-9\u00C0-\u024F\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u200c\s'’\-]+$/;
const NAME_HAS_LETTER =
  /[A-Za-z\u00C0-\u024F\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;

/** Collapses whitespace and trims the companion name without touching ZWNJ. */
export function normalizePetName(raw: string): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .replace(/\s+/g, " ");
}

export function isValidPetName(raw: string): boolean {
  const name = normalizePetName(raw);
  if (name.length < PET_NAME_MIN || name.length > PET_NAME_MAX) return false;
  if (!NAME_ALLOWED.test(name)) return false;
  return NAME_HAS_LETTER.test(name);
}

// ---------------------------------------------------------------------------
// Study-driven personality
// ---------------------------------------------------------------------------

export const COMPANION_PERSONALITIES = [
  "steady",
  "curious",
  "brave",
  "adventurous",
] as const;
export type CompanionPersonality = (typeof COMPANION_PERSONALITIES)[number];

export const COMPANION_PERSONALITY_META: Record<
  CompanionPersonality,
  { label: string; glyph: string; trait: string; description: string }
> = {
  steady: {
    label: "آرام و پیوسته",
    glyph: "🌿",
    trait: "پیوستگی",
    description:
      "از روزهای منظم و قدم‌های کوچک هر روز خوشش می‌آید؛ عجله لازم نیست.",
  },
  curious: {
    label: "کنجکاو",
    glyph: "🔍",
    trait: "کاوش و مرور",
    description:
      "دوست دارد سراغ درس‌های تازه و مرورهای کوتاه برود و چیزها را دوباره ببیند.",
  },
  brave: {
    label: "دلیر",
    glyph: "🛠️",
    trait: "روبه‌روشدن با اشتباه",
    description:
      "از بستن پروندهٔ اشتباه‌ها و یاد گرفتن از آن‌ها انرژی می‌گیرد؛ اشتباه بخشی از مسیر است.",
  },
  adventurous: {
    label: "ماجراجو",
    glyph: "🧭",
    trait: "تنوع و جلو رفتن",
    description:
      "با درس‌ها و کوئست‌های تازه زنده می‌شود و دوست دارد مدام قدم بعدی را ببیند.",
  },
};

export type CompanionPersonalityFacts = {
  activeDays: number;
  currentStreak: number;
  completedLessons: number;
  completedQuests: number;
  closedCases: number;
  reviewSessions: number;
  distinctLessons: number;
};

/**
 * Picks one personality branch purely from persisted study habits.
 * Ties keep the earlier branch in `COMPANION_PERSONALITIES` order, so the
 * result is always deterministic. No activity means the gentle default.
 */
export function companionPersonalityFor(
  facts: CompanionPersonalityFacts,
): CompanionPersonality {
  const scores: Record<CompanionPersonality, number> = {
    steady: safeCount(facts.activeDays) * 2 + safeCount(facts.currentStreak),
    curious:
      safeCount(facts.reviewSessions) * 3 + safeCount(facts.distinctLessons),
    brave: safeCount(facts.closedCases) * 4,
    adventurous:
      safeCount(facts.completedLessons) + safeCount(facts.completedQuests) * 2,
  };

  let best: CompanionPersonality = COMPANION_PERSONALITIES[0];
  for (const key of COMPANION_PERSONALITIES) {
    if (scores[key] > scores[best]) best = key;
  }
  return best;
}

// ---------------------------------------------------------------------------
// One small daily wish derived from existing lesson/review/quest data
// ---------------------------------------------------------------------------

export const COMPANION_WISH_KINDS = [
  "review",
  "quest",
  "weak_lesson",
  "lesson",
  "rest",
] as const;
export type CompanionWishKind = (typeof COMPANION_WISH_KINDS)[number];

export type CompanionWish = {
  kind: CompanionWishKind;
  glyph: string;
  title: string;
  detail: string;
  href: string | null;
};

export type CompanionWishInput = {
  dueReviews: number;
  pendingQuests: readonly { title: string; href: string }[];
  weakLesson: { title: string; href: string } | null;
  lessonsToday: number;
  /** Stable per learner/day seed, so one day always yields the same wish. */
  seed: string;
};

/**
 * Chooses one gentle, optional wish for the day. Review beats quest, then a
 * weak lesson, then a fresh lesson when nothing was studied yet; otherwise the
 * wish simply invites the learner to enjoy what they already did.
 */
export function pickCompanionDailyWish(
  input: CompanionWishInput,
): CompanionWish {
  if (safeCount(input.dueReviews) > 0) {
    return {
      kind: "review",
      glyph: "🔁",
      title: "یک مرور کوتاه با هم",
      detail: `${formatCount(safeCount(input.dueReviews))} سؤال برای مرور آماده است؛ اگر حوصله داشتی چند دقیقه‌ای مرور کنیم.`,
      href: "/review",
    };
  }

  const quests = input.pendingQuests.filter(
    (quest) => quest.title.trim().length > 0,
  );
  if (quests.length > 0) {
    const index = hashSeed(`${input.seed}:quest`) % quests.length;
    const quest = quests[index]!;
    return {
      kind: "quest",
      glyph: "✨",
      title: "یک قدم کوچک از کوئست امروز",
      detail: `«${quest.title}» روی میز است؛ لازم نیست همه‌اش را یک‌جا انجام دهی، یک قدم کوچک هم خوب است.`,
      href: quest.href || "/dashboard",
    };
  }

  if (input.weakLesson && input.weakLesson.title.trim().length > 0) {
    return {
      kind: "weak_lesson",
      glyph: "📘",
      title: "یک نگاه به درس سخت",
      detail: `«${input.weakLesson.title}» کمی لنگ می‌زند؛ اگر دوست داشتیم یک بار دیگر با هم مرورش کنیم.`,
      href: input.weakLesson.href,
    };
  }

  if (safeCount(input.lessonsToday) === 0) {
    return {
      kind: "lesson",
      glyph: "🌱",
      title: "یک درس تازه را شروع کنیم؟",
      detail:
        "امروز هنوز درسی شروع نکرده‌ای؛ یک درس کوتاه می‌تواند روز خوبی بسازد. انتخاب با خودت است.",
      href: "/courses",
    };
  }

  return {
    kind: "rest",
    glyph: "☕",
    title: "به امروزت افتخار کن",
    detail:
      "امروز یاد گرفتی؛ می‌توانی همین‌جا استراحت کنی یا اگر دوست داشتی سراغ یک مرور کوتاه بروی.",
    href: "/dashboard",
  };
}

function formatCount(value: number): string {
  return String(Math.max(0, Math.trunc(value))).replace(
    /\d/g,
    (digit) => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)] ?? digit,
  );
}

// ---------------------------------------------------------------------------
// Shared scrapbook memories
// ---------------------------------------------------------------------------

export const COMPANION_MEMORY_KINDS = [
  "ADOPTION",
  "LESSON",
  "QUEST",
  "REVIEW",
  "CASE_CLOSED",
  "STAGE",
] as const;
export type CompanionMemoryKind = (typeof COMPANION_MEMORY_KINDS)[number];

export type CompanionMemory = {
  id: string;
  kind: CompanionMemoryKind;
  title: string;
  detail: string;
  /** ISO instant; the UI formats it in the learner's own timezone. */
  occurredAt: string;
  dateLabel: string;
};

export const COMPANION_MEMORY_META: Record<
  CompanionMemoryKind,
  { label: string; glyph: string }
> = {
  ADOPTION: { label: "آشنایی", glyph: "🌱" },
  LESSON: { label: "درس", glyph: "📘" },
  QUEST: { label: "کوئست", glyph: "✨" },
  REVIEW: { label: "مرور", glyph: "🔁" },
  CASE_CLOSED: { label: "پروندهٔ اشتباه", glyph: "🛠️" },
  STAGE: { label: "رشد", glyph: "🌟" },
};

export const COMPANION_MEMORY_LIMIT = 20;

/** Newest first; ties break by id so the timeline is stable across renders. */
export function sortCompanionMemories<T extends { occurredAt: string; id: string }>(
  memories: readonly T[],
): T[] {
  return [...memories].sort((a, b) => {
    if (a.occurredAt === b.occurredAt) return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
    return a.occurredAt < b.occurredAt ? 1 : -1;
  });
}

export function recentCompanionMemories<T extends { occurredAt: string; id: string }>(
  memories: readonly T[],
  limit: number = COMPANION_MEMORY_LIMIT,
): T[] {
  return sortCompanionMemories(memories).slice(
    0,
    Math.max(0, Math.trunc(limit)),
  );
}

// ---------------------------------------------------------------------------
// Optional milestone keepsakes (accessories / room items)
// ---------------------------------------------------------------------------

export const COMPANION_ACCESSORIES = [
  {
    key: "bookmark",
    label: "نشان کتاب",
    glyph: "🔖",
    unlockStage: "SMALL",
    description: "یادگاری اولین قدم‌های رشد؛ کنار دفترچه‌ات جا دارد.",
  },
  {
    key: "scarf",
    label: "شال‌گردن",
    glyph: "🧣",
    unlockStage: "TEEN",
    description: "برای روزهای طولانی مطالعه و شب‌های خنک اتاق پت.",
  },
  {
    key: "lamp",
    label: "چراغ مطالعه",
    glyph: "🪔",
    unlockStage: "ADULT",
    description: "گوشهٔ دنج اتاق را روشن می‌کند؛ فقط یک یادگاری نمایشی است.",
  },
] as const;

export type CompanionAccessory = (typeof COMPANION_ACCESSORIES)[number];
export type CompanionAccessoryKey = CompanionAccessory["key"];

export const COMPANION_ACCESSORY_KEYS = COMPANION_ACCESSORIES.map(
  (item) => item.key,
) as CompanionAccessoryKey[];

export function companionAccessoryFor(
  key: string | null | undefined,
): CompanionAccessory | null {
  if (!key) return null;
  return (
    COMPANION_ACCESSORIES.find((item) => item.key === key) ?? null
  );
}

export function isCompanionAccessoryKey(
  value: unknown,
): value is CompanionAccessoryKey {
  return (
    typeof value === "string" &&
    COMPANION_ACCESSORIES.some((item) => item.key === value)
  );
}

function stageIndex(stage: CompanionStage): number {
  return COMPANION_STAGES.indexOf(stage);
}

export function isCompanionAccessoryUnlocked(
  key: CompanionAccessoryKey,
  stage: CompanionStage,
): boolean {
  const accessory = companionAccessoryFor(key);
  if (!accessory) return false;
  return stageIndex(stage) >= stageIndex(accessory.unlockStage);
}

export function unlockedCompanionAccessories(
  stage: CompanionStage,
): CompanionAccessoryKey[] {
  return COMPANION_ACCESSORIES.filter((item) =>
    isCompanionAccessoryUnlocked(item.key, stage),
  ).map((item) => item.key);
}

// ---------------------------------------------------------------------------
// Gentle absence handling
// ---------------------------------------------------------------------------

export const COMPANION_REST_AFTER_DAYS = 3;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type CompanionAbsence = {
  /** Whole local days since the last activity; 0 when none or unknown. */
  daysAway: number;
  /** True after a few quiet days: the companion naps, never decays or sulks. */
  resting: boolean;
  note: string;
  /** Warm one-line greeting shown when the learner returns. */
  greeting: string;
};

function localDayKeySafe(now: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const part = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((item) => item.type === type)?.value ?? "";
    return `${part("year")}-${part("month")}-${part("day")}`;
  } catch {
    return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}-${String(now.getUTCDate()).padStart(2, "0")}`;
  }
}

export function companionAbsenceFor(
  lastActiveDay: Date | string | null | undefined,
  now: Date,
  timeZone: string,
): CompanionAbsence {
  let daysAway = 0;
  if (lastActiveDay) {
    const raw =
      typeof lastActiveDay === "string"
        ? lastActiveDay.slice(0, 10)
        : lastActiveDay.toISOString().slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      const diff =
        (Date.parse(`${localDayKeySafe(now, timeZone)}T00:00:00Z`) -
          Date.parse(`${raw}T00:00:00Z`)) /
        MS_PER_DAY;
      if (Number.isFinite(diff) && diff > 0) daysAway = Math.trunc(diff);
    }
  }

  if (daysAway >= COMPANION_REST_AFTER_DAYS) {
    return {
      daysAway,
      resting: true,
      note: `${formatCount(daysAway)} روز بود سر نزدی؛ پت در گوشهٔ دنج اتاق استراحت می‌کند و چیزی از یاد نبرده. هیچ عجله‌ای نیست و هر وقت برگردی با گرمی سلام می‌کند.`,
      greeting: "خوش برگشتی! همین‌که برگشتی، اتاق دوباره گرم شد.",
    };
  }

  if (daysAway > 0) {
    return {
      daysAway,
      resting: false,
      note: `${formatCount(daysAway)} روز بود ندیدمت؛ پت سرحال است و خاطره‌هایتان سر جایشان‌اند.`,
      greeting: "خوش برگشتی! دلم برای وقت‌گذرانی با تو تنگ شده بود.",
    };
  }

  return {
    daysAway: 0,
    resting: false,
    note: "امروز هم کنار هم هستید؛ هر وقت خواستی سر بزن.",
    greeting: "سلام! آماده‌ام یک خاطرهٔ تازه بسازیم.",
  };
}

// ---------------------------------------------------------------------------
// Quiz-completion celebration (deterministic, presentational only)
// ---------------------------------------------------------------------------

export type CompanionCelebration = {
  title: string;
  message: string;
  /** True for a perfect score; picks the extra-excited character pose. */
  perfect: boolean;
};

/**
 * Short congratulatory copy for the quiz result overlay. Purely derived from
 * the companion name and the submitted score, never random, never persisted.
 */
export function companionCelebrationFor(input: {
  name: string;
  score: number;
  maxScore: number;
}): CompanionCelebration {
  const normalizedName = normalizePetName(input.name);
  const name = isValidPetName(normalizedName) ? normalizedName : "همراه";
  const maxScore = Math.max(0, Math.trunc(Number(input.maxScore) || 0));
  const score = Math.min(
    maxScore,
    Math.max(0, Math.trunc(Number(input.score) || 0)),
  );
  const percent = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;

  if (maxScore > 0 && score >= maxScore) {
    return {
      title: "آفرین، عالی بود!",
      message: `${name} از دیدن این نتیجه ذوق کرده!`,
      perfect: true,
    };
  }
  if (percent >= 60) {
    return {
      title: "آفرین!",
      message: `${name} بهت افتخار می‌کنه و منتظر قدم بعدی‌ست.`,
      perfect: false,
    };
  }
  return {
    title: "خوب ادامه دادی!",
    message: `${name} کنارت بود؛ قدم بعدی رو با هم برمی‌داریم.`,
    perfect: false,
  };
}

// ---------------------------------------------------------------------------
// View shape shared by the server service and the client studio
// ---------------------------------------------------------------------------

export type CompanionStats = {
  activeDays: number;
  lessons: number;
  quests: number;
  closedCases: number;
  reviews: number;
  distinctLessons: number;
};

export type CompanionAccessoryView = CompanionAccessory & {
  unlocked: boolean;
  equipped: boolean;
};

export type CompanionView = {
  adopted: boolean;
  name: string | null;
  species: PetSpecies;
  stage: CompanionStage;
  nextStage: CompanionStage | null;
  growthScore: number;
  remaining: number;
  percent: number;
  todayGrowth: number;
  dailyCap: number;
  /** Presentation-only mood from time of day, streak and today's activity. */
  mood: PetMood;
  /** XP the next first lesson of the day may pay for this stage (0..5). */
  bondXp: number;
  muted: boolean;
  soundEnabled: boolean;
  quiet: boolean;
  bubbleSuppressed: boolean;
  personality: {
    key: CompanionPersonality;
    label: string;
    glyph: string;
    trait: string;
    description: string;
  };
  dailyWish: CompanionWish | null;
  memories: CompanionMemory[];
  accessories: CompanionAccessoryView[];
  equippedAccessory: CompanionAccessoryKey | null;
  absence: CompanionAbsence;
  stats: CompanionStats;
};

/** Alias kept for existing consumers that name the view `PetView`. */
export type PetView = CompanionView;

/** A valid current stage is always one of the four companion stages. */
export type CompanionStoredStage = PetStage;
export type CompanionSpecies = PetSpecies;

// ---------------------------------------------------------------------------
// Memory drafts written by learning pipelines (copy lives here so it is pure)
// ---------------------------------------------------------------------------

export type CompanionMemoryDraft = {
  eventKey: string;
  kind: CompanionMemoryKind;
  title: string;
  detail: string;
  occurredAt: Date;
};

export function companionAdoptionMemory(input: {
  userId: string;
  name: string;
  speciesLabel: string;
  occurredAt: Date;
}): CompanionMemoryDraft {
  return {
    eventKey: `adoption:${input.userId}`,
    kind: "ADOPTION",
    title: `با «${input.name}» آشنا شدیم`,
    detail: `امروز اولین روز همراهی شماست؛ ${input.name} (${input.speciesLabel}) از این لحظه خاطره‌های یادگیری‌ات را با تو نگه می‌دارد.`,
    occurredAt: input.occurredAt,
  };
}

export function companionLessonMemory(input: {
  userId: string;
  attemptId: string;
  lessonTitle: string;
  score: number;
  maxScore: number;
  occurredAt: Date;
}): CompanionMemoryDraft {
  return {
    eventKey: `lesson:${input.attemptId}`,
    kind: "LESSON",
    title: `درس «${input.lessonTitle}» تمام شد`,
    detail: `امروز «${input.lessonTitle}» را با هم تمام کردیم؛ ${formatCount(Math.max(0, input.score))} از ${formatCount(Math.max(0, input.maxScore))} درست. این خاطره در دفترچهٔ ما ماند.`,
    occurredAt: input.occurredAt,
  };
}

export function companionQuestMemory(input: {
  questId: string;
  title: string;
  occurredAt: Date;
}): CompanionMemoryDraft {
  return {
    eventKey: `quest:${input.questId}`,
    kind: "QUEST",
    title: "یک کوئست امروز کامل شد",
    detail: `«${input.title}» را به سرانجام رساندی؛ قدم کوچک امروز هم بخشی از خاطره‌های ما شد.`,
    occurredAt: input.occurredAt,
  };
}

export function companionReviewMemory(input: {
  reviewSessionId: string;
  correct: number;
  total: number;
  occurredAt: Date;
}): CompanionMemoryDraft {
  return {
    eventKey: `review:${input.reviewSessionId}`,
    kind: "REVIEW",
    title: "یک دور مرور با هم انجام دادیم",
    detail: `سراغ اشتباه‌های قدیمی رفتیم؛ ${formatCount(Math.max(0, input.correct))} از ${formatCount(Math.max(0, input.total))} درست شد. مرور دوباره هم بخشی از یادگیری است.`,
    occurredAt: input.occurredAt,
  };
}

export function companionCaseClosedMemory(input: {
  caseId: string;
  prompt: string;
  occurredAt: Date;
}): CompanionMemoryDraft {
  const prompt = input.prompt.trim();
  const shortPrompt =
    prompt.length > 70 ? `${prompt.slice(0, 70).trimEnd()}…` : prompt;
  return {
    eventKey: `case:${input.caseId}`,
    kind: "CASE_CLOSED",
    title: "یک پروندهٔ اشتباه بسته شد",
    detail: shortPrompt
      ? `پروندهٔ «${shortPrompt}» را با موفقیت بستی؛ اشتباه‌های بسته‌شده هم حالا بخشی از تجربهٔ ما هستند.`
      : "یک پروندهٔ اشتباه را با موفقیت بستی؛ اشتباه‌های بسته‌شده هم حالا بخشی از تجربهٔ ما هستند.",
    occurredAt: input.occurredAt,
  };
}

export function companionStageMemory(input: {
  userId: string;
  stage: CompanionStage;
  occurredAt: Date;
}): CompanionMemoryDraft {
  const meta = COMPANION_STAGE_META[input.stage];
  return {
    eventKey: `stage:${input.userId}:${input.stage}`,
    kind: "STAGE",
    title: `${meta.label} شدی!`,
    detail: `${meta.note} این مرحله از رشد با درس‌ها و روزهای واقعی یادگیری به دست آمده است.`,
    occurredAt: input.occurredAt,
  };
}
