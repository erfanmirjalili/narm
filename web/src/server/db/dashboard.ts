import "server-only";
import { prisma } from "@/lib/prisma";

export type DashboardCourse = {
  slug: string;
  title: string;
  description: string | null;
  totalLessons: number;
  completedLessons: number;
  nextLesson: { slug: string; title: string } | null;
};

export type DashboardAttempt = {
  id: string;
  score: number;
  maxScore: number;
  createdAt: Date;
  xpEarned: number;
  lessonTitle: string;
  lessonSlug: string;
  courseTitle: string;
  courseSlug: string;
};

export type DashboardData = {
  stats: {
    completedLessons: number;
    totalAttempts: number;
    correctAnswers: number;
    totalAnswers: number;
    accuracy: number;
  };
  courses: DashboardCourse[];
  recentAttempts: DashboardAttempt[];
  nextLesson: {
    courseSlug: string;
    courseTitle: string;
    lessonSlug: string;
    lessonTitle: string;
  } | null;
};

/**
 * Everything the learner dashboard shows, in one round trip group.
 * All numbers come from persisted rows, so a refresh can never "lose" progress.
 */
export async function getDashboardData(userId: string): Promise<DashboardData> {
  const [completedRows, totalAttempts, totalAnswers, correctAnswers, enrollments, recent] =
    await Promise.all([
      prisma.lessonAttempt.findMany({
        where: { userId, completedAt: { not: null } },
        distinct: ["lessonId"],
        select: { lessonId: true },
      }),
      prisma.lessonAttempt.count({ where: { userId } }),
      prisma.attemptAnswer.count({ where: { attempt: { userId } } }),
      prisma.attemptAnswer.count({ where: { attempt: { userId }, isCorrect: true } }),
      prisma.enrollment.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        select: {
          course: {
            select: {
              slug: true,
              title: true,
              description: true,
              lessons: {
                orderBy: { order: "asc" },
                select: { id: true, slug: true, title: true },
              },
            },
          },
        },
      }),
      prisma.lessonAttempt.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          score: true,
          maxScore: true,
          createdAt: true,
          lesson: {
            select: {
              title: true,
              slug: true,
              course: { select: { title: true, slug: true } },
            },
          },
        },
      }),
    ]);

  const completedLessonIds = new Set(completedRows.map((row) => row.lessonId));

  const courses: DashboardCourse[] = enrollments.map(({ course }) => {
    const nextLesson =
      course.lessons.find((lesson) => !completedLessonIds.has(lesson.id)) ?? null;

    return {
      slug: course.slug,
      title: course.title,
      description: course.description,
      totalLessons: course.lessons.length,
      completedLessons: course.lessons.filter((lesson) => completedLessonIds.has(lesson.id))
        .length,
      nextLesson: nextLesson ? { slug: nextLesson.slug, title: nextLesson.title } : null,
    };
  });

  const recentIds = recent.map((attempt) => attempt.id);
  const xpByAttempt = new Map<string, number>();
  if (recentIds.length > 0) {
    const events = await prisma.xpEvent.groupBy({
      by: ["sourceId"],
      where: { userId, sourceId: { in: recentIds } },
      _sum: { amount: true },
    });
    for (const event of events) {
      if (event.sourceId) {
        xpByAttempt.set(event.sourceId, event._sum.amount ?? 0);
      }
    }
  }

  const recentAttempts: DashboardAttempt[] = recent.map((attempt) => ({
    id: attempt.id,
    score: attempt.score,
    maxScore: attempt.maxScore,
    createdAt: attempt.createdAt,
    xpEarned: xpByAttempt.get(attempt.id) ?? 0,
    lessonTitle: attempt.lesson.title,
    lessonSlug: attempt.lesson.slug,
    courseTitle: attempt.lesson.course.title,
    courseSlug: attempt.lesson.course.slug,
  }));

  const lastAttemptedCourseSlug = recentAttempts[0]?.courseSlug;
  const preferredCourse =
    courses.find((course) => course.slug === lastAttemptedCourseSlug) ?? courses[0];

  const nextLesson =
    preferredCourse && preferredCourse.nextLesson
      ? {
          courseSlug: preferredCourse.slug,
          courseTitle: preferredCourse.title,
          lessonSlug: preferredCourse.nextLesson.slug,
          lessonTitle: preferredCourse.nextLesson.title,
        }
      : null;

  return {
    stats: {
      completedLessons: completedLessonIds.size,
      totalAttempts,
      correctAnswers,
      totalAnswers,
      accuracy: totalAnswers === 0 ? 0 : Math.round((correctAnswers / totalAnswers) * 100),
    },
    courses,
    recentAttempts,
    nextLesson,
  };
}
