import "server-only";
import { prisma } from "@/lib/prisma";
import {
  MASTERY_WINDOW_DAYS,
  masteryByLesson,
  type MasterySummary,
} from "@/domain/learning/mastery";

const DAY_MS = 24 * 60 * 60 * 1000;

export type MasteryLessonView = {
  id: string;
  slug: string;
  title: string;
  order: number;
  mastery: MasterySummary;
};

export type MasteryCourseView = {
  slug: string;
  title: string;
  description: string | null;
  lessons: MasteryLessonView[];
  secureCount: number;
  practicingCount: number;
  newCount: number;
};

export type MasteryMapData = {
  windowDays: number;
  courses: MasteryCourseView[];
  totals: {
    lessons: number;
    secure: number;
    practicing: number;
    new: number;
  };
};

function emptyMastery(): MasterySummary {
  return {
    status: "new",
    score: 0,
    evidenceCount: 0,
    delayedCorrect: 0,
    lastEvidenceAt: null,
  };
}

/**
 * Read-only course map built from `LearningEvidence`. It never writes XP,
 * unlocks/locks content or affects streaks; it is an advisory view for the
 * learner.
 */
export async function getMasteryMap(
  userId: string,
  now = new Date(),
): Promise<MasteryMapData> {
  const cutoff = new Date(now.getTime() - MASTERY_WINDOW_DAYS * DAY_MS);

  const [courses, rows] = await Promise.all([
    prisma.course.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { createdAt: "asc" },
      select: {
        slug: true,
        title: true,
        description: true,
        lessons: {
          orderBy: { order: "asc" },
          select: { id: true, slug: true, title: true, order: true },
        },
      },
    }),
    prisma.learningEvidence.findMany({
      where: {
        userId,
        occurredAt: { gte: cutoff, lte: now },
      },
      select: {
        lessonId: true,
        kind: true,
        isCorrect: true,
        helpLevel: true,
        occurredAt: true,
      },
    }),
  ]);

  const masteryByLessonId = masteryByLesson(
    rows.map((row) => ({
      lessonId: row.lessonId,
      kind: row.kind,
      isCorrect: row.isCorrect,
      helpLevel: row.helpLevel,
      occurredAt: row.occurredAt,
    })),
    now,
  );

  const totals = { lessons: 0, secure: 0, practicing: 0, new: 0 };

  const courseViews: MasteryCourseView[] = courses.map((course) => {
    let secureCount = 0;
    let practicingCount = 0;
    let newCount = 0;

    const lessons: MasteryLessonView[] = course.lessons.map((lesson) => {
      const mastery = masteryByLessonId.get(lesson.id) ?? emptyMastery();
      if (mastery.status === "secure") secureCount += 1;
      else if (mastery.status === "practicing") practicingCount += 1;
      else newCount += 1;

      totals.lessons += 1;
      if (mastery.status === "secure") totals.secure += 1;
      else if (mastery.status === "practicing") totals.practicing += 1;
      else totals.new += 1;

      return {
        id: lesson.id,
        slug: lesson.slug,
        title: lesson.title,
        order: lesson.order,
        mastery,
      };
    });

    return {
      slug: course.slug,
      title: course.title,
      description: course.description,
      lessons,
      secureCount,
      practicingCount,
      newCount,
    };
  });

  return {
    windowDays: MASTERY_WINDOW_DAYS,
    courses: courseViews,
    totals,
  };
}
