import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/server/auth/guards";
import {
  CourseHealthError,
  getCourseHealth,
} from "@/server/services/course-health";
import {
  completionPercent,
  type CourseHealthLevel,
} from "@/domain/authoring/course-health";

export const metadata: Metadata = { title: "سلامت دوره" };

type HealthPageProps = { params: Promise<{ slug: string }> };

const HEALTH_TONES: Record<CourseHealthLevel, string> = {
  good: "bg-accent-soft text-accent-ink",
  medium: "bg-brand-soft text-brand-ink",
  attention: "bg-warn-soft text-warn-ink",
};

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

function percentLabel(value: number | null): string {
  return value === null ? "—" : `${fa(Math.round(value))}٪`;
}

function dayLabel(day: string): string {
  return new Intl.DateTimeFormat("fa-IR", {
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
}

export default async function CourseHealthPage({ params }: HealthPageProps) {
  const { slug } = await params;
  const user = await requireRole("TEACHER", `/teacher/courses/${slug}/health`);

  let view: Awaited<ReturnType<typeof getCourseHealth>>;
  try {
    view = await getCourseHealth(
      slug,
      { id: user.id, role: user.role },
      new Date(),
      user.timeZone,
    );
  } catch (error) {
    if (error instanceof CourseHealthError) notFound();
    throw error;
  }

  const { health, lessons, trend } = view;
  const worstLesson = lessons.find((lesson) => lesson.opened > 0);
  const trendPeak = Math.max(1, ...trend.map((day) => day.completed));
  const trendTotal = trend.reduce((sum, day) => sum + day.completed, 0);
  const lastWeek = trend.slice(7).reduce((sum, day) => sum + day.completed, 0);
  const weekBefore = trend.slice(0, 7).reduce((sum, day) => sum + day.completed, 0);

  const trendAdvice =
    trendTotal === 0
      ? "هنوز در دو هفتهٔ گذشته درسی کامل نشده؛ یک کوییز کوتاه برای اولین درس بساز تا روند شروع شود."
      : lastWeek < weekBefore
        ? "روند نسبت به هفتهٔ قبل کم شده؛ علت را در درس‌های پایین جدول ببین و یک یادآوری برای دانشجوها بفرست."
        : "روند ثابت یا رو به رشد است؛ همین ریتم درس‌ها را نگه دار.";

  return (
    <div className="space-y-8">
      <nav aria-label="مسیر صفحه" className="text-sm text-muted">
        <Link href="/teacher/courses" className="transition hover:text-brand-ink">
          دوره‌های من
        </Link>
        <span className="mx-2 text-line-strong">/</span>
        <Link
          href={`/teacher/courses/${view.course.slug}/edit`}
          className="transition hover:text-brand-ink"
        >
          {view.course.title}
        </Link>
        <span className="mx-2 text-line-strong">/</span>
        <span className="text-ink-soft">سلامت دوره</span>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-widest text-brand">
            پنل معلم
          </p>
          <h1 className="mt-1 text-2xl font-bold text-ink">
            سلامت دورهٔ {view.course.title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">
            این صفحه فقط دادهٔ موجود را می‌خواند و هیچ نمره، XP یا پیشرفتی را
            تغییر نمی‌دهد. همهٔ اعداد به همین دوره محدودند.
          </p>
        </div>
        <Link
          href={`/teacher/courses/${view.course.slug}/edit`}
          className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink-soft transition hover:border-line-strong hover:text-ink"
        >
          ویرایش دوره
        </Link>
      </header>

      <section aria-labelledby="summary-heading" className="space-y-4">
        <h2 id="summary-heading" className="sr-only">
          خلاصهٔ سلامت
        </h2>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div
            data-testid="health-enrolled"
            className="rounded-2xl border border-line bg-surface p-4 shadow-card"
          >
            <p className="text-xs text-muted">دانشجوی ثبت‌نام‌شده</p>
            <p className="mt-2 text-2xl font-bold text-ink" dir="ltr">
              {fa(view.enrolled)}
            </p>
          </div>
          <div
            data-testid="health-active"
            className="rounded-2xl border border-line bg-surface p-4 shadow-card"
          >
            <p className="text-xs text-muted">فعال در ۷ روز گذشته</p>
            <p className="mt-2 text-2xl font-bold text-ink" dir="ltr">
              {fa(view.activeLast7Days)}
            </p>
          </div>
          <div
            data-testid="health-average"
            className="rounded-2xl border border-line bg-surface p-4 shadow-card"
          >
            <p className="text-xs text-muted">میانگین نمرهٔ کوییز</p>
            <p className="mt-2 text-2xl font-bold text-ink" dir="ltr">
              {percentLabel(view.averageScorePercent)}
            </p>
          </div>
          <div
            data-testid="health-word"
            data-level={health.level}
            className="rounded-2xl border border-line bg-surface p-4 shadow-card"
          >
            <p className="text-xs text-muted">وضعیت دوره</p>
            <p className="mt-2">
              <span
                className={`inline-block rounded-full px-3 py-1 text-sm font-bold ${HEALTH_TONES[health.level]}`}
              >
                {health.label}
              </span>
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
          <p className="text-sm leading-7 text-ink-soft">{health.reason}</p>
          <p className="mt-2 text-xs leading-6 text-muted">
            قدم بعدی: {health.advice}
          </p>
        </div>
      </section>

      <section aria-labelledby="lessons-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="lessons-heading" className="text-lg font-bold text-ink">
            درس‌ها
          </h2>
          <span className="text-xs text-muted">
            بدترین نرخ تکمیل اول نمایش داده می‌شود
          </span>
        </div>

        {lessons.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line-strong bg-surface p-6 text-sm text-muted">
            این دوره هنوز درسی ندارد.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
            <table className="w-full min-w-[38rem] text-sm">
              <thead className="bg-surface-2 text-xs text-muted">
                <tr>
                  <th className="px-4 py-2 text-right font-medium">درس</th>
                  <th className="px-4 py-2 text-right font-medium">باز کرده‌اند</th>
                  <th className="px-4 py-2 text-right font-medium">
                    کامل کرده‌اند
                  </th>
                  <th className="px-4 py-2 text-right font-medium">نرخ تکمیل</th>
                  <th className="px-4 py-2 text-right font-medium">
                    میانگین نمره
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {lessons.map((lesson) => {
                  const rate = completionPercent(lesson);
                  return (
                    <tr
                      key={lesson.lessonId}
                      data-testid={`health-lesson-${lesson.lessonId}`}
                    >
                      <td className="px-4 py-3">
                        <span className="font-medium text-ink">{lesson.title}</span>
                      </td>
                      <td className="px-4 py-3 text-ink-soft" dir="ltr">
                        {fa(lesson.opened)}
                      </td>
                      <td className="px-4 py-3 text-ink-soft" dir="ltr">
                        {fa(lesson.finished)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-20 overflow-hidden rounded-full bg-surface-2">
                            <div
                              className={`h-full rounded-full ${
                                rate !== null && rate < 50 ? "bg-warn" : "bg-accent"
                              }`}
                              style={{ width: `${rate ?? 0}%` }}
                              role="presentation"
                            />
                          </div>
                          <span className="text-xs font-semibold text-ink-soft" dir="ltr">
                            {percentLabel(rate)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-ink-soft" dir="ltr">
                        {percentLabel(lesson.averageScorePercent)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="text-xs leading-6 text-muted">
          {worstLesson
            ? `درس «${worstLesson.title}» را اول اصلاح کن؛ کمترین نرخ تکمیل را دارد.`
            : "وقتی دانشجوها اولین کوییز را بدهند، ضعیف‌ترین درس همین‌جا مشخص می‌شود."}
        </p>
      </section>

      <section aria-labelledby="trend-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="trend-heading" className="text-lg font-bold text-ink">
            درس‌های کامل‌شده در ۱۴ روز
          </h2>
          <span className="text-xs text-muted">
            {fa(trendTotal)} تکمیل در این بازه
          </span>
        </div>

        <figure className="rounded-2xl border border-line bg-surface p-4">
          <div
            role="group"
            aria-label="نمودار درس‌های کامل‌شدهٔ روزانه"
            className="flex h-32 items-end gap-1 overflow-x-auto"
          >
            {trend.map((day) => (
              <div
                key={day.day}
                role="img"
                aria-label={`${day.day}: ${day.completed} درس کامل‌شده`}
                title={`${day.day} — ${day.completed} درس`}
                className="flex h-full min-w-2 flex-1 items-end"
              >
                <div
                  className={`w-full rounded-t bg-brand ${
                    day.completed === 0 ? "opacity-20" : ""
                  }`}
                  style={{
                    height: `${Math.max(4, (day.completed / trendPeak) * 100)}%`,
                  }}
                />
              </div>
            ))}
          </div>
          <figcaption className="mt-2 flex items-center justify-between gap-2 text-[11px] text-muted">
            <span>{trend[0] ? dayLabel(trend[0].day) : ""}</span>
            <span>۱۴ روز گذشته</span>
            <span>{trend[13] ? dayLabel(trend[13].day) : ""}</span>
          </figcaption>
        </figure>

        <p className="text-xs leading-6 text-muted">{trendAdvice}</p>
      </section>

      <section aria-labelledby="risk-heading" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="risk-heading" className="text-lg font-bold text-ink">
            دانشجوهای در خطر
          </h2>
          <span className="text-xs text-muted">
            بی‌فعالیت ۷ روز یا بیشتر
          </span>
        </div>

        {view.atRisk.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line-strong bg-surface p-6 text-sm text-muted">
            هیچ دانشجوی ثبت‌نام‌شده‌ای ۷ روز یا بیشتر بی‌فعالیت نبوده است.
          </p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {view.atRisk.map((student) => (
              <li
                key={student.userId}
                data-testid={`health-risk-${student.userId}`}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <span className="text-sm font-medium text-ink">
                  {student.name ?? "دانشجوی بدون نام"}
                </span>
                <span className="rounded-full bg-warn-soft px-2.5 py-1 text-[11px] font-semibold text-warn-ink">
                  {fa(student.daysInactive)} روز بی‌فعالیت
                </span>
              </li>
            ))}
          </ul>
        )}

        {view.atRiskRemaining > 0 ? (
          <p className="text-xs text-muted">
            و {fa(view.atRiskRemaining)} دانشجوی دیگر هم در خطر است.
          </p>
        ) : null}

        <p className="text-xs leading-6 text-muted">
          {view.atRiskTotal > 0
            ? `به ${fa(view.atRiskTotal)} دانشجوی بی‌فعالیت پیام بده و یک درس کوتاه برای برگشتشان پیشنهاد بده.`
            : "هیچ دانشجویی نیاز به پیگیری ندارد؛ همین ارتباط را با دانشجوها نگه دار."}
        </p>
      </section>
    </div>
  );
}
