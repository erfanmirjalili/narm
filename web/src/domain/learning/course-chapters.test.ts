import { describe, expect, it } from "vitest";
import {
  buildCourseChapters,
  COURSE_CHAPTER_SIZE,
} from "./course-chapters";

const lessons = Array.from({ length: 10 }, (_, index) => ({ id: `l${index + 1}` }));

describe("buildCourseChapters", () => {
  it("groups lessons into four-lesson chapters with a checkpoint at the end", () => {
    const stations = lessons.map((lesson, index) => ({
      lessonId: lesson.id,
      status: index < 5 ? ("completed" as const) : ("upcoming" as const),
    }));

    const chapters = buildCourseChapters(lessons, stations);

    expect(COURSE_CHAPTER_SIZE).toBe(4);
    expect(chapters).toHaveLength(3);
    expect(chapters[0]).toMatchObject({
      index: 0,
      title: "پایه‌های مقیاس",
      startIndex: 0,
      endIndex: 4,
      lessonIds: ["l1", "l2", "l3", "l4"],
      checkpointLessonId: "l4",
      completedCount: 4,
      totalCount: 4,
      allCompleted: true,
    });
    expect(chapters[1]).toMatchObject({
      startIndex: 4,
      endIndex: 8,
      checkpointLessonId: "l8",
      completedCount: 1,
      totalCount: 4,
      allCompleted: false,
    });
    expect(chapters[2]).toMatchObject({
      startIndex: 8,
      endIndex: 10,
      lessonIds: ["l9", "l10"],
      checkpointLessonId: "l10",
      completedCount: 0,
      totalCount: 2,
      allCompleted: false,
    });
  });

  it("handles an empty course without inventing chapters", () => {
    expect(buildCourseChapters([], [])).toEqual([]);
  });
});
