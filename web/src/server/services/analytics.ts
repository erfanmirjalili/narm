import "server-only";
import { prisma } from "@/lib/prisma";
import { addDays, localDayStart, zonedDayStart } from "@/domain/local-day";
import {
  buildDailyActiveUsers,
  rankHardQuestions,
  summarizeAttempts,
  summarizeLessons,
  type AnalyticsRange,
  type AttemptFact,
  type AttemptSummary,
  type DailyActiveSummary,
  type HardQuestion,
  type LessonCompletion,
  type LessonMeta,
  type QuestionCount,
} from "@/domain/analytics/admin";

/**
 * Read-only aggregation for the admin learning dashboard (S4-B / FR-34).
 *
 * Facts are loaded once and reduced by the pure domain helpers, so the page
 * and the tests always use the same definitions. The range starts at local
 * midnight in the app timezone (`Asia/Tehran`), not at UTC midnight.
 */

export type AdminAnalytics = {
  range: AnalyticsRange;
  /** Inclusive UTC instant of the first local midnight in the range. */
  since: Date;
  totals: AttemptSummary;
  lessons: LessonCompletion[];
  hardQuestions: (HardQuestion &
    LessonMeta & { lessonId: string; prompt: string })[];
  activity: DailyActiveSummary;
  lowData: boolean;
};

export async function getAdminAnalytics(
  range: AnalyticsRange,
  now: Date = new Date(),
): Promise<AdminAnalytics> {
  const since = zonedDayStart(addDays(localDayStart(now), -(range - 1)));

  const [attempts, answerGroups] = await Promise.all([
    prisma.lessonAttempt.findMany({
      where: { createdAt: { gte: since } },
      select: {
        userId: true,
        lessonId: true,
        score: true,
        maxScore: true,
        completedAt: true,
        createdAt: true,
        lesson: {
          select: {
            title: true,
            slug: true,
            course: { select: { slug: true } },
          },
        },
      },
    }),
    prisma.attemptAnswer.groupBy({
      by: ["questionId", "isCorrect"],
      where: { attempt: { createdAt: { gte: since } } },
      _count: { _all: true },
    }),
  ]);

  const facts: AttemptFact[] = attempts.map((attempt) => ({
    userId: attempt.userId,
    lessonId: attempt.lessonId,
    score: attempt.score,
    maxScore: attempt.maxScore,
    completed: attempt.completedAt !== null,
    createdAt: attempt.createdAt,
  }));

  const lessonMeta = new Map<string, LessonMeta>(
    attempts.map((attempt) => [
      attempt.lessonId,
      {
        title: attempt.lesson.title,
        courseSlug: attempt.lesson.course.slug,
        lessonSlug: attempt.lesson.slug,
      },
    ]),
  );

  const counts = new Map<string, { correct: number; incorrect: number }>();
  for (const group of answerGroups) {
    const row = counts.get(group.questionId) ?? { correct: 0, incorrect: 0 };
    if (group.isCorrect) row.correct += group._count._all;
    else row.incorrect += group._count._all;
    counts.set(group.questionId, row);
  }

  const questionCounts: QuestionCount[] = [...counts.entries()].map(
    ([questionId, row]) => ({ questionId, ...row }),
  );
  const ranked = rankHardQuestions(questionCounts);

  const details =
    ranked.length === 0
      ? []
      : await prisma.question.findMany({
          where: { id: { in: ranked.map((row) => row.questionId) } },
          select: {
            id: true,
            prompt: true,
            lessonId: true,
            lesson: {
              select: {
                title: true,
                slug: true,
                course: { select: { slug: true } },
              },
            },
          },
        });
  const detailById = new Map(details.map((detail) => [detail.id, detail]));

  const hardQuestions = ranked.flatMap((row) => {
    const detail = detailById.get(row.questionId);
    if (!detail) return [];
    return [
      {
        ...row,
        prompt: detail.prompt,
        lessonId: detail.lessonId,
        title: detail.lesson.title,
        lessonSlug: detail.lesson.slug,
        courseSlug: detail.lesson.course.slug,
      },
    ];
  });

  return {
    range,
    since,
    totals: summarizeAttempts(facts),
    lessons: summarizeLessons(facts, lessonMeta),
    hardQuestions,
    activity: buildDailyActiveUsers(facts, range, now),
    lowData: facts.length === 0,
  };
}
