import { xpForLevel } from "@/domain/gamification/rules";

type XpBarProps = {
  xp: number;
  level: number;
  /** `compact` is used in the header, `full` on cards. */
  size?: "compact" | "full";
};

export function XpBar({ xp, level, size = "compact" }: XpBarProps) {
  const currentLevelXp = xpForLevel(level);
  const nextLevelXp = xpForLevel(level + 1);
  const span = Math.max(1, nextLevelXp - currentLevelXp);
  const earned = Math.min(Math.max(0, xp - currentLevelXp), span);
  const percent = Math.round((earned / span) * 100);
  const remaining = Math.max(0, nextLevelXp - xp);

  return (
    <div className={size === "compact" ? "w-40" : "w-full"}>
      <div className="flex items-center justify-between text-[11px] text-slate-500">
        <span className="font-semibold text-slate-700">سطح {level}</span>
        <span>{xp} XP</span>
      </div>
      <div
        className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`پیشرفت تا سطح ${level + 1}`}
      >
        <div
          className="h-full rounded-full bg-indigo-500 transition-[width] duration-500"
          style={{ width: `${percent}%` }}
        />
      </div>
      {size === "full" ? (
        <p className="mt-1 text-xs text-slate-500">
          {remaining > 0 ? `${remaining} XP تا سطح ${level + 1}` : "آمادهٔ سطح بعدی"}
        </p>
      ) : null}
    </div>
  );
}
