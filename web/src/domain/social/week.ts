/**
 * Weekly leaderboard helpers (S3-F).
 *
 * A "week" is Monday 00:00 to next Monday 00:00 in the app timezone
 * (`Asia/Tehran`), as required by docs/sprint-3.md §3.6. The DB stores UTC
 * instants, so the helpers convert local week boundaries into UTC `Date`s; the
 * same helpers serve the query, the UI label and the tests.
 */

import { addDays, APP_TIME_ZONE, localDayStart } from "@/domain/local-day";

export type WeekRange = {
  /** Inclusive UTC instant of Monday 00:00. */
  start: Date;
  /** Exclusive UTC instant of next Monday 00:00. */
  end: Date;
  /** `YYYY-MM-DD` of the local Monday, handy for labels/tests. */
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

/**
 * Wall-clock offset of `timeZone` at `instant`, in milliseconds. Tehran has no
 * DST today, but computing the offset keeps the helper correct if that changes.
 */
function zoneOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);

  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((item) => item.type === type)?.value ?? "0");

  const wallClockAsUtc = Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
    part("second"),
  );
  const truncatedInstant = Math.floor(instant.getTime() / 1000) * 1000;
  return wallClockAsUtc - truncatedInstant;
}

/** UTC instant of local 00:00 for a UTC-midnight day marker. */
function zonedDayStart(marker: Date, timeZone: string = APP_TIME_ZONE): Date {
  let instant = marker.getTime();
  // Two passes are enough for any fixed or DST offset; the second pass only
  // moves when the first guess landed on the other side of a transition.
  for (let pass = 0; pass < 2; pass += 1) {
    instant = marker.getTime() - zoneOffsetMs(new Date(instant), timeZone);
  }
  return new Date(instant);
}

/** Monday-started week that contains `date`. */
export function weekRangeFor(
  date: Date,
  timeZone: string = APP_TIME_ZONE,
): WeekRange {
  const dayMarker = localDayStart(date, timeZone);
  const weekday = dayMarker.getUTCDay(); // 0 = Sunday
  const daysSinceMonday = (weekday + 6) % 7;
  const mondayMarker = addDays(dayMarker, -daysSinceMonday);

  return {
    start: zonedDayStart(mondayMarker, timeZone),
    end: zonedDayStart(addDays(mondayMarker, 7), timeZone),
    startDay: dayKeyFromMarker(mondayMarker),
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
