/**
 * Public quiz-result sharing — pure, deterministic helpers.
 *
 * A result page is opt-in: it exists only after the learner presses the share
 * button. The token is long and random, so a result cannot be guessed. These
 * helpers only build the token, choose the visible name, build card text and
 * decide whether a link is still alive; they never change scores, XP, streaks
 * or the pet.
 */

export const SHARE_TOKEN_BYTES = 24;
/** 24 bytes become 32 base64url characters (no padding). */
export const SHARE_TOKEN_LENGTH = (SHARE_TOKEN_BYTES * 4) / 3;
/** A public link goes dark on its own after this many days. */
export const SHARE_TTL_DAYS = 30;

const BASE64_URL =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32}$/;

/** URL-safe base64 without padding, so the token is safe in every chat app. */
export function createShareTokenFromBytes(bytes: Uint8Array): string {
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

/** Cheap check before a database lookup; rejects paths and shortened tokens. */
export function isShareToken(value: string): boolean {
  return value.length === SHARE_TOKEN_LENGTH && TOKEN_PATTERN.test(value);
}

export function shareExpiryFrom(now: Date): Date {
  return new Date(now.getTime() + SHARE_TTL_DAYS * 24 * 60 * 60 * 1000);
}

/** Expired or revoked links read as missing, not as an error page. */
export function isShareActive(
  share: { expiresAt: Date; revokedAt: Date | null },
  now: Date = new Date(),
): boolean {
  return share.revokedAt === null && share.expiresAt.getTime() > now.getTime();
}

/**
 * The only name the public page may show is the first word of the profile
 * name, and only when the learner left name sharing on. A hidden name is
 * `null`, so callers can omit the whole line instead of showing a placeholder.
 */
export function firstNameFor(
  name: string | null | undefined,
  showName: boolean,
): string | null {
  if (!showName) return null;
  const trimmed = name?.trim();
  if (!trimmed) return null;
  const first = trimmed.split(/\s+/)[0] ?? "";
  if (!first) return null;
  return first.slice(0, 24);
}

export function sharePercent(score: number, maxScore: number): number {
  if (!Number.isFinite(score) || !Number.isFinite(maxScore) || maxScore <= 0) {
    return 0;
  }
  return Math.min(100, Math.max(0, Math.round((score / maxScore) * 100)));
}

export type ShareCardInput = {
  courseTitle: string;
  lessonTitle: string;
  score: number;
  maxScore: number;
  studentName: string | null;
  streak: number;
  level: number;
  /** e.g. "گربه · نوجوان", or null when the learner has no pet yet. */
  petLabel: string | null;
};

export type ShareCardText = {
  /** Big score line used on the page and image card. */
  scoreLine: string;
  /** Who took the quiz, with a neutral fallback when the name is hidden. */
  whoLine: string;
  /** Short stat chips. */
  stats: string[];
  /** One sentence for Open Graph, Twitter and the image alt text. */
  description: string;
  cta: string;
};

export function buildShareCardText(input: ShareCardInput): ShareCardText {
  const score = Math.max(0, Math.trunc(input.score));
  const maxScore = Math.max(0, Math.trunc(input.maxScore));
  const streak = Math.max(0, Math.trunc(input.streak));
  const level = Math.max(1, Math.trunc(input.level));

  const scoreLine = `${score} از ${maxScore} پاسخ درست`;
  const who = input.studentName
    ? `${input.studentName} در درس «${input.lessonTitle}» از دورهٔ «${input.courseTitle}»`
    : `یک دانشجو در درس «${input.lessonTitle}» از دورهٔ «${input.courseTitle}»`;

  const stats = [
    `سطح ${level}`,
    `${streak} روز پیاپی`,
    input.petLabel ? `پت: ${input.petLabel}` : "پت هنوز فعال نشده",
  ];

  return {
    scoreLine,
    whoLine: `${who} ${scoreLine}.`,
    stats,
    description: `${who} ${scoreLine}. ${stats.join(" · ")}.`,
    cta: "تو هم امتحان کن",
  };
}
