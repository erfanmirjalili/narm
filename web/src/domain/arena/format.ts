import type { ArenaMetricDefinition } from "./types";
import { arenaMetricHealth } from "./engine";

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/**
 * Deterministic Persian digits (no Intl locale data dependency, safe in both
 * the browser and the Open Graph image renderer).
 */
export function formatArenaNumber(value: number, decimals = 0): string {
  const safe = Number.isFinite(value) ? value : 0;
  const digits = Math.min(4, Math.max(0, Math.trunc(decimals)));
  const fixed = Math.abs(safe).toFixed(digits);
  const [whole, fraction] = fixed.split(".");
  const grouped = whole!.replace(/\B(?=(\d{3})+(?!\d))/g, "٬");
  const localised = (fraction ? `${grouped}٫${fraction}` : grouped).replace(
    /\d/g,
    (digit) => PERSIAN_DIGITS[Number(digit)],
  );
  return safe < 0 ? `−${localised}` : localised;
}

export function formatArenaMetricValue(
  def: Pick<ArenaMetricDefinition, "unit" | "decimals">,
  value: number,
): string {
  const number = formatArenaNumber(value, def.decimals);
  return def.unit === "seconds" ? `${number} ثانیه` : `${number}٪`;
}

export function formatArenaMetricDelta(
  def: Pick<ArenaMetricDefinition, "unit" | "decimals">,
  delta: number,
): string {
  const sign = delta > 0 ? "+" : delta < 0 ? "−" : "";
  const number = formatArenaNumber(Math.abs(delta), def.decimals);
  return def.unit === "seconds"
    ? `${sign}${number} ثانیه`
    : `${sign}${number}٪`;
}

export function formatArenaPercent(value: number): string {
  return `${formatArenaNumber(value, 0)}٪`;
}

export function arenaHealthPercent(
  def: ArenaMetricDefinition,
  value: number,
): number {
  return Math.round(arenaMetricHealth(def, value) * 100);
}

export type ArenaHealthKey = "stable" | "fragile" | "critical";

export type ArenaHealthStatus = {
  key: ArenaHealthKey;
  /** Persian label, always shown next to the colour so meaning is not colour-only. */
  label: string;
};

/** Shared by the live runner and the result page so both read the same thresholds. */
export function arenaHealthStatus(health: number): ArenaHealthStatus {
  if (health >= 70) return { key: "stable", label: "پایدار" };
  if (health >= 40) return { key: "fragile", label: "شکننده" };
  return { key: "critical", label: "بحرانی" };
}
