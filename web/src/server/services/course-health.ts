import "server-only";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  APP_TIME_ZONE,
  addDays,
  localDayKey,
  localDayStart,
  zonedDayStart,
} from "@/domain/local-day";
import {
  courseHealth,
  selectAtRiskStudents,
  sortLessonsByCompletion,
  type CourseHealthVerdict,
  type LessonCompletionRow,
  type RiskStudent,
} from "@/domain/authoring/course-health";

/**
 * Read-only health report for one course (teacher page).
 *
 * Every query is filtered to this course's id or its lessons, so the page
 * never scans unrelated courses. Aggregation happens in PostgreSQL; only the
 * grouped rows (one per lesson, one day, one at-risk student) come back.
 * It uses existing tables only: each row of `LessonAttempt` is the fact that a
 * student opened and submitted that lesson's quiz.
 *
 * Score averages are taken over each learner's best attempt per lesson, so a
 * student who retries many times cannot pull the course average up or down.
 * Trend days use the viewer's time zone (the same zone as their streaks).
 */

export class CourseHealthError extends Error {
  constructor(
    readonly code: "not_found" | "forbidden",
    message: string,
  ) {
    super(message);
    this.name = "CourseHealthError";
  }
}

export type CourseHealthView = {
  course: {
    id: string;
    slug: string;
    title: string;
    status: string;
    lessons: { id: string; slug: string; title: string }[];
  };
  enrolled: number;
  activeLast7Days: number;
  averageScorePercent: number | null;
  health: CourseHealthVerdict;
  lessons: LessonCompletionRow[];
  trend: { day: string; completed: number }[];
  atRisk: RiskStudent[];
  atRiskTotal: number;
  atRiskRemaining: number;
};

type LessonStatsRow = {
  lessonId: string;
  title: string;
  slug: string;
  order: number;
  opened: number;
  finished: number;
  averageRatio: number | null;
};

