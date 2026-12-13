import "server-only";
import type { Prisma } from "@prisma/client";

/**
 * Serializes all XP/gamification writes for one learner inside a transaction.
 *
 * Attempts and reviews both read the current XP total, the best score and the
 * daily ledger before writing them back. A transaction-scoped advisory lock
 * makes that read-modify-write sequence run one at a time per user, so
 * concurrent requests cannot lose XP, double-pay a first completion or exceed
 * the daily cap. PostgreSQL releases the lock automatically at commit/rollback.
 */
export async function lockUserGamification(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId})::bigint)`;
}
