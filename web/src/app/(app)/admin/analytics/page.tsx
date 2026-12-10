import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/server/auth/guards";
import {
  ANALYTICS_RANGES,
  HARD_QUESTION_RULE,
  parseAnalyticsRange,
} from "@/domain/analytics/admin";
import { getAdminAnalytics } from "@/server/services/analytics";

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
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-widest text-brand">پنل مدیر</p>
          <h1 className="mt-1 text-2xl font-bold text-ink">تحلیل یادگیری</h1>
          <p className="mt-2 max-w-3xl text-sm leading-7 text-muted">
            این صفحه فقط دادهٔ موجود را می‌خواند و هیچ تلاش، نمره یا XP را تغییر
            نمی‌دهد. مبنای بازه، روز محلی تهران و زمان ساخت تلاش‌هاست.
          </p>
        </div>
        <span className="rounded-full border border-line bg-surface px-3 py-1 text-xs text-muted">
          از {analytics.since.toISOString().slice(0, 10)}
        </span>
      </header>

      <nav aria-label="بازهٔ زمانی" className="flex flex-wrap gap-2">
        {ANALYTICS_RANGES.map((value) => (
          <Link
            key={value}
            href={`/admin/analytics?days=${value}`}
            aria-current={range === value ? "page" : undefined}
            className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              range === value
                ? "border-brand bg-brand-soft text-brand-ink"
                : "border-line bg-surface text-muted hover:text-ink"
            }`}
          >
            {fa(value)} روز
          </Link>
        ))}
      </nav>

      {analytics.lowData ? (
        <p
          role="status"
          className="rounded-xl border border-dashed border-line-strong bg-surface px-4 py-3 text-sm leading-7 text-muted"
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
          },
          {
            label: "میانگین نمره",
            value: averageLabel,
            testId: "analytics-average",
          },
          {
            label: "کاربران فعال بازه",
            value: fa(analytics.activity.totalActiveUsers),
            testId: "analytics-active-users",
          },
          {
            label: "تلاش تکمیل‌شده",
            value: fa(analytics.totals.completedAttempts),
            testId: "analytics-completed",
          },
        ].map((card) => (
          <div
            key={card.label}
            data-testid={card.testId}
            className="rounded-2xl border border-line bg-surface p-4 shadow-card"
          >
            <p className="text-xs text-muted">{card.label}</p>
            <p className="mt-2 text-2xl font-bold text-ink" dir="ltr">
              {card.value}
            </p>
          </div>
        ))}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-ink">نرخ تکمیل درس‌ها</h2>
          <span className="text-xs text-muted">
            کاربران یکتای تکمیل‌کننده ÷ کاربران یکتای تلاش‌کننده
          </span>
        </div>

        {analytics.lessons.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line-strong bg-surface p-6 text-sm text-muted">
            هنوز درسی در این بازه تلاش نشده است.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full min-w-150 text-sm">
              <thead className="bg-surface-2 text-xs text-muted">
                <tr>
                  <th className="px-4 py-2 text-right font-medium">درس</th>
                  <th className="px-4 py-2 text-right font-medium">تلاش‌کننده</th>
                  <th className="px-4 py-2 text-right font-medium">تکمیل‌کننده</th>
                  <th className="px-4 py-2 text-right font-medium">نرخ تکمیل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {analytics.lessons.map((lesson) => (
                  <tr key={lesson.lessonId} data-testid={`analytics-lesson-${lesson.lessonId}`}>
                    <td className="px-4 py-3">
                      {lesson.courseSlug && lesson.lessonSlug ? (
                        <Link
                          href={`/courses/${lesson.courseSlug}/lessons/${lesson.lessonSlug}`}
                          className="font-medium text-brand hover:underline"
                        >
                          {lesson.title}
                        </Link>
                      ) : (
                        <span className="font-medium text-ink">{lesson.title}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-ink-soft" dir="ltr">
                      {fa(lesson.attemptingUsers)}
                    </td>
                    <td className="px-4 py-3 text-ink-soft" dir="ltr">
                      {fa(lesson.completingUsers)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-2 w-28 overflow-hidden rounded-full bg-surface-2">
                          <div
                            className="h-full rounded-full bg-accent"
                            style={{ width: `${lesson.ratePercent}%` }}
                            role="presentation"
                          />
                        </div>
                        <span className="text-xs font-semibold text-ink-soft" dir="ltr">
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
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-ink">سؤال‌های سخت</h2>
          <span className="text-xs text-muted">
            نرخ خطای بالای {fa(HARD_QUESTION_RULE.minErrorRate * 100)}٪ با حداقل{" "}
            {fa(HARD_QUESTION_RULE.minAnswers)} پاسخ
          </span>
        </div>

        {analytics.hardQuestions.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line-strong bg-surface p-6 text-sm leading-7 text-muted">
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
                className="rounded-2xl border border-line bg-surface p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-6 text-ink">
                      {question.prompt}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      درس{" "}
                      {question.courseSlug && question.lessonSlug ? (
                        <Link
                          href={`/courses/${question.courseSlug}/lessons/${question.lessonSlug}`}
                          className="text-brand hover:underline"
                        >
                          {question.title}
                        </Link>
                      ) : (
                        question.title
                      )}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2 text-[11px] font-semibold">
                    <span className="rounded-full bg-danger-soft px-2.5 py-1 text-danger-ink">
                      نرخ خطا {fa(Math.round(question.errorRate * 100))}٪
                    </span>
                    <span className="rounded-full bg-surface-2 px-2.5 py-1 text-muted">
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
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-ink">کاربران فعال روزانه</h2>
          <span className="text-xs text-muted">
            کاربر یکتا با حداقل یک تلاش در هر روز
          </span>
        </div>

        <figure className="rounded-2xl border border-line bg-surface p-4">
          <div
            className="flex h-28 items-end gap-1 overflow-x-auto"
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
                  className={`w-full rounded-t bg-brand ${
                    day.users === 0 ? "opacity-20" : ""
                  }`}
                  style={{
                    height: `${Math.max(4, (day.users / maxDailyUsers) * 100)}%`,
                  }}
                />
              </div>
            ))}
          </div>
          <figcaption className="mt-2 flex justify-between gap-2 text-[11px] text-muted">
            <span>{shortDay(analytics.activity.days[0]?.day ?? "")}</span>
            <span>{fa(range)} روز</span>
            <span>
              {shortDay(
                analytics.activity.days[analytics.activity.days.length - 1]?.day ?? "",
              )}
            </span>
          </figcaption>
        </figure>
      </section>
    </div>
  );
}
