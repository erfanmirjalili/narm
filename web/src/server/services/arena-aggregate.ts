import "server-only";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getArenaScenario } from "@/domain/arena/catalog";
import { decodeArenaResult } from "@/domain/arena/engine";
import {
  arenaWeekKey,
  buildArenaDistribution,
  type ArenaScoreDistribution,
} from "@/domain/arena/weekly";

export class ArenaAggregateError extends Error {
  constructor(
    readonly code: "invalid",
    message: string,
  ) {
    super(message);
    this.name = "ArenaAggregateError";
  }
}

/**
 * One-way browser fingerprint for deduplicating anonymous weekly plays. Raw IP
 * addresses and user agents are never stored; only this truncated hash is.
 */
export function arenaFingerprint(seed: string): string {
  const secret =
    process.env.AUTH_SECRET ??
    process.env.NEXTAUTH_SECRET ??
    "narm-arena-aggregate-local";
  return createHash("sha256")
    .update(`${secret}:${seed}`)
    .digest("hex")
    .slice(0, 32);
}

export async function recordArenaPlay(input: {
  scenarioSlug: string;
  code: string;
  fingerprint: string;
  now?: Date;
}): Promise<{ recorded: boolean; score: number; weekKey: string }> {
  const scenario = getArenaScenario(input.scenarioSlug);
  const evaluation = scenario ? decodeArenaResult(scenario, input.code) : null;
  if (!scenario || !evaluation) {
    throw new ArenaAggregateError("invalid", "سناریو یا کد نتیجهٔ آرنا معتبر نیست.");
  }

  const weekKey = arenaWeekKey(input.now ?? new Date());
  const created = await prisma.arenaAggregatePlay.createMany({
    data: [
      {
        scenarioSlug: scenario.slug,
        code: evaluation.code,
        weekKey,
        score: evaluation.score,
        fingerprint: input.fingerprint,
      },
    ],
    skipDuplicates: true,
  });

  return { recorded: created.count > 0, score: evaluation.score, weekKey };
}

export type ArenaWeekDistribution = {
  weekKey: string;
  distribution: ArenaScoreDistribution | null;
};

/** Current-week anonymous distribution for one scenario, or null if too few plays. */
export async function getArenaWeekDistribution(
  scenarioSlug: string,
  now: Date = new Date(),
): Promise<ArenaWeekDistribution> {
  const weekKey = arenaWeekKey(now);
  const rows = await prisma.arenaAggregatePlay.findMany({
    where: { weekKey, scenarioSlug },
    select: { score: true },
    take: 20_000,
  });

  return {
    weekKey,
    distribution: buildArenaDistribution(rows.map((row) => row.score)),
  };
}
