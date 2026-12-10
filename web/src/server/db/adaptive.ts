import "server-only";
import { prisma } from "@/lib/prisma";
import { addDays, APP_TIME_ZONE, localDayStart } from "@/domain/local-day";
import {
  selectWeakLessons,
  WEAK_TOPIC_RULE,
  type AnswerHistoryRow,
} from "@/domain/gamification/quests";
import {
  buildWeekActivity,
  type StreakDayRow,
  type WeakTopic,
  type WeekActivity,
} from "@/domain/gamification/adaptive";

const DAY_MS = 24 * 60 * 60 * 1000;

export type { WeakTopic, WeekActivity };

/**
 * The learner's weak lessons from the last 14 days of finished attempts in
 * published courses. This is the single source for both the daily-quest
 * planner (S3-B) and the dashboard's adaptive path (S3-C), so the two
 * surfaces can never disagree about what "weak" means.
 */
export async function getWeakLessons(
  userId: string,
  now: Date,
): Promise<WeakTopic[]> {
  const cutoff = new Date(now.getTime() - WEAK_TOPIC_RULE.windowDays * DAY_MS);

  const attempts = await prisma.lessonAttempt.findMany({
    where: {
      userId,
      completedAt: { not: null },
      createdAt: { gte: cutoff },
      lesson: { course: { status: "PUBLISHED" } },
    },
    select: {
      createdAt: true,
      lessonId: true,
      lesson: { select: { title: true, slug: true, course: { select: { slug: true } } } },
      answers: { select: { isCorrect: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const rows: AnswerHistoryRow[] = attempts.flatMap((attempt) =>
    attempt.answers.map((answer) => ({
      lessonId: attempt.lessonId,
      lessonTitle: attempt.lesson.title,
      isCorrect: answer.isCorrect,
      answeredAt: attempt.createdAt,
    })),
  );

  const lessons = new Map(
    attempts.map((attempt) => [
      attempt.lessonId,
      { courseSlug: attempt.lesson.course.slug, lessonSlug: attempt.lesson.slug },
    ]),
  );

  return selectWeakLessons(rows, now).map((weak) => {
    const slugs = lessons.get(weak.lessonId);
    return {
      lessonId: weak.lessonId,
      title: weak.title,
      courseSlug: slugs?.courseSlug ?? "",
      lessonSlug: slugs?.lessonSlug ?? "",
      accuracy: weak.accuracy,
      answers: weak.answers,
    };
  });
}

/**
 * Answers for the seven local days that end today. Days without activity are
 * zero-filled by `buildWeekActivity`, so the chart never shows gaps.
 */
export async function getWeekActivity(
  userId: string,
  now: Date,
  timeZone: string = APP_TIME_ZONE,
): Promise<WeekActivity> {
  const start = addDays(localDayStart(now, timeZone), -6);

  const rows = await prisma.streakDay.findMany({
    where: { userId, day: { gte: start } },
    select: { day: true, lessonsCompleted: true, totalAnswers: true, correctAnswers: true },
  });

  const mapped: StreakDayRow[] = rows.map((row) => ({
    day: row.day,
    lessons: row.lessonsCompleted,
    answers: row.totalAnswers,
    correct: row.correctAnswers,
  }));

  return buildWeekActivity(mapped, now, timeZone);
}

export type AdaptiveSummary = {
  weakTopics: WeakTopic[];
  week: WeekActivity;
};

/** Everything the dashboard's adaptive-path section renders. */
export async function getAdaptiveSummary(
  userId: string,
  now = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<AdaptiveSummary> {
  const [weakTopics, week] = await Promise.all([
    getWeakLessons(userId, now),
    getWeekActivity(userId, now, timeZone),
  ]);

  return { weakTopics, week };
}
