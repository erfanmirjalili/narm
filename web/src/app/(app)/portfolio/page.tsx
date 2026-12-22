import type { Metadata } from "next";
import Link from "next/link";
import { AwardIcon, LayersIcon, SparklesIcon } from "@/components/icons";
import { ProgressBar } from "@/components/progress-bar";
import { PageHeader, SectionHeader } from "@/components/ui";
import { formatFaNumber } from "@/domain/format";
import {
  PORTFOLIO_BAND_LABEL,
  PORTFOLIO_CRITERION_META,
  PORTFOLIO_CRITERIA,
  type PortfolioBand,
} from "@/domain/learning/portfolio";
import { requireUser } from "@/server/auth/guards";
import { getLearnerPortfolio } from "@/server/services/learner-portfolio";

export const metadata: Metadata = {
  title: "کارنامهٔ شواهد",
};

const bandStyles: Record<PortfolioBand, string> = {
  empty: "bg-surface-2 text-muted ring-line",
  emerging: "bg-warn-soft text-warn-ink ring-warn/25",
  developing: "bg-brand-soft text-brand-ink ring-brand/25",
  complete: "bg-accent-soft text-accent-ink ring-accent/25",
};

const bandBarTone: Record<PortfolioBand, "brand" | "accent"> = {
  empty: "brand",
  emerging: "brand",
  developing: "brand",
  complete: "accent",
};

