import "server-only";
import type { QuestKind, QuestStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { addDays, localDayStart } from "@/domain/local-day";
import {
  planDailyQuests,
  selectWeakLessons,
  WEAK_TOPIC_RULE,
  type AnswerHistoryRow,
} from "@/domain/gamification/quests";

export type QuestCard = {
  code: string;
  kind: QuestKind;
  title: string;
  description: string;
  lessonTitle: string | null;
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

const DAY_MS = 24 * 60 * 60 * 1000;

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
      lesson: { select: { title: true } },
    },
  });
}

async function loadWeakLessons(userId: string, now: Date) {
  const cutoff = new Date(now.getTime() - WEAK_TOPIC_RULE.windowDays * DAY_MS);

  const attempts = await prisma.lessonAttempt.findMany({
    where: {
      userId,
      completedAt: { not: null },
      createdAt: { gte: cutoff },
      lesson: { course: { published: true } },
    },
    select: {
      createdAt: true,
      lessonId: true,
      lesson: { select: { title: true } },
      answers: { select: { isCorrect: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const rows: AnswerHistoryRow[] = attempts.flatMap((attempt) =>
    attempt.answers.map((answer) => ({
      lessonId: attempt.lessonId,
      lessonTitle: attempt.lesson.title,
      isCorrect: answer.isCorrect,
      answeredAt: attempt.createdAt,
    })),
  );

  return selectWeakLessons(rows, now);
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
): Promise<QuestBoard> {
  const day = localDayStart(now);
  let rows = await loadQuestRows(userId, day);

  if (rows.length === 0) {
    const weakLessons = await loadWeakLessons(userId, now);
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
        expiresAt: addDays(day, 1),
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
      target: row.target,
      progress: Math.min(row.progress, row.target),
      rewardXp: row.rewardXp,
      paidXp: row.paidXp,
      status: row.status,
    })),
  };
}
