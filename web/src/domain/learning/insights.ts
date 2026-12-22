import { formatFaNumber } from "@/domain/format";

/**
 * Learning-pattern insights (Package C2).
 *
 * Deterministic, read-only patterns derived from persisted quiz answers inside
 * a rolling window. Cards only appear when enough answers exist to say
 * something factual; nothing here labels the learner, changes XP/streaks or
 * locks content.
 */

export const INSIGHT_WINDOW_DAYS = 30;
export const INSIGHT_MIN_ANSWERS = 8;
export const INSIGHT_TYPE_MIN_ANSWERS = 3;
export const INSIGHT_LESSON_MIN_ANSWERS = 3;
export const INSIGHT_RHYTHM_MIN_ANSWERS = 3;
export const INSIGHT_TREND_DELTA = 10;

export const INSIGHTS_CAVEAT =
  "این بینش‌ها فقط از پاسخ‌های ثبت‌شدهٔ تو ساخته شده‌اند؛ مشورتی‌اند و نمره، XP، استریک یا دسترسی را تغییر نمی‌دهند.";

export type InsightQuestionType =
  | "SINGLE_CHOICE"
  | "TRUE_FALSE"
  | "FILL_BLANK"
  | "SHORT_TEXT";

export const INSIGHT_QUESTION_TYPE_LABEL: Record<InsightQuestionType, string> = {
  SINGLE_CHOICE: "چهارگزینه‌ای",
  TRUE_FALSE: "درست/غلط",
  FILL_BLANK: "جای خالی",
  SHORT_TEXT: "پاسخ کوتاه",
};

export type InsightAnswerRow = {
  attemptId: string;
  lessonId: string;
  lessonTitle: string;
  questionId: string;
  questionType: InsightQuestionType;
  isCorrect: boolean;
  confidence: number | null;
  answeredAt: Date;
};

export type InsightTone = "positive" | "attention" | "neutral";

export type LearningInsight = {
  key:
    | "rhythm"
    | "question-types"
    | "trend"
    | "focus-lesson"
    | "repeated-mistakes";
  title: string;
  body: string;
  metric: string;
  tone: InsightTone;
  /** False when there is not enough evidence for this card yet. */
  ready: boolean;
};

export type InsightOverview = {
  answers: number;
  accuracy: number;
  activeDays: number;
  windowDays: number;
  minAnswers: number;
};

export type LearningInsights = {
  overview: InsightOverview;
  insights: LearningInsight[];
  readyCount: number;
  caveat: string;
};

type BuildInsightOptions = {
  now?: Date;
  timeZone?: string;
  windowDays?: number;
  minAnswers?: number;
};

const DAY_MS = 24 * 60 * 60 * 1000;

type RhythmBucket = {
  key: "morning" | "afternoon" | "evening" | "night";
  label: string;
  answers: number;
  correct: number;
};

const RHYTHM_LABELS: Record<RhythmBucket["key"], string> = {
  morning: "صبح (۵ تا ۱۲)",
  afternoon: "بعدازظهر (۱۲ تا ۱۷)",
  evening: "عصر (۱۷ تا ۲۱)",
  night: "شب (۲۱ تا ۵)",
};

function faPercent(value: number): string {
  return `${formatFaNumber(value)}٪`;
}

function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

