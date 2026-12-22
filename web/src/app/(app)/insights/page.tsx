import type { Metadata } from "next";
import Link from "next/link";
import { ChartIcon, SparklesIcon } from "@/components/icons";
import { ProgressBar } from "@/components/progress-bar";
import { PageHeader, SectionHeader } from "@/components/ui";
import { formatFaNumber } from "@/domain/format";
import type { InsightTone } from "@/domain/learning/insights";
import { requireUser } from "@/server/auth/guards";
import { getLearningInsights } from "@/server/services/learning-insights";

export const metadata: Metadata = {
  title: "بینش‌های یادگیری",
};

const toneStyles: Record<InsightTone, string> = {
  positive: "bg-accent-soft text-accent-ink ring-accent/25",
  attention: "bg-warn-soft text-warn-ink ring-warn/25",
  neutral: "bg-surface-2 text-ink-soft ring-line",
};

const toneLabel: Record<InsightTone, string> = {
  positive: "نقطهٔ قوت",
  attention: "نیازمند توجه",
  neutral: "مشاهده",
};

function faPercent(value: number): string {
  return `${formatFaNumber(value)}٪`;
}

export default async function InsightsPage() {
  const user = await requireUser("/insights");
  const data = await getLearningInsights(user.id, new Date(), user.timeZone);
  const { overview, insights } = data;

  return (
    <div className="space-y-6" data-testid="insights-page">
      <PageHeader
        eyebrow="یادگیری"
        icon={ChartIcon}
        title="بینش‌های یادگیری"
        description="این صفحه الگوهای ساده و قابل مشاهده از پاسخ‌های ثبت‌شدهٔ تو را نشان می‌دهد: ریتم پاسخ‌دهی، نوع سؤال‌ها، روند دقت و درس‌هایی که مرور کوتاه به آن‌ها کمک می‌کند."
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
        aria-labelledby="insights-overview-title"
        className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-brand/10 blur-3xl"
        />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow text-xs font-bold text-brand-ink">نمای کلی</p>
            <h2
              id="insights-overview-title"
              className="mt-1 text-xl font-bold leading-8 text-ink"
            >
              {overview.answers === 0
                ? "هنوز پاسخی در بازهٔ اخیر نیست"
                : `${formatFaNumber(overview.answers)} پاسخ در ${formatFaNumber(overview.windowDays)} روز اخیر`}
            </h2>
          </div>
          <span className="rounded-full border border-line bg-surface-2 px-3 py-1.5 text-[11px] font-bold text-muted">
            {formatFaNumber(data.readyCount)} از {formatFaNumber(insights.length)}{" "}
            کارت آماده
          </span>
        </div>

        <div className="relative mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-surface-2/45 p-4">
            <p className="text-[11px] font-semibold text-muted">پاسخ‌های ثبت‌شده</p>
            <p
              data-testid="insights-overview-answers"
              className="mt-1.5 text-2xl font-bold text-ink"
            >
              {formatFaNumber(overview.answers)}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface-2/45 p-4">
            <p className="text-[11px] font-semibold text-muted">دقت در این بازه</p>
            <p
              data-testid="insights-overview-accuracy"
              className="mt-1.5 text-2xl font-bold text-accent-ink"
            >
              {faPercent(overview.accuracy)}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface-2/45 p-4">
            <p className="text-[11px] font-semibold text-muted">روزهای فعال</p>
            <p
              data-testid="insights-overview-days"
              className="mt-1.5 text-2xl font-bold text-brand-ink"
            >
              {formatFaNumber(overview.activeDays)}
            </p>
          </div>
        </div>

        {overview.answers > 0 ? (
          <div className="relative mt-5 max-w-xl">
            <div className="mb-1.5 flex items-center justify-between text-xs text-muted">
              <span>دقت پاسخ‌ها</span>
              <span className="font-bold tabular-nums text-ink-soft">
                {faPercent(overview.accuracy)}
              </span>
            </div>
            <ProgressBar
              value={overview.accuracy}
              label="دقت پاسخ‌های بازهٔ اخیر"
              size="sm"
              tone="accent"
            />
          </div>
        ) : null}

        {overview.answers < overview.minAnswers ? (
          <p
            role="status"
            className="relative mt-4 rounded-2xl border border-dashed border-line-strong bg-surface-2/45 px-4 py-3 text-sm leading-7 text-muted"
          >
            برای اینکه نتیجه‌گیری‌ها گمراه‌کننده نباشند، هر کارت فقط با نمونهٔ
            کافی روشن می‌شود؛ در {formatFaNumber(overview.windowDays)} روز اخیر
            دست‌کم {formatFaNumber(overview.minAnswers)} پاسخ لازم است. با یک
            کوییز کوتاه این بخش پرتر می‌شود.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="insight-cards-title" className="space-y-3">
        <SectionHeader
          id="insight-cards-title"
          icon={SparklesIcon}
          title="الگوهای قابل مشاهده"
          meta="فقط از پاسخ‌های ثبت‌شده · بدون برچسب یا قضاوت"
        />

        <ul className="grid gap-4 md:grid-cols-2">
          {insights.map((insight) => (
            <li
              key={insight.key}
              data-testid={`insights-card-${insight.key}`}
              data-ready={insight.ready ? "true" : "false"}
              data-tone={insight.tone}
              className={`relative overflow-hidden rounded-3xl border p-5 shadow-card ${
                insight.ready
                  ? "border-line bg-surface"
                  : "border-dashed border-line-strong bg-surface/80"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="text-base font-bold leading-7 text-ink">
                  {insight.title}
                </h3>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${
                    insight.ready ? toneStyles[insight.tone] : toneStyles.neutral
                  }`}
                >
                  {insight.ready ? toneLabel[insight.tone] : "نمونهٔ کم"}
                </span>
              </div>
              <p className="mt-2 text-sm leading-7 text-muted">{insight.body}</p>
              <p className="mt-3 border-t border-line/70 pt-3 text-xs font-bold tabular-nums text-ink-soft">
                {insight.metric}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <p
        data-testid="insights-caveat"
        className="rounded-2xl border border-line bg-surface-2/45 px-4 py-3 text-xs leading-6 text-muted"
      >
        {data.caveat}
      </p>

      <div className="flex flex-wrap gap-2">
        <Link
          href="/notebook"
          className="inline-flex min-h-11 items-center rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:text-brand-ink"
        >
          دفتر اشتباه‌ها و قانون‌های شخصی
        </Link>
        <Link
          href="/portfolio"
          className="inline-flex min-h-11 items-center rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:text-brand-ink"
        >
          کارنامهٔ شواهد
        </Link>
      </div>
    </div>
  );
}
