import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { arenaWeekKey } from "@/domain/arena/weekly";
import {
  ArenaAggregateError,
  getArenaWeekDistribution,
  recordArenaPlay,
} from "./arena-aggregate";

/**
 * Integration coverage for anonymous Arena aggregates. Uses a far-future
 * fixed week so the test never overlaps real weekly data, and removes its
 * rows afterwards.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const weekNow = new Date("2030-01-05T10:00:00.000Z"); // Saturday morning in Tehran
const weekKey = arenaWeekKey(weekNow);

describe.skipIf(!hasDatabase)("arena aggregates (integration)", () => {
  beforeAll(async () => {
    await prisma.arenaAggregatePlay.deleteMany({ where: { weekKey } });
  });

  afterAll(async () => {
    await prisma.arenaAggregatePlay.deleteMany({ where: { weekKey } });
    await prisma.$disconnect();
  });

  it("validates scenario and code through the deterministic engine", async () => {
    await expect(
      recordArenaPlay({
        scenarioSlug: "missing",
        code: "v1-0000",
        fingerprint: "fp-invalid-1",
        now: weekNow,
      }),
    ).rejects.toBeInstanceOf(ArenaAggregateError);

    await expect(
      recordArenaPlay({
        scenarioSlug: "last-ticket",
        code: "v2-0000",
        fingerprint: "fp-invalid-2",
        now: weekNow,
      }),
    ).rejects.toBeInstanceOf(ArenaAggregateError);
  });

  it("deduplicates one play per fingerprint and only reveals a large-enough distribution", async () => {
    const first = await recordArenaPlay({
      scenarioSlug: "last-ticket",
      code: "v1-0000",
      fingerprint: "fp-dedupe",
      now: weekNow,
    });
    expect(first).toEqual({ recorded: true, score: 85, weekKey });

    const duplicate = await recordArenaPlay({
      scenarioSlug: "last-ticket",
      code: "v1-0000",
      fingerprint: "fp-dedupe",
      now: weekNow,
    });
    expect(duplicate.recorded).toBe(false);

    const belowThreshold = await getArenaWeekDistribution("last-ticket", weekNow);
    expect(belowThreshold.weekKey).toBe(weekKey);
    expect(belowThreshold.distribution).toBeNull();

    for (let index = 0; index < 4; index += 1) {
      await recordArenaPlay({
        scenarioSlug: "last-ticket",
        code: "v1-0000",
        fingerprint: `fp-extra-${index}`,
        now: weekNow,
      });
    }

    const distribution = await getArenaWeekDistribution("last-ticket", weekNow);
    expect(distribution.distribution).not.toBeNull();
    expect(distribution.distribution!.total).toBe(5);
    expect(distribution.distribution!.average).toBe(85);
    expect(distribution.distribution!.buckets.at(-1)).toMatchObject({
      key: "top",
      count: 5,
      percent: 100,
    });
  });
});