export async function getCourseHealth(
  slug: string,
  actor: { id: string; role: Role },
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<CourseHealthView> {
  const course = await prisma.course.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      title: true,
      status: true,
      authorId: true,
      lessons: {
        orderBy: { order: "asc" },
        select: { id: true, slug: true, title: true },
      },
    },
  });

  if (!course) {
    throw new CourseHealthError("not_found", "این دوره پیدا نشد.");
  }

  if (actor.role !== "ADMIN" && course.authorId !== actor.id) {
    throw new CourseHealthError("forbidden", "این دوره متعلق به تو نیست.");
  }

  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const trendStart = zonedDayStart(
    addDays(localDayStart(now, timeZone), -13),
    timeZone,
  );
  const courseId = course.id;

  const [enrolled, lessonStats, activeRows, averageRows, trendRows, riskRows] =
    await Promise.all([
      prisma.enrollment.count({ where: { courseId } }),
      prisma.$queryRaw<LessonStatsRow[]>`
        SELECT l."id" AS "lessonId",
               l."title" AS "title",
               l."slug" AS "slug",
               l."order" AS "order",
               COALESCE(o."opened", 0)::int AS "opened",
               COALESCE(o."finished", 0)::int AS "finished",
               b."averageRatio" AS "averageRatio"
        FROM "Lesson" l
        LEFT JOIN (
          SELECT "lessonId",
                 COUNT(DISTINCT "userId")::int AS "opened",
                 COUNT(DISTINCT "userId") FILTER (WHERE "completedAt" IS NOT NULL)::int
                   AS "finished"
          FROM "LessonAttempt"
          GROUP BY "lessonId"
        ) o ON o."lessonId" = l."id"
        LEFT JOIN (
          SELECT per."lessonId", AVG(per."ratio") AS "averageRatio"
          FROM (
            SELECT a."lessonId",
                   a."userId",
                   MAX(a."score"::float / NULLIF(a."maxScore", 0)) AS "ratio"
            FROM "LessonAttempt" a
            JOIN "Lesson" li ON li."id" = a."lessonId"
            WHERE li."courseId" = ${courseId}
              AND a."completedAt" IS NOT NULL
              AND a."maxScore" > 0
            GROUP BY a."lessonId", a."userId"
          ) per
          GROUP BY per."lessonId"
        ) b ON b."lessonId" = l."id"
        WHERE l."courseId" = ${courseId}
      `,
      prisma.$queryRaw<{ active: number }[]>`
        SELECT COUNT(DISTINCT a."userId")::int AS "active"
        FROM "LessonAttempt" a
        JOIN "Lesson" l ON l."id" = a."lessonId"
        WHERE l."courseId" = ${courseId}
          AND a."createdAt" >= ${weekAgo}
      `,
      prisma.$queryRaw<{ average: number | null }[]>`
        SELECT AVG(per."ratio") AS "average"
        FROM (
          SELECT a."userId",
                 a."lessonId",
                 MAX(a."score"::float / NULLIF(a."maxScore", 0)) AS "ratio"
          FROM "LessonAttempt" a
          JOIN "Lesson" l ON l."id" = a."lessonId"
          WHERE l."courseId" = ${courseId}
            AND a."completedAt" IS NOT NULL
            AND a."maxScore" > 0
          GROUP BY a."userId", a."lessonId"
        ) per
      `,
      prisma.$queryRaw<{ day: string; completed: number }[]>`
        SELECT to_char(
                 (a."completedAt" AT TIME ZONE ${timeZone})::date,
                 'YYYY-MM-DD'
               ) AS "day",
               COUNT(*)::int AS "completed"
        FROM "LessonAttempt" a
        JOIN "Lesson" l ON l."id" = a."lessonId"
        WHERE l."courseId" = ${courseId}
          AND a."completedAt" >= ${trendStart}
        GROUP BY 1
        ORDER BY 1
      `,
      prisma.$queryRaw<
        { userId: string; name: string | null; lastActivityAt: Date }[]
      >`
        SELECT e."userId" AS "userId",
               u."name" AS "name",
               COALESCE(MAX(a."createdAt"), e."createdAt") AS "lastActivityAt"
        FROM "Enrollment" e
        LEFT JOIN "Lesson" l ON l."courseId" = e."courseId"
        LEFT JOIN "LessonAttempt" a
          ON a."lessonId" = l."id" AND a."userId" = e."userId"
        LEFT JOIN "User" u ON u."id" = e."userId"
        WHERE e."courseId" = ${courseId}
        GROUP BY e."userId", u."name", e."createdAt"
        HAVING COALESCE(MAX(a."createdAt"), e."createdAt") <= ${weekAgo}
        ORDER BY "lastActivityAt" ASC
      `,
    ]);

  const lessons: LessonCompletionRow[] = sortLessonsByCompletion(
    lessonStats.map((row) => ({
      lessonId: row.lessonId,
      title: row.title,
      slug: row.slug,
      order: row.order,
      opened: row.opened,
      finished: row.finished,
      averageScorePercent:
        row.averageRatio === null
          ? null
          : Math.round(row.averageRatio * 1000) / 10,
    })),
  );

  const averageScore =
    averageRows[0]?.average === null || averageRows[0]?.average === undefined
      ? null
      : Math.round(averageRows[0].average * 1000) / 10;

  const activeLast7Days = activeRows[0]?.active ?? 0;
  const health = courseHealth({
    enrolled,
    activeLast7Days,
    averageScorePercent: averageScore,
  });

  const countsByDay = new Map(trendRows.map((row) => [row.day, row.completed]));
  const trend = Array.from({ length: 14 }, (_, index) => {
    const day = localDayKey(
      addDays(localDayStart(now, timeZone), index - 13),
      timeZone,
    );
    return { day, completed: countsByDay.get(day) ?? 0 };
  });

  const atRisk = selectAtRiskStudents(riskRows, now);

  return {
    course: {
      id: course.id,
      slug: course.slug,
      title: course.title,
      status: course.status,
      lessons: course.lessons,
    },
    enrolled,
    activeLast7Days,
    averageScorePercent: averageScore,
    health,
    lessons,
    trend,
    atRisk: atRisk.students,
    atRiskTotal: atRisk.total,
    atRiskRemaining: atRisk.remaining,
  };
}
