/**
 * Pure rules for shareable friend-invite links.
 *
 * A link is a long random bearer token. It stays reusable until it expires or
 * the inviter regenerates/revokes it, so one learner can invite several
 * friends with the same link. These helpers never touch friendships or the
 * database; they only build/validate tokens and decide whether a link is live.
 */

export const FRIEND_INVITE_TOKEN_BYTES = 24;
/** 24 bytes become 32 base64url characters (no padding). */
export const FRIEND_INVITE_TOKEN_LENGTH =
  (FRIEND_INVITE_TOKEN_BYTES * 4) / 3;
export const FRIEND_INVITE_TTL_DAYS = 30;

const BASE64_URL =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32}$/;

/** URL-safe base64 without padding, safe to paste into any chat app. */
export function createFriendInviteTokenFromBytes(bytes: Uint8Array): string {
  let output = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index]!;
    const second = bytes[index + 1];
    const third = bytes[index + 2];

    output += BASE64_URL[first >> 2];
    output += BASE64_URL[((first & 0x03) << 4) | ((second ?? 0) >> 4)];
    if (second === undefined) break;

    output += BASE64_URL[((second & 0x0f) << 2) | ((third ?? 0) >> 6)];
    if (third === undefined) break;

    output += BASE64_URL[third & 0x3f];
  }
  return output;
}

/** Cheap check before a database lookup; rejects paths and short tokens. */
export function isFriendInviteToken(value: string): boolean {
  return (
    value.length === FRIEND_INVITE_TOKEN_LENGTH && TOKEN_PATTERN.test(value)
  );
}

export function friendInviteExpiryFrom(now: Date): Date {
  return new Date(
    now.getTime() + FRIEND_INVITE_TTL_DAYS * 24 * 60 * 60 * 1000,
  );
}

/** Expired links behave like missing links, never like an error page. */
export function isFriendInviteActive(
  invite: { expiresAt: Date },
  now: Date = new Date(),
): boolean {
  return invite.expiresAt.getTime() > now.getTime();
}
