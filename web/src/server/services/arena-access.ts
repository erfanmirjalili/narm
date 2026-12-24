import "server-only";
import { prisma } from "@/lib/prisma";
import {
  arenaLessonKey,
  evaluateArenaScenarioAccess,
  type ArenaScenarioAccessState,
} from "@/domain/arena/access";
import { LEARNER_ARENA_SCENARIOS } from "@/domain/arena/catalog";
import type { ArenaScenario } from "@/domain/arena/types";

export type ArenaScenarioRecord = {
  bestScore: number | null;
  attempts: number;
  latest: {
    code: string;
    score: number;
    createdAt: Date;
  } | null;
};

export type LearnerArenaOverview = {
  accessBySlug: Record<string, ArenaScenarioAccessState>;
  recordsBySlug: Record<string, ArenaScenarioRecord>;
};

/**
 * Completed lessons of published courses, keyed by `courseSlug/lessonSlug`.
 * Only persisted `LessonAttempt.completedAt` rows count, matching how the rest
 * of the app defines lesson completion.
 */
export async function getCompletedArenaLessonKeys(
  userId: string,
): Promise<Set<string>> {
  const rows = await prisma.lessonAttempt.findMany({
    where: {
      userId,
      completedAt: { not: null },
      lesson: { course: { status: "PUBLISHED" } },
    },
    distinct: ["lessonId"],
    select: {
      lessonId: true,
      lesson: {
        select: {
          slug: true,
          course: { select: { slug: true } },
        },
      },
    },
  });

  return new Set(
    rows.map((row) =>
      arenaLessonKey(row.lesson.course.slug, row.lesson.slug),
    ),
  );
}

/** Best score, attempt count and latest saved result per learner scenario. */
export async function getArenaScenarioRecords(
  userId: string,
): Promise<Record<string, ArenaScenarioRecord>> {
  const scenarioSlugs = LEARNER_ARENA_SCENARIOS.map(
    (scenario) => scenario.slug,
  );
  const rows = await prisma.savedArenaResult.findMany({
    where: { userId, scenarioSlug: { in: scenarioSlugs } },
    orderBy: { createdAt: "desc" },
    select: {
      scenarioSlug: true,
      code: true,
      score: true,
      createdAt: true,
    },
  });

  const records: Record<string, ArenaScenarioRecord> = {};
  for (const row of rows) {
    const current = records[row.scenarioSlug];
    if (!current) {
      records[row.scenarioSlug] = {
        bestScore: row.score,
        attempts: 1,
        latest: {
          code: row.code,
          score: row.score,
          createdAt: row.createdAt,
        },
      };
      continue;
    }
    current.attempts += 1;
    current.bestScore =
      current.bestScore === null
        ? row.score
        : Math.max(current.bestScore, row.score);
  }
  return records;
}

/** Unlock state for one scenario, computed from persisted lesson completion. */
export async function getArenaScenarioAccess(
  userId: string,
  scenario: ArenaScenario,
): Promise<ArenaScenarioAccessState> {
  if (scenario.access === "PUBLIC") {
    return evaluateArenaScenarioAccess(scenario, new Set());
  }
  const completed = await getCompletedArenaLessonKeys(userId);
  return evaluateArenaScenarioAccess(scenario, completed);
}

/** Everything the hub needs for the signed-in learner's scenario cards. */
export async function getLearnerArenaOverview(
  userId: string,
): Promise<LearnerArenaOverview> {
  const [completedLessonKeys, recordsBySlug] = await Promise.all([
    getCompletedArenaLessonKeys(userId),
    getArenaScenarioRecords(userId),
  ]);

  const accessBySlug: Record<string, ArenaScenarioAccessState> = {};
  for (const scenario of LEARNER_ARENA_SCENARIOS) {
    accessBySlug[scenario.slug] = evaluateArenaScenarioAccess(
      scenario,
      completedLessonKeys,
    );
  }

  return { accessBySlug, recordsBySlug };
}
