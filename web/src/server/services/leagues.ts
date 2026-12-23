import "server-only";
import { APP_TIME_ZONE } from "@/domain/local-day";
import {
  LEAGUE_GROUP_CAPACITY,
  leagueTierForLevel,
  leagueWeekMarker,
  type LeagueTier,
} from "@/domain/social/league";
import {
  rankLeaderboard,
  weekRangeFor,
  type RankedBoard,
  type WeekRange,
} from "@/domain/social/week";
import { prisma } from "@/lib/prisma";
import {
  findLeagueMembershipForWeek,
  joinLeagueMembership,
  leaveLeagueMembership,
  listLeagueGroupProfiles,
  type JoinedLeagueMembership,
} from "@/server/db/leagues";
import { displayName, weeklyXpByUserIds } from "@/server/db/friends";

/**
 * Optional weekly tiered leagues.
 *
 * Every week begins Saturday 00:00 Asia/Tehran for all members, so a group
 * ranks the exact same XP window regardless of a learner's personal timezone.
 * Joining is explicit and idempotent; leaving removes the learner from that
 * week's board without touching XP, streak, access or any learning data.
 */

export type LeagueMemberOverview = {
  groupId: string;
  groupNumber: number;
  tier: LeagueTier;
  joinedAt: Date;
  memberCount: number;
};

export type LeagueOverview = {
  week: WeekRange;
  /** Tier a new opt-in would join right now, derived from the current level. */
  tier: LeagueTier;
  member: LeagueMemberOverview | null;
  board: RankedBoard | null;
  groupCapacity: number;
};

type CurrentLeagueWeek = {
  week: WeekRange;
  weekStart: Date;
  lockKey: string;
};

function currentLeagueWeek(now: Date): CurrentLeagueWeek {
  const week = weekRangeFor(now, APP_TIME_ZONE);
  const weekStart = leagueWeekMarker(week);
  return {
    week,
    weekStart,
    lockKey: `league:${weekStart.toISOString()}`,
  };
}

async function getUserLevel(userId: string): Promise<number> {
  const row = await prisma.user.findUnique({
    where: { id: userId },
    select: { level: true },
  });
  return row?.level ?? 1;
}

export async function getLeagueOverview(
  userId: string,
  now: Date = new Date(),
): Promise<LeagueOverview> {
  const { week, weekStart } = currentLeagueWeek(now);
  const [level, membership] = await Promise.all([
    getUserLevel(userId),
    findLeagueMembershipForWeek(userId, weekStart),
  ]);
  const tier = leagueTierForLevel(level);

  if (!membership) {
    return {
      week,
      tier,
      member: null,
      board: null,
      groupCapacity: LEAGUE_GROUP_CAPACITY,
    };
  }

  const profiles = await listLeagueGroupProfiles(membership.group.id);
  const weeklyXp = await weeklyXpByUserIds(
    profiles.map((profile) => profile.id),
    week.start,
    week.end,
  );
  const entries = profiles.map((profile) => ({
    userId: profile.id,
    name: displayName(profile),
    level: profile.level,
    xp: weeklyXp.get(profile.id) ?? 0,
  }));

  return {
    week,
    tier,
    member: {
      groupId: membership.group.id,
      groupNumber: membership.group.groupNumber,
      tier: membership.tier,
      joinedAt: membership.joinedAt,
      memberCount: profiles.length,
    },
    board: rankLeaderboard(entries, userId, LEAGUE_GROUP_CAPACITY),
    groupCapacity: LEAGUE_GROUP_CAPACITY,
  };
}

export async function joinCurrentLeague(
  userId: string,
  now: Date = new Date(),
): Promise<JoinedLeagueMembership> {
  const { weekStart, lockKey } = currentLeagueWeek(now);
  const tier = leagueTierForLevel(await getUserLevel(userId));
  return joinLeagueMembership({
    userId,
    weekStart,
    tier,
    capacity: LEAGUE_GROUP_CAPACITY,
    lockKey,
  });
}

export async function leaveCurrentLeague(
  userId: string,
  now: Date = new Date(),
): Promise<void> {
  const { weekStart, lockKey } = currentLeagueWeek(now);
  await leaveLeagueMembership({ userId, weekStart, lockKey });
}