function localDayKey(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function localHour(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const raw = Number.parseInt(
    parts.find((part) => part.type === "hour")?.value ?? "0",
    10,
  );
  if (!Number.isFinite(raw)) return 0;
  return raw === 24 ? 0 : raw;
}

function rhythmKeyFor(hour: number): RhythmBucket["key"] {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}

function buildRhythm(
  rows: readonly InsightAnswerRow[],
  timeZone: string,
): LearningInsight {
  const buckets: RhythmBucket[] = (
    ["morning", "afternoon", "evening", "night"] as const
  ).map((key) => ({
    key,
    label: RHYTHM_LABELS[key],
    answers: 0,
    correct: 0,
  }));
  const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));

  for (const row of rows) {
    const bucket = byKey.get(rhythmKeyFor(localHour(row.answeredAt, timeZone)))!;
    bucket.answers += 1;
    if (row.isCorrect) bucket.correct += 1;
  }

  const qualified = buckets.filter(
    (bucket) => bucket.answers >= INSIGHT_RHYTHM_MIN_ANSWERS,
  );
  if (qualified.length === 0) {
    return {
      key: "rhythm",
      title: "ریتم پاسخ‌دهی",
      body: `برای دیدن ریتم، دست‌کم ${formatFaNumber(INSIGHT_RHYTHM_MIN_ANSWERS)} پاسخ در یک بازهٔ ساعتی لازم است.`,
      metric: "نمونهٔ کم",
      tone: "neutral",
      ready: false,
    };
  }

  const top = [...qualified].sort((a, b) => {
    if (b.answers !== a.answers) return b.answers - a.answers;
    const accA = percent(a.correct, a.answers);
    const accB = percent(b.correct, b.answers);
    return accB - accA;
  })[0]!;
  const overall = percent(
    rows.filter((row) => row.isCorrect).length,
    rows.length,
  );
  const accuracy = percent(top.correct, top.answers);
  const delta = accuracy - overall;
  const tone: InsightTone =
    delta >= 5 ? "positive" : delta <= -5 ? "attention" : "neutral";

  return {
    key: "rhythm",
    title: "ریتم پاسخ‌دهی",
    body: `بیشترین پاسخ‌هایت در «${top.label}» ثبت شده است (${formatFaNumber(top.answers)} از ${formatFaNumber(rows.length)} پاسخ) و دقتت در این بازه ${faPercent(accuracy)} بود؛ دقت کلی ${faPercent(overall)} است.`,
    metric: `${top.label} · ${faPercent(accuracy)}`,
    tone,
    ready: true,
  };
}

function buildQuestionTypes(rows: readonly InsightAnswerRow[]): LearningInsight {
  const byType = new Map<
    InsightQuestionType,
    { type: InsightQuestionType; answers: number; correct: number }
  >();
  for (const row of rows) {
    const current = byType.get(row.questionType) ?? {
      type: row.questionType,
      answers: 0,
      correct: 0,
    };
    current.answers += 1;
    if (row.isCorrect) current.correct += 1;
    byType.set(row.questionType, current);
  }

  const qualified = [...byType.values()]
    .filter((item) => item.answers >= INSIGHT_TYPE_MIN_ANSWERS)
    .map((item) => ({
      ...item,
      label: INSIGHT_QUESTION_TYPE_LABEL[item.type],
      accuracy: percent(item.correct, item.answers),
    }));
  if (qualified.length === 0) {
    return {
      key: "question-types",
      title: "نوع سؤال",
      body: `برای مقایسهٔ نوع سؤال‌ها، از هر نوع دست‌کم ${formatFaNumber(INSIGHT_TYPE_MIN_ANSWERS)} پاسخ لازم است.`,
      metric: "نمونهٔ کم",
      tone: "neutral",
      ready: false,
    };
  }

  qualified.sort((a, b) => {
    if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
    return b.answers - a.answers;
  });
  const strongest = qualified[0]!;
  const weakest = qualified[qualified.length - 1]!;

  if (qualified.length === 1 || strongest.type === weakest.type) {
    const tone: InsightTone =
      strongest.accuracy >= 75
        ? "positive"
        : strongest.accuracy < 60
          ? "attention"
          : "neutral";
    return {
      key: "question-types",
      title: "نوع سؤال",
      body: `در ${formatFaNumber(strongest.answers)} پاسخ از نوع «${strongest.label}»، دقتت ${faPercent(strongest.accuracy)} بود؛ نوع دیگری نمونهٔ کافی نداشت.`,
      metric: `${strongest.label} · ${faPercent(strongest.accuracy)}`,
      tone,
      ready: true,
    };
  }

  const tone: InsightTone =
    weakest.accuracy >= 75
      ? "positive"
      : weakest.accuracy < 60
        ? "attention"
        : "neutral";
  return {
    key: "question-types",
    title: "نوع سؤال",
    body: `بیشترین دقت در «${strongest.label}» بود: ${faPercent(strongest.accuracy)} از ${formatFaNumber(strongest.answers)} پاسخ. کمترین دقت در «${weakest.label}» بود: ${faPercent(weakest.accuracy)} از ${formatFaNumber(weakest.answers)} پاسخ.`,
    metric: `${strongest.label} ${faPercent(strongest.accuracy)} · ${weakest.label} ${faPercent(weakest.accuracy)}`,
    tone,
    ready: true,
  };
}

