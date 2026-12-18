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
import {
  BoltIcon,
  ChartIcon,
  ClockIcon,
  TargetIcon,
  UsersIcon,
} from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";

export const metadata: Metadata = { title: "سلامت دوره" };

type HealthPageProps = { params: Promise<{ slug: string }> };

const HEALTH_TONES: Record<CourseHealthLevel, string> = {
  good: "bg-accent-soft text-accent-ink ring-accent/30",
  medium: "bg-brand-soft text-brand-ink ring-brand/30",
  attention: "bg-warn-soft text-warn-ink ring-warn/30",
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
      <nav
        aria-label="مسیر صفحه"
        className="flex flex-wrap items-center gap-2 text-xs text-muted"
      >
        <Link href="/teacher/courses" className="transition hover:text-brand-ink">
          دوره‌های من
        </Link>
        <span className="text-line-strong">/</span>
        <Link
          href={`/teacher/courses/${view.course.slug}/edit`}
          className="transition hover:text-brand-ink"
        >
          {view.course.title}
        </Link>
        <span className="text-line-strong">/</span>
        <span className="text-ink-soft">سلامت دوره</span>
      </nav>

      <PageHeader
        eyebrow="پنل معلم · گزارش"
        icon={ChartIcon}
        title={`سلامت دورهٔ ${view.course.title}`}
        description="این صفحه فقط دادهٔ موجود را می‌خواند و هیچ نمره، XP یا پیشرفتی را تغییر نمی‌دهد. همهٔ اعداد به همین دوره محدودند."
        actions={
          <Link
            href={`/teacher/courses/${view.course.slug}/edit`}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
          >
            <span aria-hidden="true">✎</span>
            ویرایش دوره
          </Link>
        }
      />

      <section aria-labelledby="summary-heading" className="space-y-4">
        <h2 id="summary-heading" className="sr-only">
          خلاصهٔ سلامت
        </h2>

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div
            data-testid="health-enrolled"
            className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-muted">
                دانشجوی ثبت‌نام‌شده
              </p>
              <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand-ink">
                <UsersIcon className="size-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-black text-ink" dir="ltr">
              {fa(view.enrolled)}
            </p>
          </div>
          <div
            data-testid="health-active"
            className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-muted">
                فعال در ۷ روز گذشته
              </p>
              <span className="grid size-9 place-items-center rounded-xl bg-accent-soft text-accent-ink">
                <BoltIcon className="size-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-black text-ink" dir="ltr">
              {fa(view.activeLast7Days)}
            </p>
          </div>
          <div
            data-testid="health-average"
            className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-muted">
                میانگین نمرهٔ کوییز
              </p>
              <span className="grid size-9 place-items-center rounded-xl bg-warn-soft text-warn-ink">
                <TargetIcon className="size-4" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-black text-ink" dir="ltr">
              {percentLabel(view.averageScorePercent)}
            </p>
          </div>
          <div
            data-testid="health-word"
            data-level={health.level}
            className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-muted">وضعیت دوره</p>
              <span className="grid size-9 place-items-center rounded-xl bg-surface-2 text-ink-soft">
                <ClockIcon className="size-4" />
              </span>
            </div>
            <p className="mt-3">
              <span
                className={`inline-block rounded-full px-3 py-1 text-sm font-black ring-1 ring-inset ${HEALTH_TONES[health.level]}`}
              >
                {health.label}
              </span>
            </p>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-bl from-brand-soft/60 via-surface to-surface p-5 shadow-card sm:p-6">
          <div
            aria-hidden="true"
            className="dot-grid pointer-events-none absolute inset-y-0 end-0 w-1/2 opacity-25 [mask-image:linear-gradient(to_left,black,transparent)]"
          />
          <p className="relative text-sm font-semibold leading-7 text-ink-soft">
            {health.reason}
          </p>
          <p className="relative mt-2 flex items-start gap-1.5 text-xs leading-6 text-muted">
            <span aria-hidden="true" className="mt-0.5 text-brand">
              ←
            </span>
            قدم بعدی: {health.advice}
          </p>
        </div>
      </section>

      <section aria-labelledby="lessons-heading" className="space-y-3">
        <SectionHeader
          id="lessons-heading"
          title="درس‌ها"
          meta="بدترین نرخ تکمیل اول نمایش داده می‌شود"
        />

        {lessons.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-line-strong bg-surface p-6 text-sm text-muted shadow-card">
            این دوره هنوز درسی ندارد.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-[2rem] border border-line bg-surface shadow-card">
            <table className="w-full min-w-[38rem] text-sm">
              <thead className="bg-surface-2/70 text-[11px] text-muted">
                <tr>
                  <th className="px-4 py-3 text-start font-bold">درس</th>
                  <th className="px-4 py-3 text-start font-bold">باز کرده‌اند</th>
                  <th className="px-4 py-3 text-start font-bold">
                    کامل کرده‌اند
                  </th>
                  <th className="px-4 py-3 text-start font-bold">نرخ تکمیل</th>
                  <th className="px-4 py-3 text-start font-bold">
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
                      className="transition hover:bg-surface-2/40"
                    >
                      <td className="px-4 py-3.5">
                        <span className="font-bold text-ink">{lesson.title}</span>
                      </td>
                      <td className="px-4 py-3.5 text-ink-soft" dir="ltr">
                        {fa(lesson.opened)}
                      </td>
                      <td className="px-4 py-3.5 text-ink-soft" dir="ltr">
                        {fa(lesson.finished)}
                      </td>
                      <td className="px-4 py-3.5">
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
                          <span
                            className="text-xs font-bold text-ink-soft"
                            dir="ltr"
                          >
                            {percentLabel(rate)}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-ink-soft" dir="ltr">
                        {percentLabel(lesson.averageScorePercent)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="rounded-2xl border border-line bg-surface/70 px-4 py-3 text-xs leading-6 text-muted">
          {worstLesson
            ? `درس «${worstLesson.title}» را اول اصلاح کن؛ کمترین نرخ تکمیل را دارد.`
            : "وقتی دانشجوها اولین کوییز را بدهند، ضعیف‌ترین درس همین‌جا مشخص می‌شود."}
        </p>
      </section>

      <section aria-labelledby="trend-heading" className="space-y-3">
        <SectionHeader
          id="trend-heading"
          title="درس‌های کامل‌شده در ۱۴ روز"
          meta={`${fa(trendTotal)} تکمیل در این بازه`}
        />

        <figure className="rounded-[2rem] border border-line bg-surface p-5 shadow-card">
          <div
            role="group"
            aria-label="نمودار درس‌های کامل‌شدهٔ روزانه"
            className="flex h-36 items-end gap-1.5 overflow-x-auto"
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
                  className={`w-full rounded-t-md bg-gradient-to-t from-brand to-accent ${
                    day.completed === 0 ? "opacity-20" : ""
                  }`}
                  style={{
                    height: `${Math.max(4, (day.completed / trendPeak) * 100)}%`,
                  }}
                />
              </div>
            ))}
          </div>
          <figcaption className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3 text-[11px] font-semibold text-muted">
            <span>{trend[0] ? dayLabel(trend[0].day) : ""}</span>
            <span>۱۴ روز گذشته</span>
            <span>{trend[13] ? dayLabel(trend[13].day) : ""}</span>
          </figcaption>
        </figure>

        <p className="text-xs leading-6 text-muted">{trendAdvice}</p>
      </section>

      <section aria-labelledby="risk-heading" className="space-y-3">
        <SectionHeader
          id="risk-heading"
          title="دانشجوهای در خطر"
          meta="بی‌فعالیت ۷ روز یا بیشتر"
        />

        {view.atRisk.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-line-strong bg-surface p-6 text-sm text-muted shadow-card">
            هیچ دانشجوی ثبت‌نام‌شده‌ای ۷ روز یا بیشتر بی‌فعالیت نبوده است.
          </p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-[2rem] border border-line bg-surface shadow-card">
            {view.atRisk.map((student) => (
              <li
                key={student.userId}
                data-testid={`health-risk-${student.userId}`}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 transition hover:bg-surface-2/40"
              >
                <span className="flex items-center gap-2.5 text-sm font-bold text-ink">
                  <span className="grid size-8 place-items-center rounded-xl bg-warn-soft text-warn-ink">
                    <ClockIcon className="size-4" />
                  </span>
                  {student.name ?? "دانشجوی بدون نام"}
                </span>
                <span className="rounded-full border border-warn/25 bg-warn-soft px-2.5 py-1 text-[11px] font-bold text-warn-ink">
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

        <p className="rounded-2xl border border-line bg-surface/70 px-4 py-3 text-xs leading-6 text-muted">
          {view.atRiskTotal > 0
            ? `به ${fa(view.atRiskTotal)} دانشجوی بی‌فعالیت پیام بده و یک درس کوتاه برای برگشتشان پیشنهاد بده.`
            : "هیچ دانشجویی نیاز به پیگیری ندارد؛ همین ارتباط را با دانشجوها نگه دار."}
        </p>
      </section>
    </div>
  );
}
