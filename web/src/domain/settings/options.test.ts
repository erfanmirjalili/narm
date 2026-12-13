import { describe, expect, it } from "vitest";
import {
  AVATARS,
  AVATAR_KEYS,
  SUPPORTED_TIME_ZONES,
  TIME_ZONE_OPTIONS,
  avatarFor,
  isAvatarKey,
  isSupportedTimeZone,
  timeZoneLabel,
} from "./options";

describe("avatar allow-list", () => {
  it("derives the keys from the avatar list with no duplicates", () => {
    expect(AVATAR_KEYS).toEqual(AVATARS.map((avatar) => avatar.key));
    expect(new Set(AVATAR_KEYS).size).toBe(AVATAR_KEYS.length);
  });

  it("accepts every listed key and rejects anything else", () => {
    for (const key of AVATAR_KEYS) {
      expect(isAvatarKey(key)).toBe(true);
    }
    expect(isAvatarKey("dragon")).toBe(false);
    expect(isAvatarKey("")).toBe(false);
  });

  it("falls back to the boy for legacy or unknown stored values", () => {
    expect(avatarFor("girl")).toMatchObject({ key: "girl", label: "دختر" });
    expect(avatarFor("owl")).toBe(AVATARS[0]);
    expect(avatarFor("nope")).toBe(AVATARS[0]);
  });
});

describe("timezone allow-list", () => {
  it("labels every supported zone exactly once", () => {
    expect(TIME_ZONE_OPTIONS.map((option) => option.value)).toEqual([
      ...SUPPORTED_TIME_ZONES,
    ]);
    expect(new Set(SUPPORTED_TIME_ZONES).size).toBe(SUPPORTED_TIME_ZONES.length);
  });

  it("accepts every supported zone and rejects an invalid one", () => {
    for (const zone of SUPPORTED_TIME_ZONES) {
      expect(isSupportedTimeZone(zone)).toBe(true);
    }
    expect(isSupportedTimeZone("Mars/Olympus")).toBe(false);
    expect(isSupportedTimeZone("")).toBe(false);
  });

  it("only lists zones the runtime can actually resolve", () => {
    for (const zone of SUPPORTED_TIME_ZONES) {
      expect(() =>
        new Intl.DateTimeFormat("en-US", { timeZone: zone }).format(new Date()),
      ).not.toThrow();
    }
  });

  it("returns the human label, or the raw value for unknown stored zones", () => {
    expect(timeZoneLabel("Asia/Tehran")).toContain("تهران");
    expect(timeZoneLabel("Mars/Olympus")).toBe("Mars/Olympus");
  });
});
