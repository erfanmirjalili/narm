import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  createFriendInviteTokenFromBytes,
  FRIEND_INVITE_TTL_DAYS,
  isFriendInviteToken,
} from "@/domain/social/friend-invite";
import { friendshipPairKey } from "@/domain/social/friendship";
import {
  acceptFriendInvite,
  createFriendInvite,
  getActiveFriendInvite,
  getFriendInvite,
  revokeFriendInvite,
} from "./friend-invites";
import { sendFriendRequest } from "./friends";

const hasDatabase = Boolean(process.env.DATABASE_URL);
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const emails = {
  inviter: `invite-inviter-${suffix}@narm.test`,
  visitor: `invite-visitor-${suffix}@narm.test`,
  pendingRequester: `invite-pending-requester-${suffix}@narm.test`,
  pendingAddressee: `invite-pending-addressee-${suffix}@narm.test`,
  revoker: `invite-revoker-${suffix}@narm.test`,
};

const users: Record<keyof typeof emails, string> = {
  inviter: "",
  visitor: "",
  pendingRequester: "",
  pendingAddressee: "",
  revoker: "",
};

const now = new Date("2026-12-22T10:00:00.000Z");

describe.skipIf(!hasDatabase)("friend invite links (integration)", () => {
  beforeAll(async () => {
    const entries = await Promise.all(
      Object.entries(emails).map(async ([key, email]) => {
        const user = await prisma.user.create({
          data: {
            email,
            name: key === "inviter" ? "دعوت‌کننده" : `کاربر ${key}`,
            level: key === "inviter" ? 4 : 1,
          },
          select: { id: true },
        });
        return [key, user.id] as const;
      }),
    );
    for (const [key, id] of entries) {
      users[key as keyof typeof emails] = id;
    }
  });

  afterAll(async () => {
    if (!hasDatabase) return;
    await prisma.user.deleteMany({ where: { email: { contains: suffix } } });
    await prisma.$disconnect();
  });

  it("builds a fixed 32-character token from random bytes", () => {
    const token = createFriendInviteTokenFromBytes(
      Uint8Array.from({ length: 24 }, (_, index) => index * 11),
    );
    expect(token).toHaveLength(32);
    expect(isFriendInviteToken(token)).toBe(true);
  });

  it("creates one active link, exposes only public inviter data, and rotates it", async () => {
    const first = await createFriendInvite(users.inviter, now);
    expect(isFriendInviteToken(first.token)).toBe(true);
    expect(first.expiresAt.getTime() - now.getTime()).toBe(
      FRIEND_INVITE_TTL_DAYS * 24 * 60 * 60 * 1000,
    );
    expect(await getActiveFriendInvite(users.inviter, now)).toEqual(first);

    const view = await getFriendInvite(first.token, now);
    expect(view).not.toBeNull();
    expect(view!.inviter).toEqual({
      id: users.inviter,
      name: "دعوت‌کننده",
      level: 4,
      xp: 0,
    });
    expect("email" in view!.inviter).toBe(false);
    expect(view!.expiresAt).toEqual(first.expiresAt);

    const second = await createFriendInvite(users.inviter, now);
    expect(second.token).not.toBe(first.token);
    expect(await getFriendInvite(first.token, now)).toBeNull();
    expect((await getFriendInvite(second.token, now))?.inviter.id).toBe(
      users.inviter,
    );
    expect(await getActiveFriendInvite(users.inviter, now)).toEqual(second);
  });

  it("treats expired links as inactive and refuses to accept them", async () => {
    const invite = await createFriendInvite(users.inviter, now);
    const afterExpiry = new Date(
      invite.expiresAt.getTime() + 1,
    );

    expect(await getFriendInvite(invite.token, afterExpiry)).toBeNull();
    expect(await getActiveFriendInvite(users.inviter, afterExpiry)).toBeNull();
    await expect(
      acceptFriendInvite(users.visitor, invite.token, afterExpiry),
    ).rejects.toMatchObject({ code: "not_found" });

    const pairKey = friendshipPairKey(users.inviter, users.visitor);
    expect(
      await prisma.friendship.count({ where: { pairKey } }),
    ).toBe(0);
  });

  it("accepts a link into one symmetric friendship and is idempotent", async () => {
    const invite = await createFriendInvite(users.inviter, now);

    await expect(
      acceptFriendInvite(users.inviter, invite.token, now),
    ).rejects.toMatchObject({ code: "invalid" });

    const result = await acceptFriendInvite(users.visitor, invite.token, now);
    expect(result).toEqual({ outcome: "accepted", inviterName: "دعوت‌کننده" });

    const pairKey = friendshipPairKey(users.inviter, users.visitor);
    const rows = await prisma.friendship.findMany({ where: { pairKey } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      requesterId: users.inviter,
      addresseeId: users.visitor,
      status: "ACCEPTED",
    });

    const again = await acceptFriendInvite(users.visitor, invite.token, now);
    expect(again).toEqual({
      outcome: "already_friends",
      inviterName: "دعوت‌کننده",
    });
    expect(await prisma.friendship.count({ where: { pairKey } })).toBe(1);
  });

  it("accepts an existing pending request instead of creating a second row", async () => {
    // Direction 1: the visitor had already sent a request to the inviter.
    await sendFriendRequest(users.pendingRequester, emails.inviter);
    const firstInvite = await createFriendInvite(users.inviter, now);
    const first = await acceptFriendInvite(
      users.pendingRequester,
      firstInvite.token,
      now,
    );
    expect(first.outcome).toBe("accepted");

    const firstKey = friendshipPairKey(users.inviter, users.pendingRequester);
    const firstRows = await prisma.friendship.findMany({
      where: { pairKey: firstKey },
    });
    expect(firstRows).toHaveLength(1);
    expect(firstRows[0].status).toBe("ACCEPTED");

    // Direction 2: the inviter had already sent a pending request.
    await sendFriendRequest(users.inviter, emails.pendingAddressee);
    const secondInvite = await createFriendInvite(users.inviter, now);
    const second = await acceptFriendInvite(
      users.pendingAddressee,
      secondInvite.token,
      now,
    );
    expect(second.outcome).toBe("accepted");

    const secondKey = friendshipPairKey(users.inviter, users.pendingAddressee);
    const secondRows = await prisma.friendship.findMany({
      where: { pairKey: secondKey },
    });
    expect(secondRows).toHaveLength(1);
    expect(secondRows[0].status).toBe("ACCEPTED");
  });

  it("rejects malformed and unknown tokens and lets the owner revoke a link", async () => {
    await expect(
      acceptFriendInvite(users.visitor, "short"),
    ).rejects.toMatchObject({ code: "not_found" });
    await expect(
      acceptFriendInvite(users.visitor, "a".repeat(32)),
    ).rejects.toMatchObject({ code: "not_found" });

    const invite = await createFriendInvite(users.revoker, now);
    expect(await revokeFriendInvite(users.revoker)).toBe(true);
    expect(await revokeFriendInvite(users.revoker)).toBe(false);
    expect(await getActiveFriendInvite(users.revoker, now)).toBeNull();
    expect(await getFriendInvite(invite.token, now)).toBeNull();
    await expect(
      acceptFriendInvite(users.visitor, invite.token, now),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});
