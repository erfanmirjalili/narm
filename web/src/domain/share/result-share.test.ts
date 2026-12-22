import { describe, expect, it } from "vitest";
import {
  buildShareCardText,
  createShareTokenFromBytes,
  firstNameFor,
  isShareActive,
  isShareToken,
  SHARE_TTL_DAYS,
  SHARE_TOKEN_LENGTH,
  shareExpiryFrom,
  sharePercent,
} from "./result-share";

describe("share tokens", () => {
  it("builds a fixed 32-character URL-safe token", () => {
    const bytes = Uint8Array.from(
      Array.from({ length: 24 }, (_, index) => (index * 37) % 256),
    );
    const token = createShareTokenFromBytes(bytes);

    expect(token).toHaveLength(SHARE_TOKEN_LENGTH);
    expect(isShareToken(token)).toBe(true);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("rejects short tokens, paths and padding", () => {
    expect(isShareToken("short")).toBe(false);
    expect(isShareToken(`${"a".repeat(31)}=`)).toBe(false);
    expect(isShareToken(`../${"a".repeat(29)}`)).toBe(false);
  });
});

describe("share lifetime", () => {
  const now = new Date("2026-12-11T12:00:00.000Z");

  it("expires after the fixed window", () => {
    const expiresAt = shareExpiryFrom(now);
    expect(expiresAt.getTime() - now.getTime()).toBe(
      SHARE_TTL_DAYS * 24 * 60 * 60 * 1000,
    );
    expect(isShareActive({ expiresAt, revokedAt: null }, now)).toBe(true);
    expect(
      isShareActive(
        { expiresAt, revokedAt: null },
        new Date(expiresAt.getTime() + 1),
      ),
    ).toBe(false);
  });

  it("treats a revoked link as gone even before expiry", () => {
    expect(
      isShareActive({ expiresAt: shareExpiryFrom(now), revokedAt: now }, now),
    ).toBe(false);
  });
});

describe("visible name", () => {
  it("shows only the first word when sharing is on", () => {
    expect(firstNameFor("  سارا محمدی ", true)).toBe("سارا");
    expect(firstNameFor("سارا", true)).toBe("سارا");
  });

  it("returns null when the learner hid their name", () => {
    expect(firstNameFor("سارا محمدی", false)).toBeNull();
    expect(firstNameFor(null, true)).toBeNull();
    expect(firstNameFor("   ", true)).toBeNull();
  });
});

describe("share text", () => {
  it("computes a clamped percent", () => {
    expect(sharePercent(3, 4)).toBe(75);
    expect(sharePercent(0, 0)).toBe(0);
    expect(sharePercent(9, 4)).toBe(100);
  });

  it("builds a neutral card when the name is hidden", () => {
    const text = buildShareCardText({
      courseTitle: "طراحی سیستم",
      lessonTitle: "مقدمه",
      score: 3,
      maxScore: 4,
      studentName: null,
      streak: 5,
      level: 2,
      petLabel: "خرچنگ · نوزاد",
    });

    expect(text.whoLine).toContain("یک دانشجو");
    expect(text.whoLine).not.toContain("سارا");
    expect(text.scoreLine).toBe("3 از 4 پاسخ درست");
    expect(text.stats).toContain("5 روز پیاپی");
    expect(text.stats).toContain("پت: خرچنگ · نوزاد");
    expect(text.description).toContain("سطح 2");
  });

  it("omits the pet stat when the learner has no pet yet", () => {
    const text = buildShareCardText({
      courseTitle: "طراحی سیستم",
      lessonTitle: "مقدمه",
      score: 2,
      maxScore: 4,
      studentName: null,
      streak: 0,
      level: 1,
      petLabel: null,
    });

    expect(text.stats).toEqual(["سطح 1", "0 روز پیاپی"]);
    expect(text.description).not.toContain("فعال نشده");
    expect(text.description).not.toContain("پت:");
  });
});
