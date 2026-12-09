import { describe, expect, it } from "vitest";
import { addDays, daysBetween, localDayKey, localDayStart } from "./local-day";

describe("localDayKey", () => {
  it("uses the Tehran calendar day, not the UTC day", () => {
    // 20:29 UTC is 23:59 in Tehran (UTC+03:30, no DST).
    expect(localDayKey(new Date("2026-12-09T20:29:00.000Z"))).toBe("2026-12-09");
    // One minute later the Tehran day has rolled over.
    expect(localDayKey(new Date("2026-12-09T20:30:00.000Z"))).toBe("2026-12-10");
  });

  it("handles a custom timezone", () => {
    expect(localDayKey(new Date("2026-12-09T23:00:00.000Z"), "UTC")).toBe("2026-12-09");
    expect(localDayKey(new Date("2026-12-09T23:00:00.000Z"), "Asia/Tokyo")).toBe(
      "2026-12-10",
    );
  });
});

describe("localDayStart", () => {
  it("returns UTC midnight of the local date", () => {
    const day = localDayStart(new Date("2026-12-09T20:30:00.000Z"));
    expect(day.toISOString()).toBe("2026-12-10T00:00:00.000Z");
  });
});

describe("day arithmetic", () => {
  it("adds whole days", () => {
    const day = new Date("2026-12-09T00:00:00.000Z");
    expect(addDays(day, 1).toISOString()).toBe("2026-12-10T00:00:00.000Z");
    expect(addDays(day, -1).toISOString()).toBe("2026-12-08T00:00:00.000Z");
  });

  it("measures whole days between dates", () => {
    expect(
      daysBetween(
        new Date("2026-12-09T00:00:00.000Z"),
        new Date("2026-12-10T00:00:00.000Z"),
      ),
    ).toBe(1);
    expect(
      daysBetween(
        new Date("2026-12-09T00:00:00.000Z"),
        new Date("2026-12-09T00:00:00.000Z"),
      ),
    ).toBe(0);
    expect(
      daysBetween(
        new Date("2026-12-09T00:00:00.000Z"),
        new Date("2026-12-12T00:00:00.000Z"),
      ),
    ).toBe(3);
  });
});
