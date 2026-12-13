/**
 * Pure rules for the teacher's course health page.
 *
 * The service loads one course's facts and hands them to these functions, so
 * the health word, the risk-student rule and the lesson order can be tested
 * without a database. Nothing here writes data: the page is read-only.
 */

export const COURSE_HEALTH_RULES = {
  /** A healthy course has at least half of its students active in the week. */
  activeRatioGood: 0.5,
  /** Below this share of active students the course needs attention. */
  activeRatioAttention: 0.2,
  /** Average quiz score (percent) that counts as healthy. */
  scoreGood: 70,
  /** Average quiz score below this needs attention. */
  scoreAttention: 50,
  /** Days without activity that make an enrolled student at risk. */
  atRiskDays: 7,
  /** The page lists at most this many at-risk students. */
  atRiskLimit: 10,
} as const;

export type CourseHealthLevel = "good" | "medium" | "attention";

export type CourseHealthVerdict = {
  level: CourseHealthLevel;
  /** Persian word shown next to the numbers. */
  label: string;
  /** One plain Persian sentence that says why. */
  reason: string;
  /** One sentence telling the teacher what to do next. */
  advice: string;
};

const HEALTH_LABELS: Record<CourseHealthLevel, string> = {
  good: "خوب",
  medium: "متوسط",
  attention: "نیاز به توجه",
};

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

export function healthLabel(level: CourseHealthLevel): string {
  return HEALTH_LABELS[level];
}

/**
 * Health word from the three headline numbers.
 *
 * Few active students or a low average score means attention. Both healthy
 * means good. Everything else is medium, including a course with no completed
 * quiz yet (there is not enough evidence to call it healthy).
 */
export function courseHealth(input: {
  enrolled: number;
  activeLast7Days: number;
  averageScorePercent: number | null;
}): CourseHealthVerdict {
  const { enrolled, activeLast7Days, averageScorePercent } = input;

  if (enrolled === 0) {
    return {
      level: "attention",
      label: HEALTH_LABELS.attention,
      reason:
        "هنوز هیچ دانشجویی در این دوره ثبت‌نام نکرده است؛ بدون دانشجو نمی‌توان وضعیت یادگیری را سنجید.",
      advice:
        "لینک دوره را با دانشجوها به اشتراک بگذار تا اولین ثبت‌نام‌ها ثبت شوند.",
    };
  }

  const activeRatio = activeLast7Days / enrolled;
  const lowActivity = activeRatio < COURSE_HEALTH_RULES.activeRatioAttention;
  const goodActivity = activeRatio >= COURSE_HEALTH_RULES.activeRatioGood;
  const lowScore =
    averageScorePercent !== null &&
    averageScorePercent < COURSE_HEALTH_RULES.scoreAttention;
  const goodScore =
    averageScorePercent !== null &&
    averageScorePercent >= COURSE_HEALTH_RULES.scoreGood;
  const activeText = `${fa(activeLast7Days)} از ${fa(enrolled)} دانشجو`;
  const scoreText =
    averageScorePercent === null
      ? null
      : `میانگین نمره ${fa(Math.round(averageScorePercent))}٪`;

  if (lowActivity || lowScore) {
    const parts: string[] = [];
    if (lowActivity) parts.push(`${activeText} در ۷ روز گذشته فعال بوده‌اند`);
    if (lowScore && scoreText) parts.push(scoreText + " است");
    return {
      level: "attention",
      label: HEALTH_LABELS.attention,
      reason: `${parts.join(" و ")}؛ این دوره به توجه نیاز دارد.`,
      advice: lowActivity
        ? "با دانشجوهای غیرفعال تماس بگیر و یک درس کوتاه برای برگشت آن‌ها پیشنهاد بده."
        : "سخت‌ترین درس را ساده‌تر کن و برای نمره‌های پایین تمرین بیشتر بگذار.",
    };
  }

  if (goodActivity && goodScore) {
    return {
      level: "good",
      label: HEALTH_LABELS.good,
      reason: `${activeText} در ۷ روز گذشته فعال بوده‌اند و ${scoreText} است؛ روند یادگیری سالم است.`,
      advice:
        "همین ریتم را نگه دار و درس تازه را وقتی اضافه کن که درس‌های فعلی کامل شده باشند.",
    };
  }

  if (goodActivity && averageScorePercent === null) {
    return {
      level: "medium",
      label: HEALTH_LABELS.medium,
      reason: `${activeText} در ۷ روز گذشته فعال بوده‌اند، ولی هنوز کوییز کاملی ثبت نشده است؛ برای سنجش نمره یک کوییز لازم است.`,
      advice:
        "دانشجوها را به کوییز اولین درس تشویق کن تا میانگین نمره هم سنجیده شود.",
    };
  }

  return {
    level: "medium",
    label: HEALTH_LABELS.medium,
    reason: `${activeText} در ۷ روز گذشته فعال بوده‌اند و ${
      scoreText ?? "نمره‌ای ثبت نشده"
    }؛ وضعیت میانه است.`,
    advice:
      "فعالیت و نمره را یک هفتهٔ دیگر ببین؛ اگر بهتر نشد، درس‌های ضعیف را بازنویسی کن.",
  };
}

