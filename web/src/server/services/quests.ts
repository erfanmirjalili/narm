import "server-only";
import type { Prisma } from "@prisma/client";
import { XP_REASONS } from "@/domain/gamification/rules";
import { questProgressGain } from "@/domain/gamification/quests";

export type QuestCompletion = {
  code: string;
  title: string;
  /** XP actually paid for this quest (0 when the daily cap was exhausted). */
  paidXp: number;
};

export type QuestProgress = {
  code: string;
  title: string;
  /** Progress after this attempt, clamped to `target`. */
  progress: number;
  target: number;
  /** True when this attempt pushed the quest over its target. */
  completed: boolean;
};

export type QuestAward = {
  /** XP actually paid, clamped by the remaining daily cap. */
  paidXp: number;
  /** XP the completed quests promised before the cap was applied. */
  rawXp: number;
  /** True when the daily cap reduced at least one quest payout. */
  capped: boolean;
  completed: QuestCompletion[];
  /** Quests that gained progress from this attempt, finished or not. */
  advanced: QuestProgress[];
};

/**
 * Applies one submitted attempt to today's pending quests inside the attempt
 * transaction.
 *
 * - Progress is an atomic increment, so two concurrent attempts cannot lose an
 *   update.
 * - Only the transaction that wins the `PENDING → COMPLETED` transition writes
 *   the `XpEvent`, so quest XP is paid at most once per quest.
 * - XP is clamped to the remaining daily cap, exactly like quiz and daily
 *   rewards. A quest the cap cannot pay is still completed with `paidXp = 0`.
 * - A quest whose `expiresAt` has passed is left untouched (yesterday's quests
 *   can never be finished late).
 */
export async function applyAttemptToQuests(
  tx: Prisma.TransactionClient,
  input: {
    userId: string;
    lessonId: string;
    correctAnswers: number;
    now: Date;
    /** Local day start of the attempt. */
    day: Date;
    /** Cap space left after this attempt's quiz and daily rewards. */
    capRemaining: number;
  },
): Promise<QuestAward> {
  const quests = await tx.quest.findMany({
    where: { userId: input.userId, day: input.day, status: "PENDING" },
    orderBy: [{ rewardXp: "desc" }, { code: "asc" }],
    select: {
      id: true,
      code: true,
      title: true,
      kind: true,
      lessonId: true,
      target: true,
      rewardXp: true,
    },
  });

  if (quests.length === 0) {
    return { paidXp: 0, rawXp: 0, capped: false, completed: [], advanced: [] };
  }

  let capRemaining = Math.max(0, Math.trunc(input.capRemaining));
  let paidXp = 0;
  let rawXp = 0;
  let capped = false;
  const completed: QuestCompletion[] = [];
  const advanced: QuestProgress[] = [];

  for (const quest of quests) {
    const gain = questProgressGain(quest, {
      lessonId: input.lessonId,
      correctAnswers: input.correctAnswers,
      finished: true,
    });
    if (gain <= 0) continue;

    const advancedRow = await tx.quest.updateMany({
      where: { id: quest.id, status: "PENDING", expiresAt: { gt: input.now } },
      data: { progress: { increment: gain } },
    });
    if (advancedRow.count === 0) continue;

    const current = await tx.quest.findUniqueOrThrow({
      where: { id: quest.id },
      select: { progress: true, target: true },
    });
    const progress = Math.min(current.progress, current.target);
    advanced.push({
      code: quest.code,
      title: quest.title,
      progress,
      target: current.target,
      completed: current.progress >= current.target,
    });
    if (current.progress < current.target) continue;

    const paid = Math.min(quest.rewardXp, capRemaining);
    const won = await tx.quest.updateMany({
      where: { id: quest.id, status: "PENDING" },
      data: { status: "COMPLETED", completedAt: input.now, paidXp: paid },
    });
    if (won.count === 0) continue;

    rawXp += quest.rewardXp;
    if (paid < quest.rewardXp) capped = true;

    if (paid > 0) {
      await tx.xpEvent.create({
        data: {
          userId: input.userId,
          amount: paid,
          reason: XP_REASONS.questComplete,
          sourceId: quest.id,
          createdAt: input.now,
        },
      });
      capRemaining -= paid;
      paidXp += paid;
    }

    completed.push({ code: quest.code, title: quest.title, paidXp: paid });
  }

  return { paidXp, rawXp, capped, completed, advanced };
}
