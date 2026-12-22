import "server-only";
import { getCourseDetail, type CourseDetail } from "@/server/db/courses";
import { getMasteryMap } from "@/server/db/mastery";
import {
  buildCoursePath,
  type CoursePathView,
} from "@/domain/learning/course-path";
import type { MasterySummary } from "@/domain/learning/mastery";

export type CoursePathData = {
  course: CourseDetail;
  path: CoursePathView;
};

/**
 * Course detail plus the advisory station map. Crosses completed attempts
 * (from the course detail) with recent mastery evidence; nothing is locked.
 */
export async function getCoursePath(
  slug: string,
  userId: string,
  now: Date = new Date(),
): Promise<CoursePathData | null> {
  const [course, masteryMap] = await Promise.all([
    getCourseDetail(slug, userId),
    getMasteryMap(userId, now),
  ]);
  if (!course) return null;

  const masteryCourse = masteryMap.courses.find((item) => item.slug === course.slug);
  const masteryByLessonId = new Map<string, MasterySummary>(
    (masteryCourse?.lessons ?? []).map((lesson) => [lesson.id, lesson.mastery]),
  );
  const completedLessonIds = new Set(
    course.lessons.filter((lesson) => lesson.completed).map((lesson) => lesson.id),
  );

  return {
    course,
    path: buildCoursePath({
      lessons: course.lessons,
      completedLessonIds,
      masteryByLessonId,
    }),
  };
}
