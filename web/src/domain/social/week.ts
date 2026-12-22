/**
 * Weekly leaderboard helpers (S3-F).
 *
 * A "week" is Saturday 00:00 to next Saturday 00:00 in the viewer's timezone
 * (defaulting to the app timezone, `Asia/Tehran`), matching the Persian week
 * used by the weekly plan and Arena. The DB stores UTC instants, so the
 * helpers convert local week boundaries into UTC `Date`s; the same helpers
 * serve the query, the UI label and the tests.
 */

import {
  addDays,
  APP_TIME_ZONE,
  localDayStart,
  zonedDayStart,
} from "@/domain/local-day";

export type WeekRange = {
  /** Inclusive UTC instant of Saturday 00:00. */
  start: Date;
  /** Exclusive UTC instant of next Saturday 00:00. */
  end: Date;
  /** `YYYY-MM-DD` of the local Saturday, handy for labels/tests. */
  startDay: string;
};

export type LeaderboardEntry = {
  userId: string;
  name: string;
  level: number;
  xp: number;
};

export type RankedEntry = LeaderboardEntry & {
  rank: number;
  isViewer: boolean;
};

export type RankedBoard = {
  /** Up to `limit` entries from the top of the board. */
  top: RankedEntry[];
  /** The viewer with their real rank, even when outside the top list. */
  viewer: RankedEntry | null;
  /** Number of participants (friends + the viewer). */
  total: number;
};

function dayKeyFromMarker(marker: Date): string {
  const year = marker.getUTCFullYear();
  const month = String(marker.getUTCMonth() + 1).padStart(2, "0");
  const day = String(marker.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Saturday-started week that contains `date`. */
export function weekRangeFor(
  date: Date,
  timeZone: string = APP_TIME_ZONE,
): WeekRange {
  const dayMarker = localDayStart(date, timeZone);
  const weekday = dayMarker.getUTCDay(); // 0 = Sunday, 6 = Saturday
  const daysSinceSaturday = (weekday + 1) % 7;
  const saturdayMarker = addDays(dayMarker, -daysSinceSaturday);

  return {
    start: zonedDayStart(saturdayMarker, timeZone),
    end: zonedDayStart(addDays(saturdayMarker, 7), timeZone),
    startDay: dayKeyFromMarker(saturdayMarker),
  };
}

/**
 * Orders participants by weekly XP and assigns 1-based ranks. Ties are broken
 * by name and then id so the board is stable across requests.
 */
export function rankLeaderboard(
  entries: LeaderboardEntry[],
  viewerId: string,
  limit = 10,
): RankedBoard {
  const sorted = [...entries].sort((a, b) => {
    if (b.xp !== a.xp) return b.xp - a.xp;
    const byName = a.name.localeCompare(b.name, "fa");
    if (byName !== 0) return byName;
    return a.userId.localeCompare(b.userId);
  });

  const ranked: RankedEntry[] = sorted.map((entry, index) => ({
    ...entry,
    rank: index + 1,
    isViewer: entry.userId === viewerId,
  }));

  return {
    top: ranked.slice(0, limit),
    viewer: ranked.find((entry) => entry.isViewer) ?? null,
    total: ranked.length,
  };
}
