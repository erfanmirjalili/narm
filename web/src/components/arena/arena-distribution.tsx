import { formatArenaNumber } from "@/domain/arena/format";
import {
  arenaBucketKeyFor,
  type ArenaScoreDistribution,
} from "@/domain/arena/weekly";

/**
 * Anonymous aggregate score distribution for the current Arena week. Shared
 * by the hub and result page; never reveals individual plays and stays hidden
 * until the minimum sample size is reached (the caller passes null).
 */
export function ArenaDistribution({
  distribution,
  highlightScore,
  compact = false,
}: {
  distribution: ArenaScoreDistribution;
  highlightScore?: number;
  compact?: boolean;
}) {
  const highlightedKey =
    highlightScore === undefined ? null : arenaBucketKeyFor(highlightScore);

  return (
    <section
      data-testid="arena-distribution"
      aria-labelledby="arena-distribution-title"
      className={
        compact
          ? "rounded-2xl border border-line bg-surface/90 p-4"
          : "relative mt-4 overflow-hidden rounded-[1.75rem] border border-line bg-surface p-4 shadow-card sm:rounded-[2rem] sm:p-6"
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="eyebrow text-[11px] font-bold text-brand-ink">
            توزیع ناشناس این هفته
          </p>
          <h2
            id="arena-distribution-title"
            className="mt-0.5 text-sm font-bold text-ink"
          >
            بقیهٔ بازیکنان این هفته چطور شدند؟
          </h2>
        </div>
        <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[10px] font-semibold text-muted ring-1 ring-inset ring-line">
          {formatArenaNumber(distribution.total)} بازی ثبت‌شده
        </span>
      </div>

      <p className="mt-1.5 text-xs leading-6 text-muted">
        میانگین امتیاز این هفته: {formatArenaNumber(distribution.average)} از ۱۰۰
        · فقط امتیاز، بدون نام یا حساب.
      </p>

      <ul className="mt-4 space-y-3">
        {distribution.buckets.map((bucket) => {
          const highlighted = bucket.key === highlightedKey;
          return (
            <li
              key={bucket.key}
              data-testid={`arena-dist-bucket-${bucket.key}`}
              data-highlighted={highlighted ? "true" : "false"}
            >
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
                <span
                  className={`font-semibold ${
                    highlighted ? "text-brand-ink" : "text-ink-soft"
                  }`}
                >
                  {bucket.label}
                  {highlighted ? (
                    <span className="ms-1.5 rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold text-brand-ink">
                      باند تو
                    </span>
                  ) : null}
                </span>
                <span className="font-bold tabular-nums text-muted">
                  {formatArenaNumber(bucket.count)} نفر ·{" "}
                  {formatArenaNumber(bucket.percent)}٪
                </span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-surface-3 shadow-[inset_0_1px_2px_rgb(2_6_23/0.18)]">
                <div
                  className={`h-full rounded-full ${
                    highlighted
                      ? "bg-gradient-to-l from-accent to-brand"
                      : "bg-brand/70"
                  }`}
                  style={{
                    width: `${bucket.count > 0 ? Math.max(4, bucket.percent) : 0}%`,
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
