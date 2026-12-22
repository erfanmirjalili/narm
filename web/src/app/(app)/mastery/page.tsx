import type { Metadata } from "next";
import Link from "next/link";
import { ProgressBar } from "@/components/progress-bar";
import { TargetIcon } from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";
import { MASTERY_LABEL, type MasteryStatus } from "@/domain/learning/mastery";
import { requireUser } from "@/server/auth/guards";
import { getMasteryMap } from "@/server/db/mastery";

export const metadata: Metadata = {
  title: "نقشهٔ تسلط",
};

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

function faDate(value: Date): string {
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(value);
}

const statusStyles: Record<MasteryStatus, string> = {
  new: "bg-surface-2 text-muted ring-line",
  practicing: "bg-warn-soft text-warn-ink ring-warn/25",
  secure: "bg-accent-soft text-accent-ink ring-accent/25",
};

export default async function MasteryPage() {
  const user = await requireUser("/mastery");
  const data = await getMasteryMap(user.id);
  const percentSecure =
    data.totals.lessons === 0
      ? 0
      : Math.round((data.totals.secure / data.totals.lessons) * 100);

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="یادگیری"
        icon={TargetIcon}
        title="نقشهٔ تسلط"
        description={`تسلط هر درس از شواهد یادگیری ${fa(data.windowDays)} روز گذشته مشتق می‌شود: پاسخ‌های کوییز، مرور و تأیید با فاصله. این نقشه فقط مشورتی است؛ هیچ درسی قفل نمی‌شود و XP یا استریک را تغییر نمی‌دهد.`}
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

      <section aria-labelledby="mastery-overview" className="space-y-3">
        <SectionHeader id="mastery-overview" title="نمای کلی" />
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-3xl border border-line bg-surface p-5 shadow-card">
            <p className="text-xs font-semibold text-muted">درس‌های دوره</p>
            <p className="mt-2 text-3xl font-bold text-ink">{fa(data.totals.lessons)}</p>
          </div>
          <div className="rounded-3xl border border-accent/25 bg-surface p-5 shadow-card">
            <p className="text-xs font-semibold text-muted">تثبیت‌شده</p>
            <p className="mt-2 text-3xl font-bold text-accent-ink">{fa(data.totals.secure)}</p>
          </div>
          <div className="rounded-3xl border border-warn/25 bg-surface p-5 shadow-card">
            <p className="text-xs font-semibold text-muted">در حال تمرین</p>
            <p className="mt-2 text-3xl font-bold text-warn-ink">{fa(data.totals.practicing)}</p>
          </div>
          <div className="rounded-3xl border border-line bg-surface p-5 shadow-card">
            <p className="text-xs font-semibold text-muted">بدون شاهد</p>
            <p className="mt-2 text-3xl font-bold text-muted">{fa(data.totals.new)}</p>
          </div>
        </div>
        <div className="rounded-3xl border border-line bg-surface p-5 shadow-card">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold text-muted">پوشش دروس تثبیت‌شده</span>
            <span className="font-bold tabular-nums text-ink-soft">{fa(percentSecure)}%</span>
          </div>
          <ProgressBar value={percentSecure} label="درصد دروس تثبیت‌شده" size="md" tone="accent" />
          <p className="mt-3 text-xs leading-6 text-muted">
            «تثبیت‌شده» یعنی دست‌کم یک شاهد «تأیید درست با فاصله» ثبت شده باشد و
            بعد از آن پاسخ غلطی نیامده باشد. شواهد از کوییزها و جلسه‌های مرور
            واقعی ساخته می‌شوند؛ با زدن یک کوییز و بعد یک مرور فاصله‌دار، این
            نقشه کامل‌تر می‌شود.
          </p>
        </div>
        {data.totals.practicing === 0 && data.totals.secure === 0 ? (
          <div
            data-testid="mastery-empty"
            className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-dashed border-line-strong bg-surface p-5 shadow-card"
          >
            <p className="max-w-xl text-sm leading-7 text-muted">
              هنوز هیچ شاهدی برای درس‌ها ثبت نشده است. با باز کردن یک درس و زدن
              کوییز آن، اولین شاهد ساخته می‌شود.
            </p>
            <Link
              href="/courses"
              className="inline-flex items-center gap-1.5 rounded-2xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
            >
              شروع درس
              <span aria-hidden="true">←</span>
            </Link>
          </div>
        ) : null}
      </section>

      {data.courses.map((course) => (
        <section key={course.slug} aria-labelledby={`course-${course.slug}`} className="space-y-3">
          <SectionHeader
            id={`course-${course.slug}`}
            title={course.title}
            meta={
              <>
                {fa(course.secureCount)} تثبیت‌شده · {fa(course.practicingCount)} در حال تمرین ·{" "}
                {fa(course.newCount)} بدون شاهد
              </>
            }
          />

          <ul className="grid gap-3 md:grid-cols-2">
            {course.lessons.map((lesson) => {
              const summary = lesson.mastery;
              const label = MASTERY_LABEL[summary.status];
              return (
                <li
                  key={lesson.id}
                  data-testid="mastery-lesson"
                  data-status={summary.status}
                  className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-muted">
                        درس {fa(lesson.order)}
                      </p>
                      <h3 className="mt-1 text-sm font-bold leading-6 text-ink">
                        {lesson.title}
                      </h3>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${statusStyles[summary.status]}`}
                    >
                      {label}
                    </span>
                  </div>

                  <div className="mt-4">
                    <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted">
                      <span>امتیاز تسلط</span>
                      <span className="font-bold tabular-nums text-ink-soft">
                        {fa(summary.score)} از ۱۰۰
                      </span>
                    </div>
                    <ProgressBar
                      value={summary.score}
                      label={`امتیاز تسلط ${lesson.title}`}
                      size="sm"
                      tone={summary.status === "secure" ? "accent" : "brand"}
                    />
                  </div>

                  <dl className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
                    <div className="inline-flex gap-1">
                      <dt>شواهد:</dt>
                      <dd className="font-bold text-ink-soft">{fa(summary.evidenceCount)}</dd>
                    </div>
                    <div className="inline-flex gap-1">
                      <dt>تأیید درست با فاصله:</dt>
                      <dd className="font-bold text-ink-soft">{fa(summary.delayedCorrect)}</dd>
                    </div>
                    {summary.lastEvidenceAt ? (
                      <div className="inline-flex gap-1">
                        <dt>آخرین شاهد:</dt>
                        <dd className="font-bold text-ink-soft">
                          {faDate(summary.lastEvidenceAt)}
                        </dd>
                      </div>
                    ) : null}
                  </dl>

                  <div className="mt-4">
                    <Link
                      href={`/courses/${course.slug}/lessons/${lesson.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-brand-ink transition hover:text-brand"
                    >
                      {summary.status === "new" ? "باز کردن درس" : "تمرین دوباره"}
                      <span aria-hidden="true">←</span>
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
