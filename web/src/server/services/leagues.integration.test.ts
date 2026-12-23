import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { APP_TIME_ZONE } from "@/domain/local-day";
import { leagueWeekMarker } from "@/domain/social/league";
import { weekRangeFor } from "@/domain/social/week";
import {
  getLeagueOverview,
  joinCurrentLeague,
  leaveCurrentLeague,
} from "./leagues";

/**
 * Weekly leagues against PostgreSQL: opt-in per tier, shared group filling,
 * stable membership after a mid-week level-up, league-week XP scoping, leave
 * idempotency and concurrent group assignment.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

// Distinct future league weeks keep runs isolated from one another and from
// the demo data, while still being computed by the real week helper.
const runOffsetWeeks = 100 + Math.floor(Math.random() * 5000);
function futureWeekNow(offsetWeeks: number): Date {
  const base = Date.UTC(2031, 0, 1);
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  return new Date(
    base + (runOffsetWeeks + offsetWeeks) * weekMs + 3 * 24 * 60 * 60 * 1000,
  );
}

const NOW_A = futureWeekNow(0);
const NOW_B = futureWeekNow(2);
const NOW_C = futureWeekNow(4);
const weekStarts = [NOW_A, NOW_B, NOW_C].map((now) =>
  leagueWeekMarker(weekRangeFor(now, APP_TIME_ZONE)),
);

const emails = {
  bronze: `league-bronze-${suffix}@narm.test`,
  bronzePeer: `league-bronze-peer-${suffix}@narm.test`,
  silver: `league-silver-${suffix}@narm.test`,
  gold: `league-gold-${suffix}@narm.test`,
  outsider: `league-outsider-${suffix}@narm.test`,
  racerA: `league-racer-a-${suffix}@narm.test`,
  racerB: `league-racer-b-${suffix}@narm.test`,
  racerC: `league-racer-c-${suffix}@narm.test`,
};

const users = {
  bronze: "",
  bronzePeer: "",
  silver: "",
  gold: "",
  outsider: "",
  racerA: "",
  racerB: "",
  racerC: "",
};

async function addXp(
  userId: string,
  amount: number,
  createdAt: Date,
  tag: string,
) {
  await prisma.xpEvent.create({
    data: {
      userId,
      amount,
      reason: "test_league",
      sourceId: `${tag}-${suffix}`,
      createdAt,
    },
  });
}

describe.skipIf(!hasDatabase)("weekly leagues (integration)", () => {
  beforeAll(async () => {
    if (!hasDatabase) return;

    const entries = await Promise.all(
      (
        [
          ["bronze", { name: "یادگیرندهٔ برنزی", level: 1 }],
          ["bronzePeer", { name: "هم‌گروهٔ برنزی", level: 2 }],
          ["silver", { name: "یادگیرندهٔ نقره‌ای", level: 3 }],
          ["gold", { name: "یادگیرندهٔ طلایی", level: 5 }],
          ["outsider", { name: "غریبه", level: 1 }],
          ["racerA", { name: "مسابقه‌دهندهٔ الف", level: 4 }],
          ["racerB", { name: "مسابقه‌دهندهٔ ب", level: 4 }],
          ["racerC", { name: "مسابقه‌دهندهٔ پ", level: 4 }],
        ] as const
      ).map(async ([key, data]) => {
        const user = await prisma.user.create({
          data: { email: emails[key], name: data.name, level: data.level },
          select: { id: true },
        });
        return [key, user.id] as const;
      }),
    );
    for (const [key, id] of entries) {
      users[key] = id;
    }
  });

  afterAll(async () => {
    if (!hasDatabase) return;

    await prisma.user.deleteMany({
      where: { email: { contains: suffix } },
    });
    await prisma.leagueGroup.deleteMany({
      where: { weekStart: { in: weekStarts } },
    });
    await prisma.$disconnect();
  });

  it("opts a learner into their tier group and keeps repeated joins idempotent", async () => {
    const before = await getLeagueOverview(users.bronze, NOW_A);
    expect(before).toMatchObject({
      tier: "BRONZE",
      member: null,
      board: null,
      groupCapacity: 20,
    });

    const first = await joinCurrentLeague(users.bronze, NOW_A);
    expect(first.tier).toBe("BRONZE");
    expect(first.groupNumber).toBe(1);

    const again = await joinCurrentLeague(users.bronze, NOW_A);
    expect(again).toEqual(first);

    const peer = await joinCurrentLeague(users.bronzePeer, NOW_A);
    expect(peer.groupId).toBe(first.groupId);

    const silver = await joinCurrentLeague(users.silver, NOW_A);
    expect(silver.tier).toBe("SILVER");
    expect(silver.groupId).not.toBe(first.groupId);
    expect(silver.groupNumber).toBe(1);

    const gold = await joinCurrentLeague(users.gold, NOW_A);
    expect(gold.tier).toBe("GOLD");
    expect(gold.groupId).not.toBe(silver.groupId);
    expect(gold.groupNumber).toBe(1);

    const overview = await getLeagueOverview(users.bronze, NOW_A);
    expect(overview.member).toMatchObject({
      groupNumber: 1,
      tier: "BRONZE",
      memberCount: 2,
    });
    expect(overview.board?.total).toBe(2);
    expect(
      overview.board?.top.map((entry) => entry.userId).sort(),
    ).toEqual([users.bronze, users.bronzePeer].sort());

    expect(
      await prisma.leagueMembership.count({ where: { userId: users.bronze } }),
    ).toBe(1);
    // The outsider never opted in, so no membership row exists for them.
    expect(
      await prisma.leagueMembership.count({ where: { userId: users.outsider } }),
    ).toBe(0);
  });

  it("keeps the group fixed at join time when the learner levels up mid-week", async () => {
    await prisma.user.update({
      where: { id: users.bronze },
      data: { level: 6 },
    });

    const overview = await getLeagueOverview(users.bronze, NOW_A);
    expect(overview.tier).toBe("GOLD");
    expect(overview.member).toMatchObject({
      tier: "BRONZE",
      groupNumber: 1,
    });
    expect(
      overview.board?.top.some((entry) => entry.userId === users.bronze),
    ).toBe(true);

    // Next week's opt-in would use the newly derived tier.
    const nextWeek = await joinCurrentLeague(users.bronze, NOW_B);
    // NOW_B is a different silver/larger-tier week; gold tier is expected.
    expect(nextWeek.tier).toBe("GOLD");
  });

  it("ranks only opted-in members by XP inside the shared Tehran league week", async () => {
    const week = weekRangeFor(NOW_B, APP_TIME_ZONE);
    await Promise.all([
      joinCurrentLeague(users.racerA, NOW_B),
      joinCurrentLeague(users.racerB, NOW_B),
      joinCurrentLeague(users.racerC, NOW_B),
    ]);

    await addXp(
      users.racerA,
      40,
      new Date(week.start.getTime() + 1000),
      "a-this-week",
    );
    await addXp(
      users.racerA,
      100,
      new Date(week.start.getTime() - 1000),
      "a-last-week",
    );
    await addXp(
      users.racerB,
      70,
      new Date(week.end.getTime() - 1000),
      "b-this-week",
    );
    await addXp(users.racerB, 99, new Date(week.end), "b-next-week");
    await addXp(
      users.racerC,
      10,
      new Date(week.start.getTime() + 2000),
      "c-this-week",
    );
    await addXp(
      users.outsider,
      500,
      new Date(week.start.getTime() + 3000),
      "outsider-not-joined",
    );

    const overview = await getLeagueOverview(users.racerA, NOW_B);
    expect(overview.member).toMatchObject({ tier: "SILVER", memberCount: 3 });
    expect(overview.board?.total).toBe(3);
    expect(
      overview.board?.top.map((entry) => ({
        userId: entry.userId,
        rank: entry.rank,
        xp: entry.xp,
        isViewer: entry.isViewer,
      })),
    ).toEqual([
      { userId: users.racerB, rank: 1, xp: 70, isViewer: false },
      { userId: users.racerA, rank: 2, xp: 40, isViewer: true },
      { userId: users.racerC, rank: 3, xp: 10, isViewer: false },
    ]);
    expect(overview.board?.viewer).toMatchObject({ rank: 2, xp: 40 });
  });

  it("leaves privately, is idempotent, and can rejoin the same week", async () => {
    await leaveCurrentLeague(users.racerC, NOW_B);
    await leaveCurrentLeague(users.racerC, NOW_B);

    const left = await getLeagueOverview(users.racerC, NOW_B);
    expect(left.member).toBeNull();
    expect(left.board).toBeNull();

    const afterLeave = await getLeagueOverview(users.racerA, NOW_B);
    expect(afterLeave.board?.total).toBe(2);
    expect(
      afterLeave.board?.top.some((entry) => entry.userId === users.racerC),
    ).toBe(false);

    // Joining again reuses the open group instead of creating a new one.
    const rejoined = await joinCurrentLeague(users.racerC, NOW_B);
    expect(rejoined.groupNumber).toBe(1);
    const afterRejoin = await getLeagueOverview(users.racerC, NOW_B);
    expect(afterRejoin.member).toMatchObject({
      groupNumber: 1,
      memberCount: 3,
    });
  });

  it("fills groups up to 20 and handles concurrent joins without overfilling", async () => {
    const fillUsers = await Promise.all(
      Array.from({ length: 21 }, (_, index) =>
        prisma.user.create({
          data: {
            email: `league-fill-${index}-${suffix}@narm.test`,
            name: `پرکنندهٔ ${index + 1}`,
            level: 1,
          },
          select: { id: true },
        }),
      ),
    );
    const ids = fillUsers.map((row) => row.id);

    const firstWave = await Promise.all(
      ids.slice(0, 8).map((id) => joinCurrentLeague(id, NOW_C)),
    );
    expect(new Set(firstWave.map((row) => row.groupId)).size).toBe(1);
    expect(new Set(firstWave.map((row) => row.groupNumber))).toEqual(
      new Set([1]),
    );

    for (const id of ids.slice(8, 20)) {
      const joined = await joinCurrentLeague(id, NOW_C);
      expect(joined).toMatchObject({ groupNumber: 1, tier: "BRONZE" });
    }

    const overflow = await joinCurrentLeague(ids[20]!, NOW_C);
    expect(overflow).toMatchObject({ groupNumber: 2, tier: "BRONZE" });
    expect(overflow.groupId).not.toBe(firstWave[0]!.groupId);

    const groups = await prisma.leagueGroup.findMany({
      where: {
        weekStart: leagueWeekMarker(weekRangeFor(NOW_C, APP_TIME_ZONE)),
        tier: "BRONZE",
      },
      orderBy: { groupNumber: "asc" },
      select: {
        groupNumber: true,
        _count: { select: { memberships: true } },
      },
    });
    expect(
      groups.map((group) => ({
        groupNumber: group.groupNumber,
        members: group._count.memberships,
      })),
    ).toEqual([
      { groupNumber: 1, members: 20 },
      { groupNumber: 2, members: 1 },
    ]);
  });
});
