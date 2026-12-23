import "server-only";
import { prisma } from "@/lib/prisma";
import { pickVariant } from "@/domain/quiz-variant";
import { getCourseRatingSummaries } from "@/server/db/content";

export type CourseSummary = {
  slug: string;
  title: string;
  description: string | null;
  lessonCount: number;
  completedCount: number;
  ratingAverage: number | null;
  ratingCount: number;
};

export async function listPublishedCourses(userId: string): Promise<CourseSummary[]> {
  const courses = await prisma.course.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      lessons: { select: { id: true } },
    },
  });

  const [completedRows, ratingsByCourseId] = await Promise.all([
    prisma.lessonAttempt.findMany({
      where: {
        userId,
        completedAt: { not: null },
        lesson: { course: { status: "PUBLISHED" } },
      },
      distinct: ["lessonId"],
      select: { lessonId: true },
    }),
    getCourseRatingSummaries(courses.map((course) => course.id)),
  ]);
  const completedLessonIds = new Set(completedRows.map((row) => row.lessonId));

  return courses.map((course) => {
    const rating = ratingsByCourseId[course.id] ?? { average: null, count: 0 };
    return {
      slug: course.slug,
      title: course.title,
      description: course.description,
      lessonCount: course.lessons.length,
      completedCount: course.lessons.filter((lesson) => completedLessonIds.has(lesson.id)).length,
      ratingAverage: rating.average,
      ratingCount: rating.count,
    };
  });
}

export type CourseMeta = {
  title: string;
  description: string | null;
};

/** Public metadata for a published course (no learner data). */
export async function getPublishedCourseMeta(slug: string): Promise<CourseMeta | null> {
  const course = await prisma.course.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: { title: true, description: true },
  });
  return course;
}

export type LessonMeta = {
  title: string;
  content: string;
  courseTitle: string;
};

/** Public metadata for a lesson inside a published course (no learner data). */
export async function getPublishedLessonMeta(
  courseSlug: string,
  lessonSlug: string,
): Promise<LessonMeta | null> {
  const lesson = await prisma.lesson.findFirst({
    where: {
      slug: lessonSlug,
      course: { slug: courseSlug, status: "PUBLISHED" },
    },
    select: {
      title: true,
      content: true,
      course: { select: { title: true } },
    },
  });
  if (!lesson) return null;
  return {
    title: lesson.title,
    content: lesson.content,
    courseTitle: lesson.course.title,
  };
}

export type CourseDetail = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  enrolled: boolean;
  lessons: {
    id: string;
    slug: string;
    title: string;
    order: number;
    xpReward: number;
    questionCount: number;
    completed: boolean;
  }[];
};

export async function getCourseDetail(
  slug: string,
  userId: string,
): Promise<CourseDetail | null> {
  const course = await prisma.course.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      lessons: {
        orderBy: { order: "asc" },
        select: {
          id: true,
          slug: true,
          title: true,
          order: true,
          xpReward: true,
          questions: { select: { variant: true } },
        },
      },
      enrollments: { where: { userId }, select: { id: true } },
    },
  });

  if (!course) return null;

  const completedAttempts = await prisma.lessonAttempt.findMany({
    where: {
      userId,
      completedAt: { not: null },
      lesson: { courseId: course.id },
    },
    select: { lessonId: true },
  });
  const completedLessonIds = new Set(completedAttempts.map((attempt) => attempt.lessonId));

  return {
    id: course.id,
    slug: course.slug,
    title: course.title,
    description: course.description,
    enrolled: course.enrollments.length > 0,
    lessons: course.lessons.map(({ questions, ...lesson }) => {
      const counts = new Map<number, number>();
      for (const question of questions) {
        counts.set(question.variant, (counts.get(question.variant) ?? 0) + 1);
      }

      return {
        ...lesson,
        questionCount: counts.size > 0 ? Math.max(...counts.values()) : 0,
        completed: completedLessonIds.has(lesson.id),
      };
    }),
  };
}

export type LearnerLesson = {
  id: string;
  slug: string;
  title: string;
  content: string;
  xpReward: number;
  course: { slug: string; title: string };
  /** Which question variant this visit serves. */
  variant: number;
  /** How many equivalent variants the lesson has. */
  variantCount: number;
  questions: {
    id: string;
    type: "SINGLE_CHOICE" | "TRUE_FALSE" | "FILL_BLANK" | "SHORT_TEXT";
    prompt: string;
    options: { id: string; text: string }[];
  }[];
  nextLesson: { slug: string; title: string } | null;
};

/**
 * Lesson data for the learner. Deliberately excludes `isCorrect` and
 * `explanation`: the answer key and the explanation are only returned after
 * the attempt is scored on the server.
 *
 * The served variant rotates with the learner's attempt count so repeat visits
 * see a different (equivalent) question set.
 */
export async function getLessonForLearner(
  courseSlug: string,
  lessonSlug: string,
  userId: string,
): Promise<LearnerLesson | null> {
  const lesson = await prisma.lesson.findFirst({
    where: {
      slug: lessonSlug,
      course: { slug: courseSlug, status: "PUBLISHED" },
    },
    select: {
      id: true,
      slug: true,
      title: true,
      content: true,
      xpReward: true,
      order: true,
      course: { select: { slug: true, title: true } },
      questions: {
        orderBy: [{ variant: "asc" }, { order: "asc" }],
        select: {
          id: true,
          type: true,
          prompt: true,
          variant: true,
          options: {
            orderBy: { order: "asc" },
            select: { id: true, text: true },
          },
        },
      },
    },
  });

  if (!lesson) return null;

  const variants = [...new Set(lesson.questions.map((question) => question.variant))]
    .sort((a, b) => a - b);
  const variantCount = variants.length;

  const attemptCount = await prisma.lessonAttempt.count({
    where: { userId, lessonId: lesson.id },
  });
  const variant =
    variantCount > 0 ? variants[pickVariant(attemptCount, variantCount) - 1] : 1;

  const next = await prisma.lesson.findFirst({
    where: { course: { slug: courseSlug }, order: { gt: lesson.order } },
    orderBy: { order: "asc" },
    select: { slug: true, title: true },
  });

  return {
    id: lesson.id,
    slug: lesson.slug,
    title: lesson.title,
    content: lesson.content,
    xpReward: lesson.xpReward,
    course: lesson.course,
    variant,
    variantCount,
    questions: lesson.questions
      .filter((question) => question.variant === variant)
      .map((question) => ({
        id: question.id,
        type: question.type,
        prompt: question.prompt,
        options: question.options,
      })),
    nextLesson: next,
  };
}
