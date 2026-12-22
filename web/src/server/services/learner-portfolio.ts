import "server-only";
import { prisma } from "@/lib/prisma";
import { APP_TIME_ZONE } from "@/domain/local-day";
import {
  PORTFOLIO_CAVEAT,
  evaluatePortfolio,
  type LessonEvidenceRubric,
  type PortfolioEvidenceKind,
  type PortfolioEvidenceRow,
  type PortfolioHelpLevel,
  type PortfolioRubricSummary,
} from "@/domain/learning/portfolio";

/**
 * Read-only portfolio evidence rubric service (Package C3). Reads all persisted
 * `LearningEvidence` rows for published lessons and evaluates the fixed rubric;
 * it never writes XP, mastery, streaks, badges or access rows.
 */

export type PortfolioLessonView = {
  id: string;
  slug: string;
  title: string;
  order: number;
  courseSlug: string;
  courseTitle: string;
  rubric: LessonEvidenceRubric;
};

export type PortfolioCourseView = {
  slug: string;
  title: string;
  lessons: PortfolioLessonView[];
  withEvidenceCount: number;
};

export type LearnerPortfolio = {
  courses: PortfolioCourseView[];
  summary: PortfolioRubricSummary;
  caveat: string;
};

export async function getLearnerPortfolio(
  userId: string,
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<LearnerPortfolio> {
  const [courses, evidence] = await Promise.all([
    prisma.course.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { createdAt: "asc" },
      select: {
        slug: true,
        title: true,
        lessons: {
          orderBy: { order: "asc" },
          select: { id: true, slug: true, title: true, order: true },
        },
      },
    }),
    prisma.learningEvidence.findMany({
      where: {
        userId,
        occurredAt: { lte: now },
        lesson: { course: { status: "PUBLISHED" } },
      },
      orderBy: [{ occurredAt: "asc" }, { id: "asc" }],
      select: {
        lessonId: true,
        questionId: true,
        kind: true,
        source: true,
        isCorrect: true,
        helpLevel: true,
        occurredAt: true,
      },
    }),
  ]);

  const rows: PortfolioEvidenceRow[] = evidence.map((row) => ({
    lessonId: row.lessonId,
    questionId: row.questionId,
    kind: row.kind as PortfolioEvidenceKind,
    source: row.source,
    isCorrect: row.isCorrect,
    helpLevel: row.helpLevel as PortfolioHelpLevel,
    occurredAt: row.occurredAt,
  }));

  const lessons = courses.flatMap((course) =>
    course.lessons.map((lesson) => ({ lessonId: lesson.id })),
  );
  const { rubrics, summary } = evaluatePortfolio(lessons, rows, { timeZone });
  const rubricByLesson = new Map(
    rubrics.map((rubric) => [rubric.lessonId, rubric] as const),
  );

  const courseViews: PortfolioCourseView[] = courses.map((course) => {
    const lessonViews: PortfolioLessonView[] = course.lessons.map((lesson) => ({
      id: lesson.id,
      slug: lesson.slug,
      title: lesson.title,
      order: lesson.order,
      courseSlug: course.slug,
      courseTitle: course.title,
      rubric:
        rubricByLesson.get(lesson.id) ??
        evaluatePortfolio([{ lessonId: lesson.id }], [], { timeZone }).rubrics[0]!,
    }));
    return {
      slug: course.slug,
      title: course.title,
      lessons: lessonViews,
      withEvidenceCount: lessonViews.filter(
        (lesson) => lesson.rubric.evidenceCount > 0,
      ).length,
    };
  });

  return {
    courses: courseViews,
    summary,
    caveat: PORTFOLIO_CAVEAT,
  };
}