export type LessonCompletionRow = {
  lessonId: string;
  title: string;
  slug: string;
  order: number;
  /** Distinct students with at least one attempt on this lesson. */
  opened: number;
  /** Distinct students with a completed attempt on this lesson. */
  finished: number;
  /** Mean of each student's best score / maxScore, as a percent. */
  averageScorePercent: number | null;
};

/** finished / opened as a whole percent; null when nobody opened the lesson. */
export function completionPercent(row: {
  opened: number;
  finished: number;
}): number | null {
  return row.opened === 0 ? null : Math.round((row.finished / row.opened) * 100);
}

/**
 * Worst-finishing lessons first, so problem lessons sit at the top.
 *
 * Lessons nobody opened have no completion rate; they go after the measured
 * ones instead of looking like a 0% disaster.
 */
export function sortLessonsByCompletion<T extends { opened: number; finished: number; order: number }>(
  rows: readonly T[],
): T[] {
  return [...rows].sort((a, b) => {
    const rateA = a.opened === 0 ? null : a.finished / a.opened;
    const rateB = b.opened === 0 ? null : b.finished / b.opened;

    if (rateA === null && rateB === null) return a.order - b.order;
    if (rateA === null) return 1;
    if (rateB === null) return -1;

    return rateA - rateB || b.opened - a.opened || a.order - b.order;
  });
}

export function inactiveDays(lastActivityAt: Date, now: Date): number {
  const dayMs = 24 * 60 * 60 * 1000;
  return Math.max(0, Math.floor((now.getTime() - lastActivityAt.getTime()) / dayMs));
}

export type RiskStudentInput = {
  userId: string;
  name: string | null;
  /** Last attempt, or the enrollment date for a student who never started. */
  lastActivityAt: Date;
};

export type RiskStudent = RiskStudentInput & { daysInactive: number };

/**
 * Enrolled students who were active before but not for `minDays` days, plus
 * students who never started (their enrollment date is used as the last
 * activity, so a brand-new enrollment is not flagged immediately).
 * The most inactive come first; the page shows `limit` of them.
 */
export function selectAtRiskStudents<T extends RiskStudentInput>(
  rows: readonly T[],
  now: Date,
  options: { minDays?: number; limit?: number } = {},
): {
  students: (T & { daysInactive: number })[];
  total: number;
  remaining: number;
} {
  const minDays = options.minDays ?? COURSE_HEALTH_RULES.atRiskDays;
  const limit = options.limit ?? COURSE_HEALTH_RULES.atRiskLimit;

  const candidates = rows
    .map((row) => ({ ...row, daysInactive: inactiveDays(row.lastActivityAt, now) }))
    .filter((row) => row.daysInactive >= minDays)
    .sort(
      (a, b) =>
        b.daysInactive - a.daysInactive || a.userId.localeCompare(b.userId),
    );

  return {
    students: candidates.slice(0, limit),
    total: candidates.length,
    remaining: Math.max(0, candidates.length - limit),
  };
}
