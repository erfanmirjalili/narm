/**
 * Course path chapters (Priority 3 simplification).
 *
 * The course page groups its lessons into four readable chapters with a
 * checkpoint at the end of each. Grouping is purely presentational: every
 * station keeps its existing status and nothing is locked.
 */

export type ChapterStation = {
  lessonId: string;
  status: "completed" | "current" | "upcoming";
};

export type CourseChapter = {
  index: number;
  title: string;
  description: string;
  startIndex: number;
  /** Exclusive end index into the original lesson list. */
  endIndex: number;
  lessonIds: string[];
  /** The last station of the chapter; a milestone to check understanding. */
  checkpointLessonId: string | null;
  completedCount: number;
  totalCount: number;
  allCompleted: boolean;
};

const CHAPTER_COPY: readonly { title: string; description: string }[] = [
  {
    title: "پایه‌های مقیاس",
    description: "از مقیاس‌پذیری تا صف پیام؛ ساختن ستون‌های یک سیستم پایدار.",
  },
  {
    title: "داده و توزیع",
    description: "پایگاه داده، شاردینگ، تکرارپذیری و مصالحه‌های CAP.",
  },
  {
    title: "لبه و تاب‌آوری",
    description: "CDN، محدودسازی نرخ، API Gateway و مشاهده‌پذیری.",
  },
  {
    title: "سیستم‌های پیشرفته",
    description: "تراکنش‌های توزیع‌شده، امنیت، زمان واقعی و جست‌وجو.",
  },
];

export const COURSE_CHAPTER_SIZE = 4;

export function buildCourseChapters(
  lessons: readonly { id: string }[],
  stations: readonly ChapterStation[],
  chapterSize: number = COURSE_CHAPTER_SIZE,
): CourseChapter[] {
  const size = Math.max(1, Math.floor(chapterSize));
  const statusById = new Map(stations.map((station) => [station.lessonId, station.status]));
  const chapters: CourseChapter[] = [];

  for (let start = 0, index = 0; start < lessons.length; start += size, index += 1) {
    const slice = lessons.slice(start, start + size);
    const copy = CHAPTER_COPY[index] ?? {
      title: `فصل ${index + 1}`,
      description: "ادامهٔ مسیر طراحی سیستم با درس‌های تازه.",
    };
    const completedCount = slice.filter(
      (lesson) => statusById.get(lesson.id) === "completed",
    ).length;

    chapters.push({
      index,
      title: copy.title,
      description: copy.description,
      startIndex: start,
      endIndex: start + slice.length,
      lessonIds: slice.map((lesson) => lesson.id),
      checkpointLessonId: slice.length > 0 ? slice[slice.length - 1]!.id : null,
      completedCount,
      totalCount: slice.length,
      allCompleted: slice.length > 0 && completedCount === slice.length,
    });
  }

  return chapters;
}
