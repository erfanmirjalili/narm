/**
 * Pure friendship rules (S3-F).
 *
 * A friendship is symmetric: the pair is stored once under a key made from the
 * two user ids sorted. That makes duplicate and reversed requests impossible at
 * the database level, not just in the UI. Declining or removing deletes the
 * row, so a later request can start a fresh pending one.
 */

export type FriendshipStatus = "PENDING" | "ACCEPTED";

export type FriendshipRecord = {
  requesterId: string;
  addresseeId: string;
  pairKey: string;
  status: FriendshipStatus;
};

export type RequestOutcome = "requested" | "already_pending" | "already_friends";

/** Sorted `a:b` key; throws for a self-pair, which must never be stored. */
export function friendshipPairKey(firstId: string, secondId: string): string {
  if (firstId === secondId) {
    throw new Error("A user cannot befriend themselves.");
  }
  return [firstId, secondId].sort().join(":");
}

/** `null` when the ids are equal, otherwise the normalised pair. */
export function buildFriendshipPair(
  requesterId: string,
  addresseeId: string,
): FriendshipRecord | null {
  if (requesterId === addresseeId) return null;
  return {
    requesterId,
    addresseeId,
    pairKey: friendshipPairKey(requesterId, addresseeId),
    status: "PENDING",
  };
}

/** What sending a request should do given the current pair (if any). */
export function requestOutcome(existing: FriendshipRecord | null): RequestOutcome {
  if (!existing) return "requested";
  return existing.status === "ACCEPTED" ? "already_friends" : "already_pending";
}

export function isParticipant(record: FriendshipRecord, userId: string): boolean {
  return record.requesterId === userId || record.addresseeId === userId;
}

/** Pending requests are actionable only by the addressee. */
export function isIncomingPending(
  record: FriendshipRecord,
  userId: string,
): boolean {
  return record.status === "PENDING" && record.addresseeId === userId;
}

/** The other side of the pair, or `null` for a non-participant. */
export function otherParticipant(
  record: FriendshipRecord,
  userId: string,
): string | null {
  if (record.requesterId === userId) return record.addresseeId;
  if (record.addresseeId === userId) return record.requesterId;
  return null;
}
