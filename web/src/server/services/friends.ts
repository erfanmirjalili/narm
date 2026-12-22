import "server-only";
import { Prisma } from "@prisma/client";
import {
  acceptPendingFriendship,
  createFriendshipRequest,
  deleteFriendship,
  displayName,
  findUserByEmail,
  getFriendshipByPairKey,
  getFriendshipWithUsers,
  getProfilesByIds,
  listAcceptedFriends,
  listIncomingRequests,
  listOutgoingRequests,
  weeklyXpByUserIds,
  type FriendshipView,
} from "@/server/db/friends";
import {
  buildFriendshipPair,
  isIncomingPending,
  otherParticipant,
  requestOutcome,
  type RequestOutcome,
} from "@/domain/social/friendship";
import { APP_TIME_ZONE } from "@/domain/local-day";
import { friendEmailSchema, friendshipIdSchema } from "@/domain/social/validation";
import { rankLeaderboard, weekRangeFor, type RankedBoard, type WeekRange } from "@/domain/social/week";
import { prisma } from "@/lib/prisma";
import { awardEligibleBadges } from "./badges";

export class SocialError extends Error {
  constructor(
    readonly code: "not_found" | "invalid" | "forbidden" | "conflict",
    message: string,
  ) {
    super(message);
    this.name = "SocialError";
  }
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

/**
 * Best-effort badge refresh for both sides of a new friendship. Badge writes
 * are a pure record and never grant XP, so a failure must not undo or block
 * the friendship that is already persisted.
 */
export async function awardFriendshipBadgesBestEffort(
  firstId: string,
  secondId: string,
): Promise<void> {
  try {
    const [first, second] = await Promise.all(
      [firstId, secondId].map((id) =>
        prisma.user.findUnique({
          where: { id },
          select: { currentStreak: true, level: true },
        }),
      ),
    );
    await Promise.all([
      awardEligibleBadges(prisma, firstId, {
        currentStreak: first?.currentStreak ?? 0,
        level: first?.level ?? 1,
      }),
      awardEligibleBadges(prisma, secondId, {
        currentStreak: second?.currentStreak ?? 0,
        level: second?.level ?? 1,
      }),
    ]);
  } catch {
    // Best-effort consistency check; friendship acceptance already succeeded.
  }
}

export type SendRequestResult = {
  outcome: RequestOutcome;
  otherName: string;
};

/**
 * Sends a friend request by exact email. Reversed or repeated requests never
 * create a second row: the unique `pairKey` and the outcome check both prevent
 * it. The addressee can then accept or decline from `/friends`.
 */
export async function sendFriendRequest(
  actorId: string,
  rawEmail: string,
): Promise<SendRequestResult> {
  const parsedEmail = friendEmailSchema.safeParse(rawEmail);
  if (!parsedEmail.success) {
    throw new SocialError(
      "invalid",
      parsedEmail.error.issues[0]?.message ?? "ایمیل معتبر نیست.",
    );
  }

  const target = await findUserByEmail(parsedEmail.data);
  if (!target) {
    throw new SocialError("not_found", "کاربری با این ایمیل پیدا نشد.");
  }

  const pair = buildFriendshipPair(actorId, target.id);
  if (!pair) {
    throw new SocialError("invalid", "نمی‌توانی به خودت درخواست دوستی بفرستی.");
  }

  const existing = await getFriendshipByPairKey(pair.pairKey);
  const outcome = requestOutcome(existing);

  if (outcome === "requested") {
    try {
      await createFriendshipRequest({
        requesterId: pair.requesterId,
        addresseeId: pair.addresseeId,
        pairKey: pair.pairKey,
      });
    } catch (error) {
      // Two concurrent requests for the same pair: the unique key wins.
      if (isUniqueViolation(error)) {
        return { outcome: "already_pending", otherName: displayName(target) };
      }
      throw error;
    }
  }

  return { outcome, otherName: displayName(target) };
}

export async function acceptFriendRequest(
  actorId: string,
  friendshipId: string,
): Promise<void> {
  const parsed = friendshipIdSchema.safeParse(friendshipId);
  if (!parsed.success) {
    throw new SocialError("invalid", "شناسهٔ درخواست معتبر نیست.");
  }

  const row = await getFriendshipWithUsers(parsed.data);
  if (!row) {
    throw new SocialError("not_found", "این درخواست پیدا نشد.");
  }
  if (!isIncomingPending(row, actorId)) {
    throw new SocialError("forbidden", "این درخواست برای تو قابل پذیرش نیست.");
  }

  const accepted = await acceptPendingFriendship(row.id);
  if (!accepted) {
    throw new SocialError("conflict", "این درخواست قبلاً پاسخ داده شده است.");
  }

  await awardFriendshipBadgesBestEffort(row.requesterId, row.addresseeId);
}

export async function declineFriendRequest(
  actorId: string,
  friendshipId: string,
): Promise<void> {
  const parsed = friendshipIdSchema.safeParse(friendshipId);
  if (!parsed.success) {
    throw new SocialError("invalid", "شناسهٔ درخواست معتبر نیست.");
  }

  const row = await getFriendshipWithUsers(parsed.data);
  if (!row) {
    // Already declined/removed: treat as success so double clicks are harmless.
    return;
  }
  if (!isIncomingPending(row, actorId)) {
    throw new SocialError("forbidden", "این درخواست برای تو قابل رد کردن نیست.");
  }

  await deleteFriendship(row.id);
}

export async function removeFriend(
  actorId: string,
  friendshipId: string,
): Promise<void> {
  const parsed = friendshipIdSchema.safeParse(friendshipId);
  if (!parsed.success) {
    throw new SocialError("invalid", "شناسهٔ دوستی معتبر نیست.");
  }

  const row = await getFriendshipWithUsers(parsed.data);
  if (!row) {
    throw new SocialError("not_found", "این دوستی پیدا نشد.");
  }
  if (row.status !== "ACCEPTED" || !otherParticipant(row, actorId)) {
    throw new SocialError("forbidden", "این دوستی متعلق به تو نیست.");
  }

  await deleteFriendship(row.id);
}

export type FriendsOverview = {
  friends: FriendshipView[];
  incoming: FriendshipView[];
  outgoing: FriendshipView[];
};

export async function getFriendsOverview(actorId: string): Promise<FriendsOverview> {
  const [friends, incoming, outgoing] = await Promise.all([
    listAcceptedFriends(actorId),
    listIncomingRequests(actorId),
    listOutgoingRequests(actorId),
  ]);

  return { friends, incoming, outgoing };
}

export type FriendLeaderboard = RankedBoard & {
  week: WeekRange;
  friendCount: number;
  /** True when the board contains only the viewer. */
  onlySelf: boolean;
};

/**
 * Weekly board over accepted friends plus the viewer. XP comes from the
 * `XpEvent` ledger inside the viewer's current Saturday–Friday week, so last
 * week's XP never leaks into this week's rank.
 */
export async function getFriendLeaderboard(
  actorId: string,
  now: Date = new Date(),
  timeZone: string = APP_TIME_ZONE,
): Promise<FriendLeaderboard> {
  const friends = await listAcceptedFriends(actorId);
  const week = weekRangeFor(now, timeZone);
  const ids = [actorId, ...friends.map((friend) => friend.other.id)];
  const [profiles, weeklyXp] = await Promise.all([
    getProfilesByIds(ids),
    weeklyXpByUserIds(ids, week.start, week.end),
  ]);

  const entries = profiles.map((profile) => ({
    userId: profile.id,
    name: displayName(profile),
    level: profile.level,
    xp: weeklyXp.get(profile.id) ?? 0,
  }));

  return {
    ...rankLeaderboard(entries, actorId),
    week,
    friendCount: friends.length,
    onlySelf: friends.length === 0,
  };
}
