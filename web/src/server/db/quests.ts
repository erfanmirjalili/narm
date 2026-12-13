import "server-only";
import type { QuestKind, QuestStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  addDays,
  APP_TIME_ZONE,
  localDayStart,
  zonedDayStart,
} from "@/domain/local-day";
import { planDailyQuests } from "@/domain/gamification/quests";
import { getWeakLessons } from "@/server/db/adaptive";

export type QuestCard = {
  code: string;
  kind: QuestKind;
  title: string;
  description: string;
  lessonTitle: string | null;
  /** Deep link to the linked lesson, when the quest targets one. */
  lessonHref: string | null;
  target: number;
  progress: number;
  rewardXp: number;
  paidXp: number;
  status: QuestStatus;
};

export type QuestBoard = {
  day: Date;
  quests: QuestCard[];
};

async function loadQuestRows(userId: string, day: Date) {
  return prisma.quest.findMany({
    where: { userId, day },
    // Slot order: focus (50) → practice (30) → variety (20).
    orderBy: [{ rewardXp: "desc" }, { code: "asc" }],
    select: {
      code: true,
      kind: true,
      title: true,
      description: true,
      target: true,
      progress: true,
      rewardXp: true,
      paidXp: true,
      status: true,
      lesson: {
        select: {
          title: true,
          slug: true,
          course: { select: { slug: true } },
        },
      },
    },
  });
}

/**
 * Today's three quests, created lazily on first read.
 *
 * `createMany` + `skipDuplicates` keeps two simultaneous dashboard loads from
 * producing two sets; the unique `(userId, day, code)` key is the guard.
 */
export async function getQuestBoard(
  userId: string,
  now = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<QuestBoard> {
  const day = localDayStart(now, timeZone);
  let rows = await loadQuestRows(userId, day);

  if (rows.length === 0) {
    const weakLessons = await getWeakLessons(userId, now);
    const planned = planDailyQuests({ weakLessons });

    await prisma.quest.createMany({
      data: planned.map((quest) => ({
        userId,
        day,
        code: quest.code,
        kind: quest.kind,
        title: quest.title,
        description: quest.description,
        lessonId: quest.lessonId,
        target: quest.target,
        rewardXp: quest.rewardXp,
        // Real instant of the learner's next local midnight, so the quest
        // expires exactly when their day ends (not at UTC midnight).
        expiresAt: zonedDayStart(addDays(day, 1), timeZone),
      })),
      skipDuplicates: true,
    });

    rows = await loadQuestRows(userId, day);
  }

  return {
    day,
    quests: rows.map((row) => ({
      code: row.code,
      kind: row.kind,
      title: row.title,
      description: row.description,
      lessonTitle: row.lesson?.title ?? null,
      lessonHref: row.lesson
        ? `/courses/${row.lesson.course.slug}/lessons/${row.lesson.slug}`
        : null,
      target: row.target,
      progress: Math.min(row.progress, row.target),
      rewardXp: row.rewardXp,
      paidXp: row.paidXp,
      status: row.status,
    })),
  };
}
