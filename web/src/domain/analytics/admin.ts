/**
 * Pure aggregation rules for the admin learning analytics dashboard (S4-B).
 *
 * The service loads facts from PostgreSQL and hands them to these functions, so
 * every metric (completion rate, average score, hard questions, daily active
 * learners) can be tested without touching the database. Nothing here writes
 * data: analytics are strictly read-only.
 */

import { addDays, localDayKey, localDayStart } from "@/domain/local-day";

export const ANALYTICS_RANGES = [7, 30, 90] as const;
export type AnalyticsRange = (typeof ANALYTICS_RANGES)[number];

export function parseAnalyticsRange(raw: string | undefined): AnalyticsRange {
  const parsed = Number.parseInt(raw ?? "", 10);
  return (ANALYTICS_RANGES as readonly number[]).includes(parsed)
    ? (parsed as AnalyticsRange)
    : 30;
}

/** One attempt, reduced to what the dashboard actually needs. */
export type AttemptFact = {
  userId: string;
  lessonId: string;
  score: number;
  maxScore: number;
  /** True when the attempt has a `completedAt` timestamp. */
  completed: boolean;
  createdAt: Date;
};

export type LessonMeta = {
  title: string;
  courseSlug: string;
  lessonSlug: string;
};

export type LessonCompletion = LessonMeta & {
  lessonId: string;
  /** Distinct users who submitted at least one attempt for this lesson. */
  attemptingUsers: number;
  /** Distinct users with at least one completed attempt for this lesson. */
  completingUsers: number;
  /** completingUsers / attemptingUsers, rounded to a whole percent. */
  ratePercent: number;
};

function toPercent(part: number, total: number): number {
  return total === 0 ? 0 : Math.round((part / total) * 100);
}

/**
 * Completion rate per lesson. Users are counted once per lesson even when they
 * attempted it multiple times, which is exactly the definition in the sprint
 * plan. Lessons with the lowest rate come first so gaps are easy to spot.
 */
export function summarizeLessons(
  attempts: readonly AttemptFact[],
  meta: ReadonlyMap<string, LessonMeta>,
): LessonCompletion[] {
  const byLesson = new Map<
    string,
    { attempting: Set<string>; completing: Set<string> }
  >();

  for (const attempt of attempts) {
    let bucket = byLesson.get(attempt.lessonId);
    if (!bucket) {
      bucket = { attempting: new Set(), completing: new Set() };
      byLesson.set(attempt.lessonId, bucket);
    }
    bucket.attempting.add(attempt.userId);
    if (attempt.completed) bucket.completing.add(attempt.userId);
  }

  return [...byLesson.entries()]
    .map(([lessonId, bucket]) => {
      const lesson = meta.get(lessonId) ?? {
        title: lessonId,
        courseSlug: "",
        lessonSlug: "",
      };
      return {
        lessonId,
        ...lesson,
        attemptingUsers: bucket.attempting.size,
        completingUsers: bucket.completing.size,
        ratePercent: toPercent(bucket.completing.size, bucket.attempting.size),
      };
    })
    .sort(
      (a, b) =>
        a.ratePercent - b.ratePercent ||
        b.attemptingUsers - a.attemptingUsers ||
        a.title.localeCompare(b.title, "fa"),
    );
}

export type AttemptSummary = {
  attempts: number;
  completedAttempts: number;
  /**
   * Mean of `score / maxScore` over completed attempts with a positive max
   * score, as a percentage with one decimal. `null` when there is nothing to
   * average (the UI shows a clear low-data message instead of a fake zero).
   */
  averageScorePercent: number | null;
};

export function summarizeAttempts(
  attempts: readonly AttemptFact[],
): AttemptSummary {
  const scored = attempts.filter(
    (attempt) => attempt.completed && attempt.maxScore > 0,
  );

  const average =
    scored.length === 0
      ? null
      : (scored.reduce(
          (sum, attempt) => sum + (attempt.score / attempt.maxScore) * 100,
          0,
        ) /
          scored.length) *
        10;

  return {
    attempts: attempts.length,
    completedAttempts: attempts.filter((attempt) => attempt.completed).length,
    averageScorePercent: average === null ? null : Math.round(average) / 10,
  };
}

export const HARD_QUESTION_RULE = {
  /** Fewer answers than this is not enough evidence to call a question hard. */
  minAnswers: 5,
  /** Strictly more than half of the answers must be wrong. */
  minErrorRate: 0.5,
} as const;

export type QuestionCount = {
  questionId: string;
  correct: number;
  incorrect: number;
};

export type HardQuestion = QuestionCount & {
  total: number;
  /** incorrect / total, strictly greater than 0.5. */
  errorRate: number;
};

/**
 * Questions answered at least `minAnswers` times with an error rate above 50%.
 * The strict comparison matters: a question at exactly 50% is not "hard" yet.
 */
export function rankHardQuestions(
  rows: readonly QuestionCount[],
  rule: { minAnswers: number; minErrorRate: number } = HARD_QUESTION_RULE,
): HardQuestion[] {
  return rows
    .map((row) => {
      const total = row.correct + row.incorrect;
      return {
        ...row,
        total,
        errorRate: total === 0 ? 0 : row.incorrect / total,
      };
    })
    .filter(
      (row) => row.total >= rule.minAnswers && row.errorRate > rule.minErrorRate,
    )
    .sort(
      (a, b) =>
        b.errorRate - a.errorRate ||
        b.total - a.total ||
        a.questionId.localeCompare(b.questionId),
    );
}

export type DailyActive = {
  /** `YYYY-MM-DD` in the app timezone. */
  day: string;
  users: number;
};

export type DailyActiveSummary = {
  days: DailyActive[];
  /** Distinct users active anywhere inside the range. */
  totalActiveUsers: number;
};

/**
 * Daily active learners: distinct users with at least one attempt on each
 * local calendar day. Days without activity are zero-filled so the chart has
 * one bar per day of the selected range.
 */
export function buildDailyActiveUsers(
  attempts: readonly { userId: string; createdAt: Date }[],
  range: number,
  now: Date,
  timeZone?: string,
): DailyActiveSummary {
  const today = localDayStart(now, timeZone);
  const dayKeys: string[] = [];
  for (let offset = range - 1; offset >= 0; offset -= 1) {
    dayKeys.push(localDayKey(addDays(today, -offset), timeZone));
  }

  const usersByDay = new Map(dayKeys.map((day) => [day, new Set<string>()]));
  const uniqueUsers = new Set<string>();

  for (const attempt of attempts) {
    const day = localDayKey(attempt.createdAt, timeZone);
    const bucket = usersByDay.get(day);
    if (!bucket) continue;
    bucket.add(attempt.userId);
    uniqueUsers.add(attempt.userId);
  }

  return {
    days: dayKeys.map((day) => ({
      day,
      users: usersByDay.get(day)?.size ?? 0,
    })),
    totalActiveUsers: uniqueUsers.size,
  };
}
