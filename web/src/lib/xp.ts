/**
 * XP and level rules for the gamified learning app.
 *
 * The curve is intentionally simple and easy to test:
 *   level 1 -> 0 XP
 *   level 2 -> 100 XP
 *   level 3 -> 300 XP
 *   level 4 -> 600 XP
 *
 * In other words, moving from level L to L+1 requires 100 * L XP.
 * These numbers live in one place so Sprint 1 can tune them without
 * touching UI components.
 */

export const XP_PER_LEVEL_BASE = 50;

/** Total XP required to reach the given level (level 1 = 0). */
export function xpForLevel(level: number): number {
  if (!Number.isFinite(level) || level <= 1) return 0;
  return XP_PER_LEVEL_BASE * (level - 1) * level;
}

/** Current level for a total XP amount. */
export function levelFromXp(xp: number): number {
  if (!Number.isFinite(xp) || xp <= 0) return 1;

  let level = 1;
  while (xp >= xpForLevel(level + 1)) {
    level += 1;
  }
  return level;
}

/** XP earned inside the current level (0-based). */
export function xpIntoLevel(xp: number): number {
  return xp - xpForLevel(levelFromXp(xp));
}

/** XP needed to go from the current level to the next one. */
export function xpToNextLevel(xp: number): number {
  const level = levelFromXp(xp);
  return xpForLevel(level + 1) - xpForLevel(level);
}
