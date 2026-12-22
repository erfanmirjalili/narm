import { describe, expect, it } from "vitest";
import {
  createFriendInviteTokenFromBytes,
  FRIEND_INVITE_TOKEN_LENGTH,
  FRIEND_INVITE_TTL_DAYS,
  friendInviteExpiryFrom,
  isFriendInviteActive,
  isFriendInviteToken,
} from "./friend-invite";

describe("friend invite tokens", () => {
  it("builds a fixed 32-character URL-safe token", () => {
    const bytes = Uint8Array.from(
      Array.from({ length: 24 }, (_, index) => (index * 37) % 256),
    );
    const token = createFriendInviteTokenFromBytes(bytes);

    expect(token).toHaveLength(FRIEND_INVITE_TOKEN_LENGTH);
    expect(isFriendInviteToken(token)).toBe(true);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("rejects short tokens, paths and padding", () => {
    expect(isFriendInviteToken("short")).toBe(false);
    expect(isFriendInviteToken(`${"a".repeat(31)}=`)).toBe(false);
    expect(isFriendInviteToken(`../${"a".repeat(29)}`)).toBe(false);
  });
});

describe("friend invite lifetime", () => {
  const now = new Date("2026-12-22T12:00:00.000Z");

  it("expires after the fixed window", () => {
    const expiresAt = friendInviteExpiryFrom(now);
    expect(expiresAt.getTime() - now.getTime()).toBe(
      FRIEND_INVITE_TTL_DAYS * 24 * 60 * 60 * 1000,
    );
    expect(isFriendInviteActive({ expiresAt }, now)).toBe(true);
    expect(
      isFriendInviteActive({ expiresAt }, new Date(expiresAt.getTime() + 1)),
    ).toBe(false);
  });
});
