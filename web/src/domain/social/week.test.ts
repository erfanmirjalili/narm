import { describe, expect, it } from "vitest";
import { rankLeaderboard, weekRangeFor } from "./week";

describe("weekly range", () => {
  it("starts on Saturday 00:00 Tehran and ends the next Saturday", () => {
    const range = weekRangeFor(new Date("2026-12-10T12:00:00Z")); // Thursday

    expect(range.startDay).toBe("2026-12-05");
    expect(range.start.toISOString()).toBe("2026-12-04T20:30:00.000Z");
    expect(range.end.toISOString()).toBe("2026-12-11T20:30:00.000Z");
  });

  it("keeps Friday night in the old week and Saturday midnight in the new one", () => {
    const fridayLate = weekRangeFor(new Date("2026-12-11T20:29:59Z"));
    expect(fridayLate.startDay).toBe("2026-12-05");

    const saturday = weekRangeFor(new Date("2026-12-11T20:30:00Z"));
    expect(saturday.startDay).toBe("2026-12-12");
    expect(saturday.start.toISOString()).toBe("2026-12-11T20:30:00.000Z");
    expect(saturday.end.toISOString()).toBe("2026-12-18T20:30:00.000Z");
  });

  it("is exactly seven days long for every day of a week", () => {
    for (let day = 5; day <= 11; day += 1) {
      const dayPart = String(day).padStart(2, "0");
      const range = weekRangeFor(new Date(`2026-12-${dayPart}T10:00:00Z`));
      expect(range.startDay).toBe("2026-12-05");
      expect(range.end.getTime() - range.start.getTime()).toBe(7 * 24 * 60 * 60 * 1000);
    }
  });

  it("uses the viewer's timezone for the Saturday boundary", () => {
    // 2026-12-11 18:00 in Los Angeles (PST) is still Friday there, while it is
    // already Saturday morning in Tehran/UTC.
    const fridayNight = new Date("2026-12-12T02:00:00Z");
    const la = weekRangeFor(fridayNight, "America/Los_Angeles");
    expect(la.startDay).toBe("2026-12-05");
    expect(la.start.toISOString()).toBe("2026-12-05T08:00:00.000Z");
    expect(la.end.toISOString()).toBe("2026-12-12T08:00:00.000Z");
    expect(weekRangeFor(fridayNight).startDay).toBe("2026-12-12");

    // 2026-12-12 01:00 in Los Angeles has crossed into the new local week.
    const saturday = weekRangeFor(
      new Date("2026-12-12T09:00:00Z"),
      "America/Los_Angeles",
    );
    expect(saturday.startDay).toBe("2026-12-12");
    expect(saturday.start.toISOString()).toBe("2026-12-12T08:00:00.000Z");
    expect(saturday.end.toISOString()).toBe("2026-12-19T08:00:00.000Z");
  });
});

describe("leaderboard ranking", () => {
  const entries = [
    { userId: "a", name: "آ", level: 2, xp: 40 },
    { userId: "b", name: "ب", level: 5, xp: 120 },
    { userId: "c", name: "پ", level: 3, xp: 40 },
    { userId: "viewer", name: "من", level: 1, xp: 10 },
  ];

  it("sorts by weekly XP, breaks ties by name and ranks from one", () => {
    const board = rankLeaderboard(entries, "a");

    expect(board.top.map((entry) => entry.userId)).toEqual(["b", "a", "c", "viewer"]);
    expect(board.top.map((entry) => entry.rank)).toEqual([1, 2, 3, 4]);
    expect(board.total).toBe(4);
  });

  it("keeps the viewer's real rank even when they are outside the top list", () => {
    const board = rankLeaderboard([...entries, { userId: "x", name: "ایکس", level: 1, xp: 5 }], "viewer", 2);

    expect(board.top).toHaveLength(2);
    expect(board.viewer).toMatchObject({ userId: "viewer", rank: 4, isViewer: true });
    expect(board.total).toBe(5);
  });

  it("marks only the viewer and handles an empty board", () => {
    const board = rankLeaderboard(entries, "c");
    expect(board.top.filter((entry) => entry.isViewer)).toHaveLength(1);
    expect(board.top.find((entry) => entry.isViewer)?.userId).toBe("c");

    const empty = rankLeaderboard([], "nobody");
    expect(empty).toEqual({ top: [], viewer: null, total: 0 });
  });
});
