import "server-only";
import type { Prisma } from "@prisma/client";
import { RULES } from "@/domain/gamification/rules";
import { addDays, localDayStart, zonedDayStart } from "@/domain/local-day";
import { lockUserGamification } from "@/server/db/locks";

export type AwardXpInput = {
  userId: string;
  reason: string;
  /** Stable source id; `(userId, reason, sourceId)` is the idempotency key. */
  sourceId: string;
  rawAmount: number;
  now: Date;
  /** Learner's IANA zone. Read from the locked user row when omitted. */
  timeZone?: string;
};

export type AwardXpResult = {
  raw: number;
  paid: number;
  capped: boolean;
  /** True when the idempotency key already existed; nothing was paid. */
  duplicate: boolean;
  usedToday: number;
  remainingBefore: number;
};

/**
 * The single centralized XP payout primitive.
 *
 * It MUST run inside a database transaction. It takes the same per-learner
 * advisory lock used by attempts and reviews, reads the learner's local day,
 * sums today's ledger, clamps the payout to the remaining daily cap and writes
 * the ledger row with `skipDuplicates` against the unique
 * `(userId, reason, sourceId)` key. It does not update `User.xp`; the caller
 * commits that in the same transaction together with any domain state (for
 * example, closing a case).
 */
export async function awardXp(
  tx: Prisma.TransactionClient,
  input: AwardXpInput,
): Promise<AwardXpResult> {
  await lockUserGamification(tx, input.userId);

  const user = await tx.user.findUnique({
    where: { id: input.userId },
    select: { timeZone: true },
  });
  if (!user) {
    throw new Error("awardXp: user not found");
  }
  const timeZone = input.timeZone ?? user.timeZone;

  const raw = Math.max(0, Math.trunc(input.rawAmount));
  const today = localDayStart(input.now, timeZone);
  const dayStart = zonedDayStart(today, timeZone);
  const dayEnd = zonedDayStart(addDays(today, 1), timeZone);

  const daily = await tx.xpEvent.aggregate({
    where: {
      userId: input.userId,
      createdAt: { gte: dayStart, lt: dayEnd },
    },
    _sum: { amount: true },
  });
  const usedToday = daily._sum.amount ?? 0;
  const remainingBefore = Math.max(0, RULES.dailyXpCap - usedToday);

  if (raw === 0) {
    return {
      raw,
      paid: 0,
      capped: false,
      duplicate: false,
      usedToday,
      remainingBefore,
    };
  }

  const paid = Math.min(raw, remainingBefore);
  if (paid <= 0) {
    return {
      raw,
      paid: 0,
      capped: true,
      duplicate: false,
      usedToday,
      remainingBefore,
    };
  }

  const created = await tx.xpEvent.createMany({
    data: [
      {
        userId: input.userId,
        amount: paid,
        reason: input.reason,
        sourceId: input.sourceId,
        createdAt: input.now,
      },
    ],
    skipDuplicates: true,
  });

  if (created.count === 0) {
    return {
      raw,
      paid: 0,
      capped: false,
      duplicate: true,
      usedToday,
      remainingBefore,
    };
  }

  return {
    raw,
    paid,
    capped: paid < raw,
    duplicate: false,
    usedToday,
    remainingBefore,
  };
}
