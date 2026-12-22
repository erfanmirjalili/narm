/**
 * Adaptive-path rules: seven-day activity and the advisory "next step".
 *
 * Everything here is pure and deterministic. The dashboard reads rows from
 * PostgreSQL and this module turns them into the shapes the UI renders, so
 * the empty and populated states are both unit-testable without a database.
 *
 * See docs/sprint-3.md §3.3 and ADR-020.
 */

import { addDays, APP_TIME_ZONE, localDayStart } from "@/domain/local-day";

/** One `StreakDay` row, already narrowed to the numbers the chart needs. */
export type StreakDayRow = {
  /** Local day start (UTC midnight of the calendar day in the viewer's zone). */
  day: Date;
  lessons: number;
  answers: number;
  correct: number;
};

export type WeekActivityDay = StreakDayRow & {
  /** True when any activity was recorded on that day. */
  active: boolean;
};

export type WeekActivity = {
  /** Oldest day first; always seven entries. */
  days: WeekActivityDay[];
  totals: {
    lessons: number;
    answers: number;
    correct: number;
    /** Days with at least one answer or finished lesson. */
    activeDays: number;
  };
};

/**
 * Fills a seven-day local week starting at `startDay` (a UTC-midnight marker)
 * with the stored counters, oldest first. Days without a `StreakDay` row are
 * zero-filled so the chart always renders a full week instead of collapsing
 * around gaps; days after today simply stay empty.
 */
export function buildWeekActivityRange(
  rows: readonly StreakDayRow[],
  startDay: Date,
): WeekActivity {
  const startMarker = Date.UTC(
    startDay.getUTCFullYear(),
    startDay.getUTCMonth(),
    startDay.getUTCDate(),
  );
  const byDay = new Map<number, StreakDayRow>();
  for (const row of rows) {
    // `StreakDay.day` is already a UTC-midnight calendar marker; normalise it
    // by its UTC parts so a zone west of UTC cannot shift it a day back.
    const marker = Date.UTC(
      row.day.getUTCFullYear(),
      row.day.getUTCMonth(),
      row.day.getUTCDate(),
    );
    byDay.set(marker, row);
  }

  const days: WeekActivityDay[] = [];
  for (let offset = 0; offset < 7; offset += 1) {
    const day = new Date(startMarker + offset * 24 * 60 * 60 * 1000);
    const stored = byDay.get(day.getTime());
    const entry: WeekActivityDay = stored
      ? { ...stored, day, active: stored.answers > 0 || stored.lessons > 0 }
      : { day, lessons: 0, answers: 0, correct: 0, active: false };
    days.push(entry);
  }

  const totals = days.reduce(
    (sum, day) => ({
      lessons: sum.lessons + day.lessons,
      answers: sum.answers + day.answers,
      correct: sum.correct + day.correct,
      activeDays: sum.activeDays + (day.active ? 1 : 0),
    }),
    { lessons: 0, answers: 0, correct: 0, activeDays: 0 },
  );

  return { days, totals };
}

/**
 * Fills the seven local days ending today with the stored counters, oldest
 * first. Used by the dashboard's rolling activity chart.
 */
export function buildWeekActivity(
  rows: readonly StreakDayRow[],
  now: Date,
  timeZone: string = APP_TIME_ZONE,
): WeekActivity {
  const today = localDayStart(now, timeZone);
  return buildWeekActivityRange(rows, addDays(today, -6));
}

/** A weak topic as the dashboard shows it, with the link to its lesson. */
export type WeakTopic = {
  lessonId: string;
  title: string;
  courseSlug: string;
  lessonSlug: string;
  /** Correct answers divided by answers in the recent window (0–1). */
  accuracy: number;
  /** Number of answers considered (capped at the recent window). */
  answers: number;
};

export type NextStep =
  | {
      kind: "quest";
      title: string;
      description: string;
      href: string;
    }
  | {
      kind: "weak-topic";
      title: string;
      description: string;
      href: string;
    }
  | {
      kind: "review";
      title: string;
      description: string;
      href: string;
    }
  | {
      kind: "continue";
      title: string;
      description: string;
      href: string;
    }
  | {
      kind: "start";
      title: string;
      description: string;
      href: string;
    };

/** An unfinished daily quest the dashboard can promote to the main action. */
export type ActiveQuest = {
  title: string;
  /** Deep link to the quest's lesson, or the course list. */
  href: string;
  progress: number;
  target: number;
};

export type NextStepInput = {
  /** Weakest topic first; empty when the learner has no weak data yet. */
  weakTopics: readonly WeakTopic[];
  /** True when the mistake-review session has enough questions to start. */
  reviewReady: boolean;
  /** The next uncompleted lesson, when the learner already started a course. */
  nextLesson: { title: string; href: string } | null;
  /**
   * Today's unfinished quest with the highest reward. Only promoted when the
   * learner has already started a course, so a brand-new account still lands
   * on the course list first.
   */
  activeQuest?: ActiveQuest | null;
};

/**
 * The advisory next step. Nothing here locks a lesson or changes XP: it only
 * picks which link to highlight.
 *
 * Order: a started learner's daily quest first (the most concrete, time-boxed
 * action), then the weakest topic, then mistake review, then the lesson they
 * were working on. A learner with no course at all always starts there.
 */
export function pickNextStep(input: NextStepInput): NextStep {
  const quest = input.activeQuest;
  if (input.nextLesson && quest) {
    return {
      kind: "quest",
      title: `کوئست امروز: ${quest.title}`,
      description: `تا الان ${quest.progress} از ${quest.target} انجام شده؛ تا پایان امروز کاملش کن.`,
      href: quest.href || input.nextLesson.href,
    };
  }

  const weak = input.weakTopics[0];
  if (weak) {
    return {
      kind: "weak-topic",
      title: `تمرین هدفمند: ${weak.title}`,
      description: `در این درس ${Math.round(weak.accuracy * 100)}٪ پاسخ‌های اخیرت درست بوده است؛ همین‌جا ضعف‌ات را جمع کن.`,
      href: `/courses/${weak.courseSlug}/lessons/${weak.lessonSlug}`,
    };
  }

  if (input.reviewReady) {
    return {
      kind: "review",
      title: "مرور اشتباه‌های اخیر",
      description: "چند اشتباه اخیر آمادهٔ مرور است؛ یک دور کوتاه بزن.",
      href: "/review",
    };
  }

  if (input.nextLesson) {
    return {
      kind: "continue",
      title: `ادامهٔ ${input.nextLesson.title}`,
      description: "همان‌جایی که ماندی ادامه بده تا استریکت حفظ شود.",
      href: input.nextLesson.href,
    };
  }

  return {
    kind: "start",
    title: "شروع یک دوره",
    description: "اولین درس را باز کن تا مسیرت از همین‌جا ساخته شود.",
    href: "/courses",
  };
}