function buildTrend(
  sorted: readonly InsightAnswerRow[],
  minAnswers: number,
): LearningInsight {
  if (sorted.length < minAnswers) {
    return {
      key: "trend",
      title: "روند دقت",
      body: `برای مقایسهٔ نیمهٔ اول و دوم بازه، دست‌کم ${formatFaNumber(minAnswers)} پاسخ لازم است.`,
      metric: "نمونهٔ کم",
      tone: "neutral",
      ready: false,
    };
  }

  const middle = Math.floor(sorted.length / 2);
  const earlier = sorted.slice(0, middle);
  const later = sorted.slice(middle);
  const earlierAccuracy = percent(
    earlier.filter((row) => row.isCorrect).length,
    earlier.length,
  );
  const laterAccuracy = percent(
    later.filter((row) => row.isCorrect).length,
    later.length,
  );
  const change = laterAccuracy - earlierAccuracy;
  const metric = `${faPercent(earlierAccuracy)} ← ${faPercent(laterAccuracy)}`;

  if (change >= INSIGHT_TREND_DELTA) {
    return {
      key: "trend",
      title: "روند دقت",
      body: `دقت نیمهٔ دوم بازه ${formatFaNumber(Math.abs(change))} واحد درصد بیشتر از نیمهٔ اول بود (از ${faPercent(earlierAccuracy)} به ${faPercent(laterAccuracy)}).`,
      metric,
      tone: "positive",
      ready: true,
    };
  }
  if (change <= -INSIGHT_TREND_DELTA) {
    return {
      key: "trend",
      title: "روند دقت",
      body: `دقت نیمهٔ دوم بازه ${formatFaNumber(Math.abs(change))} واحد درصد کمتر از نیمهٔ اول بود (از ${faPercent(earlierAccuracy)} به ${faPercent(laterAccuracy)}). این یک مشاهدهٔ آماری است؛ برای بهبودش می‌توانی درس‌های اخیر را کوتاه مرور کنی.`,
      metric,
      tone: "attention",
      ready: true,
    };
  }
  return {
    key: "trend",
    title: "روند دقت",
    body: `دقتت در نیمهٔ اول و دوم بازه تقریباً ثابت ماند (از ${faPercent(earlierAccuracy)} به ${faPercent(laterAccuracy)}).`,
    metric,
    tone: "neutral",
    ready: true,
  };
}

function buildFocusLesson(rows: readonly InsightAnswerRow[]): LearningInsight {
  const byLesson = new Map<
    string,
    { lessonId: string; title: string; answers: number; correct: number }
  >();
  for (const row of rows) {
    const current = byLesson.get(row.lessonId) ?? {
      lessonId: row.lessonId,
      title: row.lessonTitle,
      answers: 0,
      correct: 0,
    };
    current.answers += 1;
    if (row.isCorrect) current.correct += 1;
    byLesson.set(row.lessonId, current);
  }

  const qualified = [...byLesson.values()]
    .filter((item) => item.answers >= INSIGHT_LESSON_MIN_ANSWERS)
    .map((item) => ({
      ...item,
      accuracy: percent(item.correct, item.answers),
    }));
  if (qualified.length === 0) {
    return {
      key: "focus-lesson",
      title: "درس نیازمند تمرین",
      body: `برای شناسایی درس کم‌دقت، دست‌کم ${formatFaNumber(INSIGHT_LESSON_MIN_ANSWERS)} پاسخ در یک درس لازم است.`,
      metric: "نمونهٔ کم",
      tone: "neutral",
      ready: false,
    };
  }

  qualified.sort((a, b) => {
    if (a.accuracy !== b.accuracy) return a.accuracy - b.accuracy;
    return b.answers - a.answers;
  });
  const lowest = qualified[0]!;

  if (lowest.accuracy >= 80) {
    return {
      key: "focus-lesson",
      title: "درس نیازمند تمرین",
      body: `هیچ درسی با نمونهٔ کافی دقت کمتر از ${faPercent(80)} نداشت؛ پایین‌ترین دقت در «${lowest.title}» ${faPercent(lowest.accuracy)} بود.`,
      metric: "پایدار",
      tone: "positive",
      ready: true,
    };
  }

  return {
    key: "focus-lesson",
    title: "درس نیازمند تمرین",
    body: `کمترین دقت در «${lowest.title}» بود: ${formatFaNumber(lowest.correct)} از ${formatFaNumber(lowest.answers)} پاسخ درست (${faPercent(lowest.accuracy)}). یک مرور کوتاه یا نوشتن قانون شخصی می‌تواند کمک کند؛ هیچ درسی قفل نمی‌شود.`,
    metric: `${lowest.title} · ${faPercent(lowest.accuracy)}`,
    tone: lowest.accuracy < 60 ? "attention" : "neutral",
    ready: true,
  };
}

