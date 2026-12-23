/**
 * Pure rules for weekly tiered leagues.
 *
 * A league week is the shared app-timezone (Asia/Tehran) Saturday–Friday week,
 * so every member of a group is ranked on the exact same XP window. Learners
 * opt in per week and are grouped by the tier derived from their level when
 * they join; level changes during the week do not move them to another group.
 */

export const LEAGUE_GROUP_CAPACITY = 20;

export type LeagueTier = "BRONZE" | "SILVER" | "GOLD";

export type LeagueTierInfo = {
  key: LeagueTier;
  label: string;
  rangeLabel: string;
  minLevel: number;
  maxLevel: number | null;
};

export const LEAGUE_TIERS: readonly LeagueTierInfo[] = [
  {
    key: "BRONZE",
    label: "لیگ برنزی",
    rangeLabel: "سطح ۱ تا ۲",
    minLevel: 1,
    maxLevel: 2,
  },
  {
    key: "SILVER",
    label: "لیگ نقره‌ای",
    rangeLabel: "سطح ۳ تا ۴",
    minLevel: 3,
    maxLevel: 4,
  },
  {
    key: "GOLD",
    label: "لیگ طلایی",
    rangeLabel: "سطح ۵ به بالا",
    minLevel: 5,
    maxLevel: null,
  },
];

export function leagueTierForLevel(level: number): LeagueTier {
  if (!Number.isFinite(level) || level < 3) return "BRONZE";
  if (level < 5) return "SILVER";
  return "GOLD";
}

export function leagueTierInfo(tier: LeagueTier): LeagueTierInfo {
  return LEAGUE_TIERS.find((item) => item.key === tier) ?? LEAGUE_TIERS[0]!;
}

/** UTC-midnight date marker for a week's Saturday, safe for `@db.Date`. */
export function leagueWeekMarker(week: { startDay: string }): Date {
  return new Date(`${week.startDay}T00:00:00.000Z`);
}
