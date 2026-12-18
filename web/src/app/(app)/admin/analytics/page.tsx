import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/server/auth/guards";
import {
  ANALYTICS_RANGES,
  HARD_QUESTION_RULE,
  parseAnalyticsRange,
} from "@/domain/analytics/admin";
import { getAdminAnalytics } from "@/server/services/analytics";
import {
  BoltIcon,
  BookIcon,
  ChartIcon,
  TargetIcon,
  UsersIcon,
} from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";

export const metadata: Metadata = { title: "تحلیل یادگیری" };

type AnalyticsPageProps = {
  searchParams: Promise<{ days?: string }>;
};

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

function shortDay(day: string): string {
  return new Date(`${day}T00:00:00.000Z`).toLocaleDateString("fa-IR", {
    month: "short",
    day: "numeric",
  });
}

export default async function AdminAnalyticsPage({
  searchParams,
}: AnalyticsPageProps) {
  await requireRole("ADMIN", "/admin/analytics");
  const { days } = await searchParams;
  const range = parseAnalyticsRange(days);
  const analytics = await getAdminAnalytics(range);

  const maxDailyUsers = Math.max(
    1,
    ...analytics.activity.days.map((day) => day.users),
  );
  const averageLabel =
    analytics.totals.averageScorePercent === null
      ? "—"
      : `${fa(analytics.totals.averageScorePercent)}٪`;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="پنل مدیر · گزارش"
        icon={ChartIcon}
        title="تحلیل یادگیری"
        description="این صفحه فقط دادهٔ موجود را می‌خواند و هیچ تلاش، نمره یا XP را تغییر نمی‌دهد. مبنای بازه، روز محلی تهران و زمان ساخت تلاش‌هاست."
        actions={
          <span className="rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs font-semibold text-muted">
            از {analytics.since.toISOString().slice(0, 10)}
          </span>
        }
      />

      <nav aria-label="بازهٔ زمانی" className="flex flex-wrap gap-2">
        {ANALYTICS_RANGES.map((value) => {
          const active = range === value;
          return (
            <Link
              key={value}
              href={`/admin/analytics?days=${value}`}
              aria-current={active ? "page" : undefined}
              className={`rounded-full border px-4 py-2 text-xs font-bold transition ${
                active
                  ? "border-brand bg-brand text-on-brand shadow-sm"
                  : "border-line bg-surface text-muted hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
              }`}
            >
              {fa(value)} روز
            </Link>
          );
        })}
      </nav>

      {analytics.lowData ? (
        <p
          role="status"
          className="rounded-2xl border border-dashed border-line-strong bg-surface px-4 py-3 text-sm leading-7 text-muted"
        >
          در این بازه هیچ تلاشی ثبت نشده است؛ نرخ تکمیل و میانگین نمره وقتی
          داده‌ای وجود داشته باشد نمایش داده می‌شوند.
        </p>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            label: "تلاش‌ها",
            value: fa(analytics.totals.attempts),
            testId: "analytics-attempts",
            icon: BoltIcon,
            tone: "bg-brand-soft text-brand-ink",
          },
          {
            label: "میانگین نمره",
            value: averageLabel,
            testId: "analytics-average",
            icon: TargetIcon,
            tone: "bg-accent-soft text-accent-ink",
          },
          {
            label: "کاربران فعال بازه",
            value: fa(analytics.activity.totalActiveUsers),
            testId: "analytics-active-users",
            icon: UsersIcon,
            tone: "bg-warn-soft text-warn-ink",
          },
          {
            label: "تلاش تکمیل‌شده",
            value: fa(analytics.totals.completedAttempts),
            testId: "analytics-completed",
            icon: BookIcon,
            tone: "bg-brand-soft text-brand-ink",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              data-testid={card.testId}
              className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-muted">{card.label}</p>
                <span
                  className={`grid size-9 place-items-center rounded-xl ring-1 ring-inset ring-current/15 ${card.tone}`}
                >
                  <Icon className="size-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-black text-ink" dir="ltr">
                {card.value}
              </p>
            </div>
          );
        })}
      </section>

      <section className="space-y-3">
        <SectionHeader
          id="completion-title"
          title="نرخ تکمیل درس‌ها"
          meta="کاربران یکتای تکمیل‌کننده ÷ کاربران یکتای تلاش‌کننده"
        />

        {analytics.lessons.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-line-strong bg-surface p-6 text-sm text-muted shadow-card">
            هنوز درسی در این بازه تلاش نشده است.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-[2rem] border border-line bg-surface shadow-card">
            <table className="w-full min-w-[38rem] text-sm">
              <thead className="bg-surface-2/70 text-[11px] text-muted">
                <tr>
                  <th className="px-4 py-3 text-start font-bold">درس</th>
                  <th className="px-4 py-3 text-start font-bold">تلاش‌کننده</th>
                  <th className="px-4 py-3 text-start font-bold">تکمیل‌کننده</th>
                  <th className="px-4 py-3 text-start font-bold">نرخ تکمیل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {analytics.lessons.map((lesson) => (
                  <tr
                    key={lesson.lessonId}
                    data-testid={`analytics-lesson-${lesson.lessonId}`}
                    className="transition hover:bg-surface-2/40"
                  >
                    <td className="px-4 py-3.5">
                      {lesson.courseSlug && lesson.lessonSlug ? (
                        <Link
                          href={`/courses/${lesson.courseSlug}/lessons/${lesson.lessonSlug}`}
                          className="font-bold text-brand-ink transition hover:text-brand"
                        >
                          {lesson.title}
                        </Link>
                      ) : (
                        <span className="font-bold text-ink">{lesson.title}</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-ink-soft" dir="ltr">
                      {fa(lesson.attemptingUsers)}
                    </td>
                    <td className="px-4 py-3.5 text-ink-soft" dir="ltr">
                      {fa(lesson.completingUsers)}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="h-2 w-28 overflow-hidden rounded-full bg-surface-2">
                          <div
                            className="h-full rounded-full bg-accent"
                            style={{ width: `${lesson.ratePercent}%` }}
                            role="presentation"
                          />
                        </div>
                        <span className="text-xs font-bold text-ink-soft" dir="ltr">
                          {fa(lesson.ratePercent)}٪
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <SectionHeader
          id="hard-questions-title"
          title="سؤال‌های سخت"
          meta={`نرخ خطای بالای ${fa(HARD_QUESTION_RULE.minErrorRate * 100)}٪ با حداقل ${fa(HARD_QUESTION_RULE.minAnswers)} پاسخ`}
        />

        {analytics.hardQuestions.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-line-strong bg-surface p-6 text-sm leading-7 text-muted shadow-card">
            در این بازه سؤال سختی با حداقل {fa(HARD_QUESTION_RULE.minAnswers)}{" "}
            پاسخ پیدا نشد. سؤال‌های کم‌داده نمایش داده نمی‌شوند تا نتیجه‌گیری
            گمراه‌کننده نباشد.
          </p>
        ) : (
          <ol className="space-y-3">
            {analytics.hardQuestions.map((question) => (
              <li
                key={question.questionId}
                data-testid={`analytics-hard-${question.questionId}`}
                className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 start-0 w-1 bg-gradient-to-b from-danger to-warn"
                />
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold leading-7 text-ink">
                      {question.prompt}
                    </p>
                    <p className="mt-1.5 text-xs text-muted">
                      درس{" "}
                      {question.courseSlug && question.lessonSlug ? (
                        <Link
                          href={`/courses/${question.courseSlug}/lessons/${question.lessonSlug}`}
                          className="font-semibold text-brand-ink hover:text-brand"
                        >
                          {question.title}
                        </Link>
                      ) : (
                        question.title
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2 text-[11px] font-bold">
                    <span className="rounded-full border border-danger/25 bg-danger-soft px-2.5 py-1 text-danger-ink">
                      نرخ خطا {fa(Math.round(question.errorRate * 100))}٪
                    </span>
                    <span className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-muted">
                      {fa(question.total)} پاسخ · {fa(question.incorrect)} نادرست
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="space-y-3">
        <SectionHeader
          id="active-users-title"
          title="کاربران فعال روزانه"
          meta="کاربر یکتا با حداقل یک تلاش در هر روز"
        />

        <figure className="rounded-[2rem] border border-line bg-surface p-5 shadow-card">
          <div
            className="flex h-32 items-end gap-1.5 overflow-x-auto"
            role="group"
            aria-label="نمودار کاربران فعال روزانه"
          >
            {analytics.activity.days.map((day) => (
              <div
                key={day.day}
                role="img"
                aria-label={`${day.day}: ${day.users} کاربر فعال`}
                title={`${day.day} — ${day.users} کاربر`}
                className="flex h-full min-w-1 flex-1 items-end"
              >
                <div
                  className={`w-full rounded-t-md bg-gradient-to-t from-brand to-accent ${
                    day.users === 0 ? "opacity-20" : ""
                  }`}
                  style={{
                    height: `${Math.max(4, (day.users / maxDailyUsers) * 100)}%`,
                  }}
                />
              </div>
            ))}
          </div>
          <figcaption className="mt-3 flex justify-between gap-2 border-t border-line pt-3 text-[11px] font-semibold text-muted">
            <span>{shortDay(analytics.activity.days[0]?.day ?? "")}</span>
            <span>{fa(range)} روز</span>
            <span>
              {shortDay(
                analytics.activity.days[analytics.activity.days.length - 1]?.day ??
                  "",
              )}
            </span>
          </figcaption>
        </figure>
      </section>
    </div>
  );
}
