import "server-only";
import { prisma } from "@/lib/prisma";

export type CourseSummary = {
  slug: string;
  title: string;
  description: string | null;
  lessonCount: number;
  completedCount: number;
};

export async function listPublishedCourses(userId: string): Promise<CourseSummary[]> {
  const courses = await prisma.course.findMany({
    where: { published: true },
    orderBy: { createdAt: "asc" },
    select: {
      slug: true,
      title: true,
      description: true,
      lessons: { select: { id: true } },
    },
  });

  const completedRows = await prisma.lessonAttempt.findMany({
    where: {
      userId,
      completedAt: { not: null },
      lesson: { course: { published: true } },
    },
    distinct: ["lessonId"],
    select: { lessonId: true },
  });
  const completedLessonIds = new Set(completedRows.map((row) => row.lessonId));

  return courses.map((course) => ({
    slug: course.slug,
    title: course.title,
    description: course.description,
    lessonCount: course.lessons.length,
    completedCount: course.lessons.filter((lesson) => completedLessonIds.has(lesson.id)).length,
  }));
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
    where: { slug, published: true },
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
          _count: { select: { questions: true } },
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
    lessons: course.lessons.map(({ _count, ...lesson }) => ({
      ...lesson,
      questionCount: _count.questions,
      completed: completedLessonIds.has(lesson.id),
    })),
  };
}

export type LearnerLesson = {
  id: string;
  slug: string;
  title: string;
  content: string;
  xpReward: number;
  course: { slug: string; title: string };
  questions: {
    id: string;
    type: "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_TEXT";
    prompt: string;
    options: { id: string; text: string }[];
  }[];
  nextLesson: { slug: string; title: string } | null;
};

/**
 * Lesson data for the learner. Deliberately excludes `isCorrect` and
 * `explanation`: the answer key and the explanation are only returned after
 * the attempt is scored on the server.
 */
export async function getLessonForLearner(
  courseSlug: string,
  lessonSlug: string,
): Promise<LearnerLesson | null> {
  const lesson = await prisma.lesson.findFirst({
    where: {
      slug: lessonSlug,
      course: { slug: courseSlug, published: true },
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
        orderBy: { order: "asc" },
        select: {
          id: true,
          type: true,
          prompt: true,
          options: {
            orderBy: { order: "asc" },
            select: { id: true, text: true },
          },
        },
      },
    },
  });

  if (!lesson) return null;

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
    questions: lesson.questions,
    nextLesson: next,
  };
}
