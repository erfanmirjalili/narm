import { FlagIcon } from "@/components/icons";
import { reportContentAction } from "@/server/actions/content";
import {
  REPORT_NOTE_MAX_LENGTH,
  REPORT_REASONS,
  REPORT_REASON_LABELS,
} from "@/domain/validation/content";

export function ContentReportForm({
  targetType,
  courseSlug,
  lessonSlug,
  returnTo,
}: {
  targetType: "COURSE" | "LESSON";
  courseSlug: string;
  lessonSlug?: string;
  returnTo: string;
}) {
  return (
    <details
      data-testid="content-report-form"
      className="group rounded-3xl border border-line bg-surface p-4 shadow-soft sm:p-5"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-muted transition hover:text-ink">
        <span className="inline-flex items-center gap-2">
          <FlagIcon className="size-4 text-muted" />
          گزارش محتوای نامناسب
        </span>
        <span className="text-xs font-medium text-muted group-open:hidden">
          باز کردن
        </span>
        <span className="hidden text-xs font-medium text-muted group-open:inline">
          بستن
        </span>
      </summary>

      <form action={reportContentAction} className="mt-4 space-y-3">
        <input type="hidden" name="targetType" value={targetType} />
        <input type="hidden" name="courseSlug" value={courseSlug} />
        {lessonSlug ? (
          <input type="hidden" name="lessonSlug" value={lessonSlug} />
        ) : null}
        <input type="hidden" name="returnTo" value={returnTo} />

        <div>
          <label
            htmlFor="report-reason"
            className="block text-xs font-semibold text-ink-soft"
          >
            دلیل گزارش
          </label>
          <select
            id="report-reason"
            name="reason"
            defaultValue="INAPPROPRIATE"
            className="mt-1.5 min-h-11 w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15"
          >
            {REPORT_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {REPORT_REASON_LABELS[reason]}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="report-note"
            className="block text-xs font-semibold text-ink-soft"
          >
            توضیح گزارش (اختیاری)
          </label>
          <textarea
            id="report-note"
            name="note"
            rows={3}
            maxLength={REPORT_NOTE_MAX_LENGTH}
            placeholder="اگر توضیح بیشتری داری بنویس؛ مثلاً کدام بخش مشکل دارد."
            className="mt-1.5 w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm leading-7 text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xs text-[11px] leading-5 text-muted">
            گزارش محرمانه به مدیر می‌رود و نام تو به معلم نمایش داده نمی‌شود.
          </p>
          <button
            type="submit"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-danger-soft px-4 py-2 text-xs font-bold text-danger-ink ring-1 ring-inset ring-danger/25 transition hover:bg-danger hover:text-on-danger"
          >
            <FlagIcon className="size-3.5" />
            ارسال گزارش
          </button>
        </div>
      </form>
    </details>
  );
}
