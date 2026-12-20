import "server-only";
import type { Prisma } from "@prisma/client";

/**
 * Appends immutable learning evidence inside the caller's transaction.
 *
 * `eventKey` is unique and persisted against a real answer/session row, so a
 * network retry is idempotent while a genuinely new practice attempt creates
 * a new row. This function never touches XP, streaks, quests or content access.
 */
export async function recordEvidence(
  tx: Prisma.TransactionClient,
  rows: Prisma.LearningEvidenceCreateManyInput[],
): Promise<number> {
  if (rows.length === 0) return 0;
  const result = await tx.learningEvidence.createMany({
    data: rows,
    skipDuplicates: true,
  });
  return result.count;
}
