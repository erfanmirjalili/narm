import { formatFaDecimal, formatFaNumber } from "@/domain/format";
import {
  filledStarCount,
  RATING_MAX,
  RATING_VALUES,
  type RatingSummary,
} from "@/domain/content/rating";
import { rateCourseAction } from "@/server/actions/content";

export function RatingBadge({
  average,
  count,
  inverse = false,
  className = "",
}: {
  average: number | null;
  count: number;
  inverse?: boolean;
  className?: string;
}) {
  if (count <= 0 || average === null) return null;

  const tone = inverse
    ? "border-inverse-border bg-inverse-surface-strong text-inverse-text-soft"
    : "border-line bg-surface-2/70 text-ink-soft";

  return (
    <span
      role="img"
      data-testid="rating-badge"
      aria-label={`میانگین امتیاز ${formatFaDecimal(average)} از ${formatFaNumber(RATING_MAX)} از ${formatFaNumber(count)} رأی`}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${tone} ${className}`}
    >
      <span aria-hidden="true" className="text-warn">
        ★
      </span>
      <span aria-hidden="true">{formatFaDecimal(average)}</span>
      <span aria-hidden="true" className="text-muted">
        ({formatFaNumber(count)})
      </span>
    </span>
  );
}

export function CourseRatingSection({
  courseSlug,
  summary,
  myRating,
  returnTo,
}: {
  courseSlug: string;
  summary: RatingSummary;
  myRating: number | null;
  returnTo: string;
}) {
  const hasRatings = summary.count > 0 && summary.average !== null;
  const filled = filledStarCount(summary.average);

  return (
    <section
      aria-labelledby="course-rating-title"
      data-testid="course-rating"
      className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-16 -top-20 size-48 rounded-full bg-warn/10 blur-3xl"
      />
      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-warn-ink">
            <span aria-hidden="true">★</span>
            امتیاز یادگیرندگان
          </p>
          <h2 id="course-rating-title" className="mt-1 text-lg font-bold text-ink">
            این دوره چطور بود؟
          </h2>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <span
              className="text-3xl font-bold tabular-nums text-ink"
              data-testid="course-rating-average"
            >
              {summary.average !== null ? formatFaDecimal(summary.average) : "—"}
            </span>
            <div>
              <div className="flex items-center gap-0.5 text-lg" aria-hidden="true">
                {RATING_VALUES.map((value) => (
                  <span
                    key={value}
                    className={value <= filled ? "text-warn" : "text-line-strong"}
                  >
                    ★
                  </span>
                ))}
              </div>
              <p
                className="mt-0.5 text-xs text-muted"
                data-testid="course-rating-count"
              >
                {hasRatings
                  ? `${formatFaNumber(summary.count)} امتیاز از ۵`
                  : "هنوز امتیازی ثبت نشده است"}
              </p>
            </div>
          </div>
        </div>

        <form
          action={rateCourseAction}
          data-testid="course-rating-form"
          className="min-w-0 w-full rounded-2xl border border-line bg-surface-2/45 p-4 lg:max-w-md"
        >
          <input type="hidden" name="courseSlug" value={courseSlug} />
          <input type="hidden" name="returnTo" value={returnTo} />
          <fieldset>
            <legend className="text-xs font-semibold text-ink-soft">
              {myRating === null
                ? "به این دوره امتیاز بده"
                : `امتیاز فعلی تو: ${formatFaNumber(myRating)} از ۵`}
            </legend>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {RATING_VALUES.map((value) => (
                <label key={value} className="cursor-pointer">
                  <input
                    type="radio"
                    name="value"
                    value={value}
                    required
                    defaultChecked={myRating === value}
                    aria-label={`${formatFaNumber(value)} ستاره`}
                    className="peer sr-only"
                  />
                  <span className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-line bg-surface px-2.5 text-xs font-bold text-ink-soft transition peer-checked:border-warn/60 peer-checked:bg-warn peer-checked:text-on-warning peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-surface">
                    <span aria-hidden="true">★</span>
                    {formatFaNumber(value)}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <button
            type="submit"
            className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-xs font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
          >
            {myRating === null ? "ثبت امتیاز" : "به‌روزرسانی امتیاز"}
          </button>
        </form>
      </div>
    </section>
  );
}
