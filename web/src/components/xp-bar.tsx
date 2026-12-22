import { xpForLevel } from "@/domain/gamification/rules";
import { formatFaNumber } from "@/domain/format";
import { ProgressBar } from "@/components/progress-bar";
import { XpAmount } from "@/components/xp-amount";

type XpBarProps = {
  xp: number;
  level: number;
  /** `compact` is used in the header, `full` on cards. */
  size?: "compact" | "full";
  /** Use on dark/branded panels. */
  inverse?: boolean;
};

export function XpBar({ xp, level, size = "compact", inverse = false }: XpBarProps) {
  const currentLevelXp = xpForLevel(level);
  const nextLevelXp = xpForLevel(level + 1);
  const span = Math.max(1, nextLevelXp - currentLevelXp);
  const earned = Math.min(Math.max(0, xp - currentLevelXp), span);
  const percent = Math.round((earned / span) * 100);
  const remaining = Math.max(0, nextLevelXp - xp);
  const nextLevelLabel = formatFaNumber(level + 1);
  return (
    <div className={size === "compact" ? "w-48" : "w-full"}>
      <div className="flex items-center justify-between gap-2">
        <span
          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-bold ${
 inverse
 ? "bg-inverse-surface-strong text-inverse-text ring-1 ring-inset ring-inverse-border"
 : "bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/20"
 }`}
        >
          <span
            aria-hidden="true"
            className={`size-1.5 rounded-full ${inverse ? "bg-inverse-success" : "bg-brand"}`}
          />
          سطح {formatFaNumber(level)}
        </span>
        <span
          className={`shrink-0 whitespace-nowrap text-xs font-bold tabular-nums ${
 inverse ? "text-inverse-text" : "text-ink"
 }`}
        >
          <XpAmount amount={xp} />
        </span>
      </div>

      <ProgressBar
        value={percent}
        label={`پیشرفت تا سطح ${nextLevelLabel}`}
        size={size === "compact" ? "lg" : "md"}
        tone={inverse ? "inverse" : "brand"}
        className={size === "compact" ? "mt-2" : "mt-1.5"}
      />

      {size === "full" ? (
        <p
          className={`mt-1.5 text-xs ${
 inverse ? "text-inverse-muted" : "text-muted"
 }`}
        >
          {remaining > 0 ? (
            <>
              تا <XpAmount amount={remaining} />
            </>
          ) : (
            "آمادهٔ سطح بعدی"
          )}
        </p>
      ) : null}
    </div>
  );
}

/**
 * A single-line XP summary for narrow screens: level, progress and amount fit
 * in one row without crowding the mobile header.
 */
export function XpStrip({ xp, level }: { xp: number; level: number }) {
  const currentLevelXp = xpForLevel(level);
  const nextLevelXp = xpForLevel(level + 1);
  const span = Math.max(1, nextLevelXp - currentLevelXp);
  const earned = Math.min(Math.max(0, xp - currentLevelXp), span);
  const percent = Math.round((earned / span) * 100);

  return (
    <div className="flex w-full min-w-0 items-center gap-2">
      <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold text-brand-ink ring-1 ring-inset ring-brand/20">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-brand" />
        سطح {formatFaNumber(level)}
      </span>
      <ProgressBar
        value={percent}
        label={`پیشرفت تا سطح ${formatFaNumber(level + 1)}`}
        size="sm"
        className="min-w-0 flex-1"
      />
      <span className="shrink-0 whitespace-nowrap text-[11px] font-bold text-ink">
        <XpAmount amount={xp} />
      </span>
    </div>
  );
}
