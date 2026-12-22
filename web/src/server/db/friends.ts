import "server-only";
import { prisma } from "@/lib/prisma";
import type { FriendshipStatus } from "@prisma/client";

export type Profile = {
  id: string;
  name: string | null;
  email: string;
  level: number;
  xp: number;
};

export type FriendshipView = {
  id: string;
  status: FriendshipStatus;
  createdAt: Date;
  other: Profile;
};

const profileSelect = {
  id: true,
  name: true,
  email: true,
  level: true,
  xp: true,
} as const;

export function displayName(profile: Pick<Profile, "name" | "email">): string {
  const name = profile.name?.trim();
  return name && name.length > 0 ? name : profile.email.split("@")[0];
}

/** Exact, case-insensitive email lookup; there is no browse-all-users surface. */
export async function findUserByEmail(email: string): Promise<Profile | null> {
  return prisma.user.findUnique({
    where: { email: email.toLowerCase() },
    select: profileSelect,
  });
}

export async function getFriendshipByPairKey(pairKey: string) {
  return prisma.friendship.findUnique({
    where: { pairKey },
    select: {
      id: true,
      requesterId: true,
      addresseeId: true,
      pairKey: true,
      status: true,
    },
  });
}

export async function getFriendshipWithUsers(id: string) {
  return prisma.friendship.findUnique({
    where: { id },
    select: {
      id: true,
      requesterId: true,
      addresseeId: true,
      pairKey: true,
      status: true,
    },
  });
}

export async function createFriendshipRequest(input: {
  requesterId: string;
  addresseeId: string;
  pairKey: string;
}) {
  return prisma.friendship.create({
    data: {
      requesterId: input.requesterId,
      addresseeId: input.addresseeId,
      pairKey: input.pairKey,
      status: "PENDING",
    },
    select: { id: true },
  });
}

/**
 * Accepts only a still-pending request; a concurrent accept/decline makes this
 * a no-op instead of an error. Returns whether a row was actually updated.
 */
export async function acceptPendingFriendship(id: string): Promise<boolean> {
  const result = await prisma.friendship.updateMany({
    where: { id, status: "PENDING" },
    data: { status: "ACCEPTED" },
  });
  return result.count === 1;
}

export async function deleteFriendship(id: string): Promise<boolean> {
  const result = await prisma.friendship.deleteMany({ where: { id } });
  return result.count === 1;
}

export async function deleteFriendshipByPairKey(pairKey: string): Promise<boolean> {
  const result = await prisma.friendship.deleteMany({ where: { pairKey } });
  return result.count === 1;
}

/** Creates an already-accepted row (used when an invite link is accepted). */
export async function createAcceptedFriendship(input: {
  requesterId: string;
  addresseeId: string;
  pairKey: string;
}) {
  return prisma.friendship.create({
    data: {
      requesterId: input.requesterId,
      addresseeId: input.addresseeId,
      pairKey: input.pairKey,
      status: "ACCEPTED",
    },
    select: { id: true },
  });
}

export type FriendInviteRecord = {
  token: string;
  inviterId: string;
  expiresAt: Date;
};

export async function getFriendInviteByInviter(
  inviterId: string,
): Promise<FriendInviteRecord | null> {
  return prisma.friendInvite.findUnique({
    where: { inviterId },
    select: { token: true, inviterId: true, expiresAt: true },
  });
}

export type FriendInviteWithInviter = FriendInviteRecord & {
  inviter: {
    name: string | null;
    email: string;
    level: number;
    xp: number;
  };
};

export async function getFriendInviteByToken(
  token: string,
): Promise<FriendInviteWithInviter | null> {
  return prisma.friendInvite.findUnique({
    where: { token },
    select: {
      token: true,
      inviterId: true,
      expiresAt: true,
      inviter: {
        select: { name: true, email: true, level: true, xp: true },
      },
    },
  });
}

/** One row per inviter; regenerating replaces the token and expiry. */
export async function upsertFriendInvite(input: {
  inviterId: string;
  token: string;
  expiresAt: Date;
}): Promise<FriendInviteRecord> {
  return prisma.friendInvite.upsert({
    where: { inviterId: input.inviterId },
    create: {
      inviterId: input.inviterId,
      token: input.token,
      expiresAt: input.expiresAt,
    },
    update: {
      token: input.token,
      expiresAt: input.expiresAt,
    },
    select: { token: true, inviterId: true, expiresAt: true },
  });
}

export async function deleteFriendInviteByInviter(
  inviterId: string,
): Promise<boolean> {
  const result = await prisma.friendInvite.deleteMany({
    where: { inviterId },
  });
  return result.count === 1;
}

export async function listIncomingRequests(userId: string): Promise<FriendshipView[]> {
  const rows = await prisma.friendship.findMany({
    where: { addresseeId: userId, status: "PENDING" },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      status: true,
      createdAt: true,
      requester: { select: profileSelect },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    status: row.status,
    createdAt: row.createdAt,
    other: row.requester,
  }));
}

export async function listOutgoingRequests(userId: string): Promise<FriendshipView[]> {
  const rows = await prisma.friendship.findMany({
    where: { requesterId: userId, status: "PENDING" },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      status: true,
      createdAt: true,
      addressee: { select: profileSelect },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    status: row.status,
    createdAt: row.createdAt,
    other: row.addressee,
  }));
}

export async function listAcceptedFriends(userId: string): Promise<FriendshipView[]> {
  const rows = await prisma.friendship.findMany({
    where: {
      status: "ACCEPTED",
      OR: [{ requesterId: userId }, { addresseeId: userId }],
    },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      status: true,
      createdAt: true,
      requester: { select: profileSelect },
      addressee: { select: profileSelect },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    status: row.status,
    createdAt: row.createdAt,
    other: row.requester.id === userId ? row.addressee : row.requester,
  }));
}

export async function getProfilesByIds(ids: string[]): Promise<Profile[]> {
  if (ids.length === 0) return [];
  return prisma.user.findMany({
    where: { id: { in: ids } },
    select: profileSelect,
  });
}

/** Sum of every XP event inside `[start, end)` for the given users. */
export async function weeklyXpByUserIds(
  userIds: string[],
  start: Date,
  end: Date,
): Promise<Map<string, number>> {
  if (userIds.length === 0) return new Map();

  const rows = await prisma.xpEvent.groupBy({
    by: ["userId"],
    where: {
      userId: { in: userIds },
      createdAt: { gte: start, lt: end },
    },
    _sum: { amount: true },
  });

  return new Map(rows.map((row) => [row.userId, row._sum.amount ?? 0]));
}
