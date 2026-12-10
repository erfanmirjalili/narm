import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { weekRangeFor } from "@/domain/social/week";
import {
  acceptFriendRequest,
  declineFriendRequest,
  getFriendLeaderboard,
  getFriendsOverview,
  removeFriend,
  sendFriendRequest,
  SocialError,
} from "./friends";

/**
 * Integration tests for friendships and the weekly friends leaderboard against
 * a real PostgreSQL database: uniqueness in both directions, RBAC-ish service
 * rules, deletion, and XP that is strictly scoped to the current Tehran week.
 */
const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const users = { viewer: "", friend: "", other: "", stranger: "" };
const emails = {
  viewer: `social-viewer-${suffix}@narm.test`,
  friend: `social-friend-${suffix}@narm.test`,
  other: `social-other-${suffix}@narm.test`,
  stranger: `social-stranger-${suffix}@narm.test`,
};

const week = weekRangeFor(new Date());

async function addXp(userId: string, amount: number, createdAt: Date, tag: string) {
  await prisma.xpEvent.create({
    data: {
      userId,
      amount,
      reason: "test_week",
      sourceId: `${tag}-${suffix}`,
      createdAt,
    },
  });
}

describe.skipIf(!hasDatabase)("friends and weekly leaderboard (integration)", () => {
  beforeAll(async () => {
    const [viewer, friend, other, stranger] = await Promise.all([
      prisma.user.create({
        data: { email: emails.viewer, name: "بیننده", level: 4 },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: emails.friend, name: "دوست", level: 2 },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: emails.other, name: "دیگری", level: 3 },
        select: { id: true },
      }),
      prisma.user.create({
        data: { email: emails.stranger, name: "غریبه" },
        select: { id: true },
      }),
    ]);

    users.viewer = viewer.id;
    users.friend = friend.id;
    users.other = other.id;
    users.stranger = stranger.id;
  });

  afterAll(async () => {
    if (!hasDatabase) return;

    await prisma.friendship.deleteMany({
      where: {
        OR: [
          { requester: { email: { contains: suffix } } },
          { addressee: { email: { contains: suffix } } },
        ],
      },
    });
    await prisma.user.deleteMany({ where: { email: { contains: suffix } } });
    await prisma.$disconnect();
  });

  it("creates one pending row and never duplicates repeated or reversed requests", async () => {
    const first = await sendFriendRequest(users.viewer, emails.friend);
    expect(first.outcome).toBe("requested");

    const again = await sendFriendRequest(users.viewer, emails.friend);
    expect(again.outcome).toBe("already_pending");

    // The friend asks back: still the same single row, not a second request.
    const reversed = await sendFriendRequest(users.friend, emails.viewer);
    expect(reversed.outcome).toBe("already_pending");

    const rows = await prisma.friendship.findMany({
      where: {
        OR: [
          { requesterId: users.viewer, addresseeId: users.friend },
          { requesterId: users.friend, addresseeId: users.viewer },
        ],
      },
    });
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("PENDING");
  });

  it("rejects self requests and unknown emails", async () => {
    await expect(
      sendFriendRequest(users.viewer, emails.viewer),
    ).rejects.toMatchObject({ code: "invalid" });

    await expect(
      sendFriendRequest(users.viewer, `nobody-${suffix}@narm.test`),
    ).rejects.toMatchObject({ code: "not_found" });

    await expect(
      sendFriendRequest(users.viewer, "not-an-email"),
    ).rejects.toBeInstanceOf(SocialError);
  });

  it("lets only the addressee accept or decline a pending request", async () => {
    const { incoming } = await getFriendsOverview(users.friend);
    const request = incoming.find((row) => row.other.id === users.viewer);
    expect(request).toBeDefined();

    // The requester cannot accept on their own request.
    await expect(
      acceptFriendRequest(users.viewer, request!.id),
    ).rejects.toMatchObject({ code: "forbidden" });

    await acceptFriendRequest(users.friend, request!.id);

    const row = await prisma.friendship.findUniqueOrThrow({
      where: { id: request!.id },
      select: { status: true },
    });
    expect(row.status).toBe("ACCEPTED");

    // Accepting twice is a conflict, not a silent second change.
    await expect(
      acceptFriendRequest(users.friend, request!.id),
    ).rejects.toBeInstanceOf(SocialError);

    const overview = await getFriendsOverview(users.friend);
    expect(overview.friends.map((friend) => friend.other.email)).toContain(emails.viewer);
    expect(overview.incoming).toHaveLength(0);
  });

  it("declines by deleting the pending row so a later request starts fresh", async () => {
    await sendFriendRequest(users.other, emails.stranger);
    const { incoming } = await getFriendsOverview(users.stranger);
    const request = incoming.find((row) => row.other.id === users.other);
    expect(request).toBeDefined();

    await declineFriendRequest(users.stranger, request!.id);
    expect(
      await prisma.friendship.count({ where: { id: request!.id } }),
    ).toBe(0);

    const retry = await sendFriendRequest(users.other, emails.stranger);
    expect(retry.outcome).toBe("requested");
  });

  it("removes an accepted friendship and blocks outsiders", async () => {
    const { friends } = await getFriendsOverview(users.viewer);
    const friendship = friends.find((row) => row.other.id === users.friend);
    expect(friendship).toBeDefined();

    await expect(
      removeFriend(users.stranger, friendship!.id),
    ).rejects.toMatchObject({ code: "forbidden" });

    await removeFriend(users.viewer, friendship!.id);
    expect(
      await prisma.friendship.count({ where: { id: friendship!.id } }),
    ).toBe(0);
    expect((await getFriendsOverview(users.viewer)).friends).toHaveLength(0);
  });

  it("ranks only accepted friends plus the viewer inside the current week", async () => {
    // Re-friend the pair, then add XP: this week, last week and for a non-friend.
    await sendFriendRequest(users.viewer, emails.friend);
    const { incoming } = await getFriendsOverview(users.friend);
    const request = incoming.find((row) => row.other.id === users.viewer);
    await acceptFriendRequest(users.friend, request!.id);

    const thisWeek = new Date(week.start.getTime() + 60 * 60 * 1000);
    const lastWeek = new Date(week.start.getTime() - 60 * 60 * 1000);

    await addXp(users.viewer, 10, thisWeek, "viewer-now");
    await addXp(users.viewer, 50, lastWeek, "viewer-old");
    await addXp(users.friend, 30, thisWeek, "friend-now");
    await addXp(users.other, 90, thisWeek, "other-now");

    const board = await getFriendLeaderboard(users.viewer, new Date());

    expect(board.total).toBe(2);
    expect(board.friendCount).toBe(1);
    expect(board.onlySelf).toBe(false);
    expect(board.top.map((entry) => entry.name)).toEqual(["دوست", "بیننده"]);
    expect(board.top.map((entry) => entry.xp)).toEqual([30, 10]);
    expect(board.viewer).toMatchObject({ rank: 2, xp: 10 });
    // The non-friend's 90 XP and the viewer's 50 XP from last week never appear.
    expect(board.top.some((entry) => entry.userId === users.other)).toBe(false);
    expect(board.top.reduce((sum, entry) => sum + entry.xp, 0)).toBe(40);
  });

  it("returns an only-self board without friends", async () => {
    const board = await getFriendLeaderboard(users.stranger, new Date());

    expect(board.onlySelf).toBe(true);
    expect(board.friendCount).toBe(0);
    expect(board.total).toBe(1);
    expect(board.viewer?.isViewer).toBe(true);
  });
});
