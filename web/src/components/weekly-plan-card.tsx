import { TargetIcon } from "@/components/icons";
import { ProgressBar } from "@/components/progress-bar";
import { SectionHeader } from "@/components/ui";
import {
  formatFaNumber,
  formatFaWeekRange,
} from "@/domain/format";
import {
  WEEKLY_PLAN,
  type WeeklyPlanBounds,
  type WeeklyPlanView,
} from "@/domain/gamification/weekly-plan";
import { setWeeklyPlanAction } from "@/server/actions/weekly-plan";

export type WeeklyPlanMessage = {
  kind: "ok" | "error";
  text: string;
} | null;

/**
 * Self-set weekly lesson target (Package B5). The form only stores the
 * learner's own target; progress is derived from completed attempts and the
 * target never locks content or pays XP.
 */
export function WeeklyPlanCard({
  plan,
  returnTo,
  message = null,
}: {
  plan: { bounds: WeeklyPlanBounds; view: WeeklyPlanView };
  returnTo: "/dashboard" | "/recap";
  message?: WeeklyPlanMessage;
}) {
  const { view, bounds } = plan;
  const reached = view.status === "reached";
  const defaultTarget = view.targetLessons ?? WEEKLY_PLAN.defaultTarget;
  // Week bounds are UTC-midnight day markers, so label them in UTC.
  const weekRangeLabel = formatFaWeekRange(
    bounds.weekStart,
    bounds.weekEnd,
    "UTC",
  );

  return (
    <section
      id="weekly-plan"
      aria-labelledby="weekly-plan-title"
      data-testid="weekly-plan"
      data-status={view.status}
      className="relative overflow-hidden rounded-[1.75rem] border border-line bg-surface p-5 shadow-card sm:rounded-[2rem] sm:p-6"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-16 -top-20 size-48 rounded-full bg-brand/10 blur-3xl"
      />
      <div className="relative">
        <SectionHeader
          id="weekly-plan-title"
          icon={TargetIcon}
          title="هدف این هفته"
          meta={weekRangeLabel}
        />

        {message ? (
          <p
            role={message.kind === "ok" ? "status" : "alert"}
            className={`mt-3 rounded-2xl px-4 py-3 text-sm font-semibold ring-1 ring-inset ${
              message.kind === "ok"
                ? "bg-accent-soft text-accent-ink ring-accent/25"
                : "bg-danger-soft text-danger-ink ring-danger/25"
            }`}
          >
            {message.text}
          </p>
        ) : null}

        <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="min-w-0">
            <p className="text-sm font-bold leading-7 text-ink">
              {view.title}
            </p>
            <p className="mt-1 text-xs leading-6 text-muted">{view.body}</p>

            {view.targetLessons !== null ? (
              <div className="mt-3 max-w-md">
                <div className="mb-1.5 flex items-center justify-between text-xs text-muted">
                  <span>پیشرفت این هفته</span>
                  <span className="font-bold tabular-nums text-ink-soft">
                    {formatFaNumber(view.completedLessons)} از{" "}
                    {formatFaNumber(view.targetLessons)} درس
                  </span>
                </div>
                <ProgressBar
                  value={view.percent}
                  label={`پیشرفت هدف هفتگی ${view.targetLessons} درس`}
                  size="md"
                  tone={reached ? "accent" : "brand"}
                />
              </div>
            ) : null}
          </div>

          <form
            action={setWeeklyPlanAction}
            className="flex flex-wrap items-end gap-2.5 rounded-2xl border border-line bg-surface-2/45 p-3"
          >
            <input type="hidden" name="returnTo" value={returnTo} />
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink-soft">
              هدف هفته (تعداد درس)
              <input
                type="number"
                name="target"
                required
                min={WEEKLY_PLAN.min}
                max={WEEKLY_PLAN.max}
                step={1}
                defaultValue={defaultTarget}
                inputMode="numeric"
                aria-label="هدف هفته به تعداد درس"
                className="w-24 rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-bold text-ink shadow-sm outline-none transition focus:border-brand focus:ring-4 focus:ring-brand/15"
              />
            </label>
            <button
              type="submit"
              data-testid="weekly-plan-submit"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
            >
              {view.targetLessons === null ? "ثبت هدف" : "به‌روزرسانی هدف"}
            </button>
          </form>
        </div>

        <p className="mt-3 text-[11px] leading-6 text-muted">
          این هدف فقط برای انگیزهٔ خودت است؛ اگر به آن نرسیدی هیچ درسی قفل یا کم
          نمی‌شود و رسیدن به آن XP جداگانه ندارد.
        </p>
      </div>
    </section>
  );
}
