import { xpForLevel } from "@/domain/gamification/rules";
import { ProgressBar } from "@/components/progress-bar";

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

  return (
    <div className={size === "compact" ? "w-44" : "w-full"}>
      <div className="flex items-center justify-between gap-3">
        <span
          className={`inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
            inverse
              ? "bg-white/10 text-slate-100 ring-1 ring-inset ring-white/15"
              : "bg-brand-soft text-brand-ink"
          }`}
        >
          سطح {level}
        </span>
        <span
          className={`text-xs font-bold tabular-nums ${
            inverse ? "text-slate-100" : "text-ink"
          }`}
        >
          {xp} XP
        </span>
      </div>

      <ProgressBar
        value={percent}
        label={`پیشرفت تا سطح ${level + 1}`}
        size={size === "compact" ? "sm" : "md"}
        tone={inverse ? "inverse" : "brand"}
        className="mt-1.5"
      />

      {size === "full" ? (
        <p
          className={`mt-1.5 text-xs ${
            inverse ? "text-slate-400" : "text-muted"
          }`}
        >
          {remaining > 0 ? `${remaining} XP تا سطح ${level + 1}` : "آمادهٔ سطح بعدی"}
        </p>
      ) : null}
    </div>
  );
}
