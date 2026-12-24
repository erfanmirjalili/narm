import { describe, expect, it } from "vitest";
import { PUBLIC_ARENA_SCENARIOS } from "./catalog";
import {
  arenaBucketKeyFor,
  arenaWeekKey,
  arenaWeekStart,
  buildArenaDistribution,
  weeklyArenaScenario,
} from "./weekly";

describe("arena week helpers", () => {
  it("starts the week on Saturday in the app timezone", () => {
    // 2026-12-21 is Monday in Tehran.
    expect(arenaWeekKey(new Date("2026-12-21T10:00:00.000Z"))).toBe("2026-12-19");
    // Friday 23:59 local still belongs to the week that started last Saturday.
    expect(arenaWeekKey(new Date("2026-12-18T20:29:00.000Z"))).toBe("2026-12-12");
    // One minute later is Saturday 00:00 in Tehran (UTC+3:30).
    expect(arenaWeekKey(new Date("2026-12-18T20:30:00.000Z"))).toBe("2026-12-19");
    expect(arenaWeekStart(new Date("2026-12-19T09:00:00.000Z")).toISOString()).toBe(
      "2026-12-19T00:00:00.000Z",
    );
  });

  it("rotates one deterministic scenario per week and repeats the cycle", () => {
    const monday = weeklyArenaScenario(new Date("2026-12-21T10:00:00.000Z"));
    const sameWeek = weeklyArenaScenario(new Date("2026-12-25T10:00:00.000Z"));
    expect(sameWeek.scenario.slug).toBe(monday.scenario.slug);
    expect(sameWeek.weekKey).toBe(monday.weekKey);
    expect(monday.weekEnd.getTime() - monday.weekStart.getTime()).toBe(
      7 * 24 * 60 * 60 * 1000,
    );

    const slugs = new Set<string>();
    for (let week = 0; week < PUBLIC_ARENA_SCENARIOS.length; week += 1) {
      const now = new Date(
        new Date("2026-12-19T10:00:00.000Z").getTime() + week * 7 * 24 * 60 * 60 * 1000,
      );
      const weekly = weeklyArenaScenario(now).scenario;
      expect(weekly.access).toBe("PUBLIC");
      slugs.add(weekly.slug);
    }
    expect(slugs.size).toBe(PUBLIC_ARENA_SCENARIOS.length);

    const nextCycle = weeklyArenaScenario(
      new Date(
        new Date("2026-12-19T10:00:00.000Z").getTime() +
          PUBLIC_ARENA_SCENARIOS.length * 7 * 24 * 60 * 60 * 1000,
      ),
    );
    expect(nextCycle.scenario.slug).toBe(monday.scenario.slug);
  });
});

describe("buildArenaDistribution", () => {
  it("returns null below the minimum sample threshold", () => {
    expect(buildArenaDistribution([50, 60, 70, 80])).toBeNull();
    expect(buildArenaDistribution([])).toBeNull();
  });

  it("buckets scores, computes average and ignores invalid scores", () => {
    const distribution = buildArenaDistribution([10, 45, 60, 85, 90, 120, -5]);
    expect(distribution).not.toBeNull();
    expect(distribution!.total).toBe(5);
    expect(distribution!.average).toBe(58);
    expect(distribution!.buckets.map((bucket) => bucket.count)).toEqual([1, 1, 1, 2]);
    expect(distribution!.buckets.map((bucket) => bucket.percent)).toEqual([20, 20, 20, 40]);
  });

  it("maps a score to its bucket", () => {
    expect(arenaBucketKeyFor(0)).toBe("low");
    expect(arenaBucketKeyFor(39)).toBe("low");
    expect(arenaBucketKeyFor(40)).toBe("mid");
    expect(arenaBucketKeyFor(79)).toBe("good");
    expect(arenaBucketKeyFor(100)).toBe("top");
  });
});
