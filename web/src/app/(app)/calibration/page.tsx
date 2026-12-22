import type { Metadata } from "next";
import Link from "next/link";
import { ProgressBar } from "@/components/progress-bar";
import { TargetIcon } from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";
import { formatFaNumber } from "@/domain/format";
import {
  CALIBRATION_GAP_THRESHOLD,
  type CalibrationTone,
} from "@/domain/learning/calibration";
import { requireUser } from "@/server/auth/guards";
import { getCalibrationSummary } from "@/server/services/calibration";

export const metadata: Metadata = {
  title: "اطمینان‌سنجی",
};

const toneStyles: Record<CalibrationTone, string> = {
  overconfident: "bg-warn-soft text-warn-ink ring-warn/25",
  underconfident: "bg-brand-soft text-brand-ink ring-brand/25",
  balanced: "bg-accent-soft text-accent-ink ring-accent/25",
  insufficient: "bg-surface-2 text-muted ring-line",
};

const toneLabel: Record<CalibrationTone, string> = {
  overconfident: "اطمینان بیش از نتیجه",
  underconfident: "اطمینان کمتر از نتیجه",
  balanced: "هم‌خوان",
  insufficient: "نمونهٔ کم",
};

export default async function CalibrationPage() {
  const user = await requireUser("/calibration");
  const summary = await getCalibrationSummary(user.id);
  const gapAbs = Math.abs(summary.gap);

  return (
    <div className="space-y-6" data-testid="calibration-page">
      <PageHeader
        eyebrow="یادگیری"
        icon={TargetIcon}
        title="اطمینان‌سنجی"
        description="کنار هر سؤال می‌توانی اختیاری بگویی چقدر مطمئنی: حدس می‌زنم، نسبتاً مطمئنم یا خیلی مطمئنم. این صفحه اطمینان گفته‌شده‌ات را با دقت واقعی مقایسه می‌کند تا ببینی کجا باید یک دلیل مخالف پیدا کنی یا به شواهدت بیشتر اعتماد کنی. این بازخورد فقط مشورتی است و نمره، XP، استریک یا دسترسی را تغییر نمی‌دهد."
        actions={
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
          >
            بازگشت به پیشرفت من
            <span aria-hidden="true">←</span>
          </Link>
        }
      />

      <section
        aria-labelledby="calibration-overview"
        className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-brand/10 blur-3xl"
        />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow text-xs font-bold text-brand-ink">
              نمای کلی
            </p>
            <h2
              id="calibration-overview"
              data-testid="calibration-title"
              className="mt-1 text-xl font-bold leading-8 text-ink"
            >
              {summary.title}
            </h2>
          </div>
          <span
            data-testid="calibration-tone"
            data-tone={summary.tone}
            className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-bold ring-1 ring-inset ${toneStyles[summary.tone]}`}
          >
            {toneLabel[summary.tone]}
          </span>
        </div>

        <p className="relative mt-2 max-w-3xl text-sm leading-7 text-muted">
          {summary.body}
        </p>

        <div className="relative mt-5 grid gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-line bg-surface-2/45 p-4">
            <p className="text-[11px] font-semibold text-muted">
              پاسخ‌های اطمینان‌سنجی‌شده
            </p>
            <p
              data-testid="calibration-rated"
              className="mt-1.5 text-2xl font-bold text-ink"
            >
              {formatFaNumber(summary.rated)}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface-2/45 p-4">
            <p className="text-[11px] font-semibold text-muted">
              دقت واقعی
            </p>
            <p className="mt-1.5 text-2xl font-bold text-accent-ink">
              {formatFaNumber(summary.actualAccuracy)}٪
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface-2/45 p-4">
            <p className="text-[11px] font-semibold text-muted">
              میانگین اطمینان
            </p>
            <p className="mt-1.5 text-2xl font-bold text-brand-ink">
              {formatFaNumber(summary.expectedAccuracy)}٪
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface-2/45 p-4">
            <p className="text-[11px] font-semibold text-muted">
              فاصله (واحد درصد)
            </p>
            <p className="mt-1.5 text-2xl font-bold text-ink">
              {summary.gap > 0 ? "+" : summary.gap < 0 ? "−" : ""}
              {formatFaNumber(gapAbs)}
            </p>
          </div>
        </div>

        {summary.rated > 0 ? (
          <div className="relative mt-5 max-w-xl space-y-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs text-muted">
                <span>دقت واقعی</span>
                <span className="font-bold tabular-nums text-ink-soft">
                  {formatFaNumber(summary.actualAccuracy)}٪
                </span>
              </div>
              <ProgressBar
                value={summary.actualAccuracy}
                label="دقت واقعی پاسخ‌های اطمینان‌سنجی‌شده"
                size="sm"
                tone="accent"
              />
            </div>
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs text-muted">
                <span>میانگین اطمینان گفته‌شده</span>
                <span className="font-bold tabular-nums text-ink-soft">
                  {formatFaNumber(summary.expectedAccuracy)}٪
                </span>
              </div>
              <ProgressBar
                value={summary.expectedAccuracy}
                label="میانگین اطمینان گفته‌شده"
                size="sm"
                tone="brand"
              />
            </div>
            <p className="text-[11px] leading-6 text-muted">
              وقتی فاصلهٔ این دو از {formatFaNumber(CALIBRATION_GAP_THRESHOLD)}{" "}
              واحد بیشتر شود، صفحه الگو را «اطمینان بیش از نتیجه» یا «کمتر از
              نتیجه» نشان می‌دهد. برای دیدن الگو دست‌کم دو پاسخ اطمینان‌سنجی‌شده
              لازم است.
            </p>
          </div>
        ) : (
          <div className="relative mt-5 rounded-2xl border border-dashed border-line-strong bg-surface-2/45 p-4 text-sm leading-7 text-muted">
            هنوز اطمینان‌سنجی ثبت نشده است. دفعهٔ بعد که کوییزی را پر می‌کنی،
            کنار هر سؤال یکی از گزینه‌های «حدس می‌زنم»، «نسبتاً مطمئنم» یا «خیلی
            مطمئنم» را انتخاب کن؛ کاملاً اختیاری است.
          </div>
        )}
      </section>

      <section aria-labelledby="calibration-levels" className="space-y-3">
        <SectionHeader
          id="calibration-levels"
          icon={TargetIcon}
          title="به تفکیک سطح اطمینان"
          meta="مقایسهٔ دقت واقعی با اطمینان مورد انتظار هر سطح"
        />
        <ul className="grid gap-3 md:grid-cols-3">
          {summary.buckets.map((bucket) => {
            const empty = bucket.answers === 0;
            return (
              <li
                key={bucket.level}
                data-testid={`calibration-bucket-${bucket.level}`}
                className="rounded-3xl border border-line bg-surface p-5 shadow-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold text-ink">{bucket.label}</p>
                  <span className="shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-bold text-ink-soft ring-1 ring-inset ring-line">
                    {formatFaNumber(bucket.answers)} پاسخ
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-6 text-muted">
                  اطمینان مورد انتظار: {formatFaNumber(bucket.expected)}٪
                </p>
                <div className="mt-3">
                  {empty ? (
                    <p className="rounded-xl border border-dashed border-line-strong bg-surface-2/40 px-3 py-2.5 text-xs text-muted">
                      هنوز پاسخی در این سطح ثبت نشده است.
                    </p>
                  ) : (
                    <>
                      <div className="mb-1.5 flex items-center justify-between text-xs">
                        <span className="text-muted">دقت واقعی</span>
                        <span className="font-bold tabular-nums text-ink-soft">
                          {formatFaNumber(bucket.accuracy)}٪
                        </span>
                      </div>
                      <ProgressBar
                        value={bucket.accuracy}
                        label={`دقت واقعی سطح ${bucket.label}`}
                        size="sm"
                        tone={bucket.level === 3 ? "brand" : "accent"}
                      />
                      <p className="mt-2 text-[11px] text-muted">
                        {formatFaNumber(bucket.correct)} از{" "}
                        {formatFaNumber(bucket.answers)} پاسخ درست
                      </p>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="text-xs leading-6 text-muted">
          {summary.highConfidenceWrong > 0
            ? `${formatFaNumber(summary.highConfidenceWrong)} پاسخ «خیلی مطمئنم» غلط بود؛ برای این موارد یک دلیل مخالف پیدا کردن کمک می‌کند.`
            : "اگر پاسخ «خیلی مطمئنم» غلط داشتی، همین‌جا تعدادش را می‌بینی تا قبل از انتخاب یک دلیل مخالف پیدا کنی."}
        </p>
      </section>
    </div>
  );
}
