import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { CompanionMemoryDraft } from "@/domain/companion";

/**
 * Minimal structural type shared by the root Prisma client and interactive
 * transaction clients, so the same writer works inside adoption's transaction
 * and after a learning transaction commits.
 */
export type CompanionMemoryClient = {
  petMemory: {
    createMany: (
      args: Prisma.PetMemoryCreateManyArgs,
    ) => Promise<{ count: number }>;
  };
};

/**
 * Writes shared scrapbook memories idempotently. `eventKey` is unique, so a
 * replayed request or a concurrent pipeline can never add a duplicate entry.
 */
export async function recordCompanionMemories(
  client: CompanionMemoryClient,
  userId: string,
  drafts: readonly CompanionMemoryDraft[],
): Promise<void> {
  if (drafts.length === 0) return;
  await client.petMemory.createMany({
    data: drafts.map((draft) => ({
      userId,
      eventKey: draft.eventKey,
      kind: draft.kind,
      title: draft.title,
      detail: draft.detail,
      occurredAt: draft.occurredAt,
    })),
    skipDuplicates: true,
  });
}

/**
 * Best-effort recording after a learning transaction has already committed.
 * A memory failure must never roll back or block scoring, XP, streaks or
 * access, so errors are swallowed and logged.
 */
export async function recordCompanionMemoriesBestEffort(
  userId: string,
  drafts: readonly CompanionMemoryDraft[],
): Promise<void> {
  try {
    await recordCompanionMemories(prisma, userId, drafts);
  } catch (error) {
    console.error("[companion] failed to record memories", error);
  }
}