function buildRepeatedMistakes(
  rows: readonly InsightAnswerRow[],
): LearningInsight {
  if (rows.length === 0) {
    return {
      key: "repeated-mistakes",
      title: "اشتباه‌های تکراری",
      body: "هنوز پاسخی در این بازه ثبت نشده است؛ با اولین کوییز، این کارت پر می‌شود.",
      metric: "بدون داده",
      tone: "neutral",
      ready: false,
    };
  }

  const wrongCount = new Map<string, number>();
  for (const row of rows) {
    if (!row.isCorrect) {
      wrongCount.set(row.questionId, (wrongCount.get(row.questionId) ?? 0) + 1);
    }
  }
  const repeated = [...wrongCount.values()].filter((count) => count >= 2).length;

  if (repeated === 0) {
    return {
      key: "repeated-mistakes",
      title: "اشتباه‌های تکراری",
      body: "در این بازه هیچ سؤالی را بیش از یک بار اشتباه نکردی؛ همین ریتم را نگه دار.",
      metric: "بدون تکرار",
      tone: "positive",
      ready: true,
    };
  }

  return {
    key: "repeated-mistakes",
    title: "اشتباه‌های تکراری",
    body: `${formatFaNumber(repeated)} سؤال بیش از یک بار اشتباه شده است. دفتر اشتباه‌ها همین موارد را با قانون شخصی کنار هم نشان می‌دهد.`,
    metric: `${formatFaNumber(repeated)} سؤال`,
    tone: "attention",
    ready: true,
  };
}

export function buildLearningInsights(
  rows: readonly InsightAnswerRow[],
  options: BuildInsightOptions = {},
): LearningInsights {
  const now = options.now ?? new Date();
  const timeZone = options.timeZone ?? "Asia/Tehran";
  const windowDays = Math.max(1, Math.trunc(options.windowDays ?? INSIGHT_WINDOW_DAYS));
  const minAnswers = Math.max(1, Math.trunc(options.minAnswers ?? INSIGHT_MIN_ANSWERS));
  const cutoff = new Date(now.getTime() - windowDays * DAY_MS);

  const filtered = rows
    .filter(
      (row) =>
        row.answeredAt.getTime() >= cutoff.getTime() &&
        row.answeredAt.getTime() <= now.getTime(),
    )
    .sort((a, b) => {
      const diff = a.answeredAt.getTime() - b.answeredAt.getTime();
      if (diff !== 0) return diff;
      return a.attemptId.localeCompare(b.attemptId);
    });

  const answers = filtered.length;
  const correct = filtered.filter((row) => row.isCorrect).length;
  const activeDays = new Set(
    filtered.map((row) => localDayKey(row.answeredAt, timeZone)),
  ).size;
  const overview: InsightOverview = {
    answers,
    accuracy: percent(correct, answers),
    activeDays,
    windowDays,
    minAnswers,
  };

  const insights: LearningInsight[] = [
    buildRhythm(filtered, timeZone),
    buildQuestionTypes(filtered),
    buildTrend(filtered, minAnswers),
    buildFocusLesson(filtered),
    buildRepeatedMistakes(filtered),
  ];

  return {
    overview,
    insights,
    readyCount: insights.filter((insight) => insight.ready).length,
    caveat: INSIGHTS_CAVEAT,
  };
}
