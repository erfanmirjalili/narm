import "server-only";
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import {
  acceptPendingFriendship,
  createAcceptedFriendship,
  deleteFriendInviteByInviter,
  displayName,
  getFriendInviteByInviter,
  getFriendInviteByToken,
  getFriendshipByPairKey,
  upsertFriendInvite,
} from "@/server/db/friends";
import {
  createFriendInviteTokenFromBytes,
  FRIEND_INVITE_TOKEN_BYTES,
  friendInviteExpiryFrom,
  isFriendInviteActive,
  isFriendInviteToken,
} from "@/domain/social/friend-invite";
import { buildFriendshipPair } from "@/domain/social/friendship";
import { awardFriendshipBadgesBestEffort, SocialError } from "./friends";

/**
 * Shareable friend-invite links. One active link per inviter; the link is a
 * long random token that stays reusable until it expires or is regenerated /
 * revoked. Accepting a link creates the same symmetric `pairKey` row as an
 * email request, so duplicate/reversed friendships remain impossible. The
 * inviter is stored as `requesterId` because they initiated the invitation.
 */

const INVITE_GONE_MESSAGE = "این لینک دعوت معتبر نیست یا منقضی شده است.";

export type FriendInviteView = {
  token: string;
  expiresAt: Date;
};

export type PublicFriendInvite = {
  inviter: {
    id: string;
    name: string;
    level: number;
    xp: number;
  };
  expiresAt: Date;
};

export async function getActiveFriendInvite(
  inviterId: string,
  now: Date = new Date(),
): Promise<FriendInviteView | null> {
  const row = await getFriendInviteByInviter(inviterId);
  if (!row || !isFriendInviteActive(row, now)) return null;
  return { token: row.token, expiresAt: row.expiresAt };
}

/** Creates or rotates the inviter's link; the previous token stops working. */
export async function createFriendInvite(
  inviterId: string,
  now: Date = new Date(),
): Promise<FriendInviteView> {
  const token = createFriendInviteTokenFromBytes(
    randomBytes(FRIEND_INVITE_TOKEN_BYTES),
  );
  const expiresAt = friendInviteExpiryFrom(now);
  const row = await upsertFriendInvite({ inviterId, token, expiresAt });
  return { token: row.token, expiresAt: row.expiresAt };
}

export async function revokeFriendInvite(inviterId: string): Promise<boolean> {
  return deleteFriendInviteByInviter(inviterId);
}

/** Public view of a live invite; expired/revoked/unknown tokens read as null. */
export async function getFriendInvite(
  rawToken: string,
  now: Date = new Date(),
): Promise<PublicFriendInvite | null> {
  if (!isFriendInviteToken(rawToken)) return null;
  const row = await getFriendInviteByToken(rawToken);
  if (!row || !isFriendInviteActive(row, now)) return null;

  return {
    inviter: {
      id: row.inviterId,
      name: displayName(row.inviter),
      level: row.inviter.level,
      xp: row.inviter.xp,
    },
    expiresAt: row.expiresAt,
  };
}

export type AcceptFriendInviteResult = {
  outcome: "accepted" | "already_friends";
  inviterName: string;
};

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

async function createAcceptedOrResolve(
  pair: { requesterId: string; addresseeId: string; pairKey: string },
): Promise<"accepted" | "already_friends"> {
  try {
    await createAcceptedFriendship(pair);
    return "accepted";
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    // A concurrent accept created the row first; converge on that row.
    const raced = await getFriendshipByPairKey(pair.pairKey);
    if (!raced) throw error;
    if (raced.status === "ACCEPTED") return "already_friends";
    const accepted = await acceptPendingFriendship(raced.id);
    if (accepted) return "accepted";
    const fresh = await getFriendshipByPairKey(pair.pairKey);
    if (fresh?.status === "ACCEPTED") return "already_friends";
    throw new SocialError(
      "conflict",
      "وضعیت این دوستی تغییر کرد. دوباره تلاش کن.",
    );
  }
}

/**
 * Accepts an invite as the signed-in visitor. The inviter's link and the
 * visitor's explicit click are both consents, so a fresh pair is stored as
 * `ACCEPTED`; an existing pending request in either direction is accepted
 * instead of creating a duplicate row.
 */
export async function acceptFriendInvite(
  actorId: string,
  rawToken: string,
  now: Date = new Date(),
): Promise<AcceptFriendInviteResult> {
  const token = rawToken.trim();
  if (!isFriendInviteToken(token)) {
    throw new SocialError("not_found", INVITE_GONE_MESSAGE);
  }

  const invite = await getFriendInviteByToken(token);
  if (!invite || !isFriendInviteActive(invite, now)) {
    throw new SocialError("not_found", INVITE_GONE_MESSAGE);
  }

  if (invite.inviterId === actorId) {
    throw new SocialError("invalid", "نمی‌توانی دعوت خودت را بپذیری.");
  }

  const inviterName = displayName(invite.inviter);
  const pair = buildFriendshipPair(invite.inviterId, actorId);
  if (!pair) {
    throw new SocialError("invalid", "نمی‌توانی دعوت خودت را بپذیری.");
  }

  const existing = await getFriendshipByPairKey(pair.pairKey);
  if (existing?.status === "ACCEPTED") {
    return { outcome: "already_friends", inviterName };
  }

  let outcome: "accepted" | "already_friends";
  if (existing) {
    const accepted = await acceptPendingFriendship(existing.id);
    if (accepted) {
      outcome = "accepted";
    } else {
      const fresh = await getFriendshipByPairKey(pair.pairKey);
      if (fresh?.status === "ACCEPTED") {
        return { outcome: "already_friends", inviterName };
      }
      if (!fresh) {
        outcome = await createAcceptedOrResolve(pair);
      } else {
        const retried = await acceptPendingFriendship(fresh.id);
        if (!retried) {
          throw new SocialError(
            "conflict",
            "وضعیت این دوستی تغییر کرد. دوباره تلاش کن.",
          );
        }
        outcome = "accepted";
      }
    }
  } else {
    outcome = await createAcceptedOrResolve(pair);
  }

  if (outcome === "accepted") {
    await awardFriendshipBadgesBestEffort(pair.requesterId, pair.addresseeId);
  }

  return { outcome, inviterName };
}