export default async function PortfolioPage() {
  const user = await requireUser("/portfolio");
  const now = new Date();
  const portfolio = await getLearnerPortfolio(user.id, now, user.timeZone);
  const { summary } = portfolio;
  const dateFormat = new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeZone: user.timeZone || "Asia/Tehran",
  });

  return (
    <div className="space-y-6" data-testid="portfolio-page">
      <PageHeader
        eyebrow="یادگیری"
        icon={AwardIcon}
        title="کارنامهٔ شواهد"
        description="این کارنامه نشان می‌دهد برای هر درس چه شواهدی در یادگیری تو ثبت شده است: تشخیص، کاربرد مستقل، تأیید با فاصله و توزیع شواهد در روزها. شواهد از فعالیت‌های واقعی ثبت‌شده خوانده می‌شوند و این صفحه فقط مشورتی است."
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
        aria-labelledby="portfolio-summary-title"
        data-testid="portfolio-summary"
        className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-accent/10 blur-3xl"
        />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow text-xs font-bold text-brand-ink">خلاصهٔ شواهد</p>
            <h2
              id="portfolio-summary-title"
              className="mt-1 text-xl font-bold leading-8 text-ink"
            >
              {summary.withEvidence > 0
                ? `${formatFaNumber(summary.withEvidence)} از ${formatFaNumber(summary.totalLessons)} درس شاهد ثبت‌شده دارد`
                : "هنوز برای درسی شاهد ثبت نشده است"}
            </h2>
          </div>
          <span className="rounded-full border border-line bg-surface-2 px-3 py-1.5 text-[11px] font-bold text-muted">
            روبریک ۰ تا ۸ برای هر درس
          </span>
        </div>

        <div className="relative mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-line bg-surface-2/45 p-4">
            <p className="text-[11px] font-semibold text-muted">درس‌های دارای شاهد</p>
            <p
              data-testid="portfolio-summary-coverage"
              className="mt-1.5 text-2xl font-bold text-ink"
            >
              {formatFaNumber(summary.withEvidence)} از{" "}
              {formatFaNumber(summary.totalLessons)}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface-2/45 p-4">
            <p className="text-[11px] font-semibold text-muted">میانگین امتیاز روبریک</p>
            <p
              data-testid="portfolio-summary-average"
              className="mt-1.5 text-2xl font-bold text-brand-ink"
            >
              {formatFaNumber(summary.averagePercent)}٪
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface-2/45 p-4">
            <p className="text-[11px] font-semibold text-muted">درس‌های با شواهد کامل</p>
            <p
              data-testid="portfolio-summary-complete"
              className="mt-1.5 text-2xl font-bold text-accent-ink"
            >
              {formatFaNumber(summary.complete)}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface-2/45 p-4">
            <p className="text-[11px] font-semibold text-muted">کل شواهد ثبت‌شده</p>
            <p
              data-testid="portfolio-summary-evidence"
              className="mt-1.5 text-2xl font-bold text-ink"
            >
              {formatFaNumber(summary.evidenceCount)}
            </p>
          </div>
        </div>

        <div className="relative mt-5 max-w-xl">
          <div className="mb-1.5 flex items-center justify-between text-xs text-muted">
            <span>پیشرفت کلی روبریک</span>
            <span className="font-bold tabular-nums text-ink-soft">
              {formatFaNumber(summary.averagePercent)}٪
            </span>
          </div>
          <ProgressBar
            value={summary.averagePercent}
            label="میانگین امتیاز روبریک شواهد"
            size="md"
            tone="brand"
          />
        </div>

        <p
          data-testid="portfolio-caveat"
          className="relative mt-4 rounded-2xl border border-line bg-surface-2/45 px-4 py-3 text-xs leading-6 text-muted"
        >
          {portfolio.caveat}
        </p>
      </section>

      <section aria-labelledby="portfolio-rubric-title" className="space-y-3">
        <SectionHeader
          id="portfolio-rubric-title"
          icon={SparklesIcon}
          title="روبریک شفاف شواهد"
          meta="هر معیار ۰ تا ۲ امتیاز · حداکثر ۸ امتیاز برای هر درس"
        />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PORTFOLIO_CRITERIA.map((key) => {
            const meta = PORTFOLIO_CRITERION_META[key];
            return (
              <li
                key={key}
                className="rounded-3xl border border-line bg-surface p-4 shadow-card"
              >
                <p className="text-sm font-bold text-ink">{meta.label}</p>
                <p className="mt-1.5 text-xs leading-6 text-muted">{meta.description}</p>
                <ol className="mt-3 space-y-1 text-[11px] leading-5 text-muted">
                  {meta.levels.map((level, index) => (
                    <li key={level} className="flex items-start gap-2">
                      <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-md bg-surface-2 text-[10px] font-bold text-ink-soft ring-1 ring-inset ring-line">
                        {formatFaNumber(index)}
                      </span>
                      <span>{level}</span>
                    </li>
                  ))}
                </ol>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="portfolio-lessons-title" className="space-y-4">
        <SectionHeader
          id="portfolio-lessons-title"
          icon={LayersIcon}
          title="شواهد به تفکیک درس"
          meta={`${formatFaNumber(summary.complete)} کامل · ${formatFaNumber(summary.developing)} در حال تکمیل · ${formatFaNumber(summary.emerging)} شروع‌شده · ${formatFaNumber(summary.empty)} بدون شاهد`}
        />

        {portfolio.courses.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-line-strong bg-surface p-6 text-sm text-muted shadow-card">
            هنوز دورهٔ منتشرشده‌ای برای نمایش وجود ندارد.
          </p>
        ) : (
          <div className="space-y-5">
            {portfolio.courses.map((course) => (
              <div key={course.slug} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-bold text-ink">{course.title}</h3>
                  <span className="text-[11px] font-semibold text-muted">
                    {formatFaNumber(course.withEvidenceCount)} از{" "}
                    {formatFaNumber(course.lessons.length)} درس دارای شاهد
                  </span>
                </div>
                <ul className="grid gap-3 md:grid-cols-2">
                  {course.lessons.map((lesson) => {
                    const rubric = lesson.rubric;
                    return (
                      <li
                        key={lesson.id}
                        data-testid={`portfolio-lesson-${lesson.slug}`}
                        data-band={rubric.band}
                        className={`relative overflow-hidden rounded-3xl border p-5 shadow-card ${
                          rubric.band === "empty"
                            ? "border-dashed border-line-strong bg-surface/80"
                            : "border-line bg-surface"
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold text-muted">
                              درس {formatFaNumber(lesson.order)}
                            </p>
                            <Link
                              href={`/courses/${lesson.courseSlug}/lessons/${lesson.slug}`}
                              className="mt-0.5 inline-block text-sm font-bold leading-6 text-ink transition hover:text-brand-ink"
                            >
                              {lesson.title}
                            </Link>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${bandStyles[rubric.band]}`}
                          >
                            {PORTFOLIO_BAND_LABEL[rubric.band]}
                          </span>
                        </div>

                        <div className="mt-3 flex items-center gap-3">
                          <ProgressBar
                            value={(rubric.points / rubric.maxPoints) * 100}
                            label={`امتیاز روبریک ${lesson.title}`}
                            size="sm"
                            tone={bandBarTone[rubric.band]}
                            className="flex-1"
                          />
                          <span className="shrink-0 text-xs font-bold tabular-nums text-ink-soft">
                            {formatFaNumber(rubric.points)} از{" "}
                            {formatFaNumber(rubric.maxPoints)}
                          </span>
                        </div>

                        <ul className="mt-3 grid grid-cols-2 gap-2">
                          {rubric.criteria.map((item) => (
                            <li
                              key={item.key}
                              data-testid={`portfolio-criterion-${item.key}`}
                              data-level={item.level}
                              className="rounded-xl border border-line bg-surface-2/45 px-3 py-2"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-bold text-ink-soft">
                                  {item.label}
                                </span>
                                <span className="text-[10px] font-bold text-muted">
                                  {formatFaNumber(item.level)}/۲
                                </span>
                              </div>
                              <p className="mt-0.5 text-[11px] leading-5 text-muted">
                                {item.levelLabel}
                              </p>
                            </li>
                          ))}
                        </ul>

                        <p className="mt-3 border-t border-line/70 pt-3 text-[11px] leading-5 text-muted">
                          {rubric.lastEvidenceAt
                            ? `${formatFaNumber(rubric.evidenceCount)} شاهد ثبت‌شده · آخرین شاهد: ${dateFormat.format(rubric.lastEvidenceAt)}`
                            : "هنوز شاهدی برای این درس ثبت نشده؛ با اولین کوییز یا مرور، شواهد ساخته می‌شوند و هیچ درسی قفل نمی‌شود."}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-wrap gap-2">
        <Link
          href="/insights"
          className="inline-flex min-h-11 items-center rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:text-brand-ink"
        >
          بینش‌های یادگیری
        </Link>
        <Link
          href="/mastery"
          className="inline-flex min-h-11 items-center rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:text-brand-ink"
        >
          نقشهٔ تسلط
        </Link>
      </div>
    </div>
  );
}
