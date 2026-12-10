import { describe, expect, it } from "vitest";
import { friendEmailSchema } from "./validation";
import {
  buildFriendshipPair,
  friendshipPairKey,
  isIncomingPending,
  isParticipant,
  otherParticipant,
  requestOutcome,
  type FriendshipRecord,
} from "./friendship";

const record: FriendshipRecord = {
  requesterId: "user-a",
  addresseeId: "user-b",
  pairKey: "user-a:user-b",
  status: "PENDING",
};

describe("friendship pair keys", () => {
  it("is symmetric regardless of who asks first", () => {
    expect(friendshipPairKey("b", "a")).toBe(friendshipPairKey("a", "b"));
    expect(friendshipPairKey("b", "a")).toBe("a:b");
  });

  it("rejects self pairs", () => {
    expect(() => friendshipPairKey("a", "a")).toThrow();
    expect(buildFriendshipPair("a", "a")).toBeNull();
  });

  it("builds a pending record for a valid pair", () => {
    expect(buildFriendshipPair("a", "b")).toEqual({
      requesterId: "a",
      addresseeId: "b",
      pairKey: "a:b",
      status: "PENDING",
    });
  });
});

describe("request outcomes", () => {
  it("creates when there is no row and never duplicates", () => {
    expect(requestOutcome(null)).toBe("requested");
    expect(requestOutcome({ ...record })).toBe("already_pending");
    expect(requestOutcome({ ...record, status: "ACCEPTED" })).toBe("already_friends");
  });

  it("treats reversed pending rows as already pending instead of a second row", () => {
    const reversed: FriendshipRecord = {
      ...record,
      requesterId: "user-b",
      addresseeId: "user-a",
    };
    expect(requestOutcome(reversed)).toBe("already_pending");
  });
});

describe("pending requests", () => {
  it("is actionable only by the addressee", () => {
    expect(isIncomingPending(record, "user-b")).toBe(true);
    expect(isIncomingPending(record, "user-a")).toBe(false);
    expect(isIncomingPending({ ...record, status: "ACCEPTED" }, "user-b")).toBe(false);
  });

  it("knows the other participant on both sides", () => {
    expect(otherParticipant(record, "user-a")).toBe("user-b");
    expect(otherParticipant(record, "user-b")).toBe("user-a");
    expect(otherParticipant(record, "stranger")).toBeNull();
    expect(isParticipant(record, "stranger")).toBe(false);
  });
});

describe("friend request input", () => {
  it("trims and lower-cases a valid email", () => {
    expect(friendEmailSchema.parse("  Friend@Example.COM ")).toBe("friend@example.com");
  });

  it("rejects malformed and over-long emails", () => {
    expect(friendEmailSchema.safeParse("not-an-email").success).toBe(false);
    expect(friendEmailSchema.safeParse("").success).toBe(false);
    expect(friendEmailSchema.safeParse(`${"a".repeat(200)}@example.com`).success).toBe(false);
  });
});
