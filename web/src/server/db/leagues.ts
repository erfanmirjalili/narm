import "server-only";
import type { LeagueTier } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type LeagueProfile = {
  id: string;
  name: string | null;
  email: string;
  level: number;
};

export type LeagueMembershipView = {
  id: string;
  joinedAt: Date;
  tier: LeagueTier;
  group: {
    id: string;
    groupNumber: number;
  };
};

export async function findLeagueMembershipForWeek(
  userId: string,
  weekStart: Date,
): Promise<LeagueMembershipView | null> {
  return prisma.leagueMembership.findUnique({
    where: { userId_weekStart: { userId, weekStart } },
    select: {
      id: true,
      joinedAt: true,
      tier: true,
      group: { select: { id: true, groupNumber: true } },
    },
  });
}

export async function listLeagueGroupProfiles(
  groupId: string,
): Promise<LeagueProfile[]> {
  const rows = await prisma.leagueMembership.findMany({
    where: { groupId },
    select: {
      user: { select: { id: true, name: true, email: true, level: true } },
    },
  });
  return rows.map((row) => row.user);
}

export type JoinedLeagueMembership = {
  groupId: string;
  groupNumber: number;
  tier: LeagueTier;
  joinedAt: Date;
};

/**
 * Idempotently joins the learner to the current week's tier. A transaction-wide
 * advisory lock on the week serializes fill decisions, so concurrent joins can
 * never overfill a group or create duplicate group numbers; the unique
 * `(userId, weekStart)` key is the final idempotency guard.
 */
export async function joinLeagueMembership(input: {
  userId: string;
  weekStart: Date;
  tier: LeagueTier;
  capacity: number;
  lockKey: string;
}): Promise<JoinedLeagueMembership> {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${input.lockKey}))`;

    const existing = await tx.leagueMembership.findUnique({
      where: {
        userId_weekStart: { userId: input.userId, weekStart: input.weekStart },
      },
      select: {
        tier: true,
        joinedAt: true,
        group: { select: { id: true, groupNumber: true } },
      },
    });
    if (existing) {
      return {
        groupId: existing.group.id,
        groupNumber: existing.group.groupNumber,
        tier: existing.tier,
        joinedAt: existing.joinedAt,
      };
    }

    const groups = await tx.leagueGroup.findMany({
      where: { weekStart: input.weekStart, tier: input.tier },
      orderBy: { groupNumber: "asc" },
      select: {
        id: true,
        groupNumber: true,
        _count: { select: { memberships: true } },
      },
    });

    let target: { id: string; groupNumber: number } | undefined;
    const open = groups.find(
      (group) => group._count.memberships < input.capacity,
    );
    if (open) {
      target = { id: open.id, groupNumber: open.groupNumber };
    } else {
      const last = groups[groups.length - 1];
      target = await tx.leagueGroup.create({
        data: {
          weekStart: input.weekStart,
          tier: input.tier,
          groupNumber: (last?.groupNumber ?? 0) + 1,
        },
        select: { id: true, groupNumber: true },
      });
    }

    const membership = await tx.leagueMembership.create({
      data: {
        groupId: target.id,
        userId: input.userId,
        weekStart: input.weekStart,
        tier: input.tier,
      },
      select: { joinedAt: true },
    });

    return {
      groupId: target.id,
      groupNumber: target.groupNumber,
      tier: input.tier,
      joinedAt: membership.joinedAt,
    };
  });
}

/**
 * Deletes only the learner's membership for the week; empty groups stay so
 * their group numbers remain stable and can be filled again. Missing rows are
 * a harmless no-op so repeated leaves are idempotent.
 */
export async function leaveLeagueMembership(input: {
  userId: string;
  weekStart: Date;
  lockKey: string;
}): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${input.lockKey}))`;
    await tx.leagueMembership.deleteMany({
      where: { userId: input.userId, weekStart: input.weekStart },
    });
  });
}
