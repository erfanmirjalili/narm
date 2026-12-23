import { describe, expect, it } from "vitest";
import {
  LEAGUE_GROUP_CAPACITY,
  LEAGUE_TIERS,
  leagueTierForLevel,
  leagueTierInfo,
  leagueWeekMarker,
} from "./league";

describe("leagueTierForLevel", () => {
  it("maps levels to the documented bronze, silver and gold tiers", () => {
    expect(leagueTierForLevel(1)).toBe("BRONZE");
    expect(leagueTierForLevel(2)).toBe("BRONZE");
    expect(leagueTierForLevel(3)).toBe("SILVER");
    expect(leagueTierForLevel(4)).toBe("SILVER");
    expect(leagueTierForLevel(5)).toBe("GOLD");
    expect(leagueTierForLevel(12)).toBe("GOLD");
  });

  it("treats invalid or missing levels as the bronze tier", () => {
    expect(leagueTierForLevel(0)).toBe("BRONZE");
    expect(leagueTierForLevel(-4)).toBe("BRONZE");
    expect(leagueTierForLevel(Number.NaN)).toBe("BRONZE");
    expect(leagueTierForLevel(Number.POSITIVE_INFINITY)).toBe("BRONZE");
  });

  it("exposes Persian labels and level ranges for every tier", () => {
    expect(LEAGUE_TIERS.map((tier) => tier.key)).toEqual([
      "BRONZE",
      "SILVER",
      "GOLD",
    ]);
    expect(leagueTierInfo("BRONZE")).toMatchObject({
      label: "لیگ برنزی",
      rangeLabel: "سطح ۱ تا ۲",
    });
    expect(leagueTierInfo("SILVER")).toMatchObject({
      label: "لیگ نقره‌ای",
      rangeLabel: "سطح ۳ تا ۴",
    });
    expect(leagueTierInfo("GOLD")).toMatchObject({
      label: "لیگ طلایی",
      rangeLabel: "سطح ۵ به بالا",
    });
    expect(LEAGUE_GROUP_CAPACITY).toBe(20);
  });
});

describe("leagueWeekMarker", () => {
  it("turns a Saturday day key into a UTC-midnight database date", () => {
    const marker = leagueWeekMarker({ startDay: "2026-12-19" });
    expect(marker.toISOString()).toBe("2026-12-19T00:00:00.000Z");
    expect(marker.getUTCDay()).toBe(6);
  });
});
