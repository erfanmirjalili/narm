import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/server/auth/guards";
import {
  approveCourseAction,
  rejectCourseAction,
  unpublishCourseAction,
} from "@/server/actions/authoring";
import { resolveContentReportAction } from "@/server/actions/content";
import { getModerationQueue, listAuditLog } from "@/server/services/authoring";
import { listOpenReportsForAdmin } from "@/server/services/content";
import {
  BookIcon,
  CheckIcon,
  ClockIcon,
  FlagIcon,
  LayersIcon,
  XIcon,
} from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";
import { formatFaDateTime, formatFaNumber } from "@/domain/format";
import {
  REPORT_REASON_LABELS,
  REPORT_TARGET_LABELS,
} from "@/domain/validation/content";

export const metadata: Metadata = { title: "صف بازبینی" };

type ModerationPageProps = {
  searchParams: Promise<{ error?: string; ok?: string }>;
};

const OK_MESSAGES: Record<string, string> = {
  approved: "دوره تأیید و برای یادگیرنده منتشر شد.",
  rejected: "دوره با یادداشت به پیش‌نویس معلم برگشت.",
  unpublished: "انتشار دوره لغو شد.",
  report_resolved: "گزارش بررسی و به‌عنوان رسیدگی‌شده بسته شد.",
  report_dismissed: "گزارش بررسی و رد شد.",
};

const ACTION_LABELS: Record<string, string> = {
  COURSE_CREATED: "ساخت دوره",
  COURSE_UPDATED: "ویرایش دوره",
  COURSE_SUBMITTED: "ارسال به بازبینی",
  COURSE_APPROVED: "تأیید و انتشار",
  COURSE_REJECTED: "رد با یادداشت",
  COURSE_UNPUBLISHED: "لغو انتشار",
  AI_DRAFT_CREATED: "پیش‌نویس AI",
  CONTENT_REPORT_RESOLVED: "رسیدگی به گزارش محتوا",
  CONTENT_REPORT_DISMISSED: "رد گزارش محتوا",
};

export default async function ModerationPage({ searchParams }: ModerationPageProps) {
  const user = await requireRole("ADMIN", "/admin/moderation");
  const { error, ok } = await searchParams;
  const [{ pending, published }, audit, openReports] = await Promise.all([
    getModerationQueue(),
    listAuditLog(20),
    listOpenReportsForAdmin({ id: user.id, role: user.role }),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="پنل مدیر"
        icon={LayersIcon}
        title="صف بازبینی محتوا"
        description="فقط دوره‌های تأییدشده برای یادگیرنده نمایش داده می‌شوند. هر تصمیم با شناسهٔ ادمین و زمان در AuditLog ثبت می‌شود."
      />

      {ok && OK_MESSAGES[ok] ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-accent/25 bg-accent-soft px-4 py-3 text-sm font-semibold text-accent-ink"
        >
          <CheckIcon className="size-4 shrink-0" />
          {OK_MESSAGES[ok]}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium text-danger-ink"
        >
          {error}
        </p>
      ) : null}

      <section
        data-testid="open-content-reports"
        className="space-y-4"
        aria-labelledby="open-reports-title"
      >
        <SectionHeader
          id="open-reports-title"
          title="گزارش‌های محتوای در انتظار"
          icon={FlagIcon}
          meta={
            <span className="rounded-full border border-danger/25 bg-danger-soft px-2.5 py-1 text-[11px] font-bold text-danger-ink">
              {formatFaNumber(openReports.length)} گزارش
            </span>
          }
        />

        {openReports.length === 0 ? (
          <div className="rounded-[2rem] border border-dashed border-line-strong bg-surface p-8 text-center shadow-card">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent-ink">
              <CheckIcon className="size-5" />
            </span>
            <p className="mt-3 text-sm font-semibold text-muted">
              گزارشی در انتظار بررسی نیست. گزارش‌های یادگیرندگان دربارهٔ دوره‌ها
              و درس‌ها اینجا نمایش داده می‌شوند.
            </p>
          </div>
        ) : (
          <ul className="space-y-4">
            {openReports.map((report) => {
              const targetTitle =
                report.targetType === "COURSE"
                  ? report.course.title
                  : (report.lesson?.title ?? "درس حذف‌شده");
              const targetHref =
                report.targetType === "LESSON" && report.lesson
                  ? `/courses/${report.course.slug}/lessons/${report.lesson.slug}`
                  : `/courses/${report.course.slug}`;

              return (
                <li
                  key={report.id}
                  data-testid={`content-report-${report.id}`}
                  className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6"
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 start-0 w-1 bg-gradient-to-b from-danger via-warn to-brand"
                  />
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="inline-flex items-center gap-1.5 rounded-full border border-danger/25 bg-danger-soft px-2.5 py-1 text-[11px] font-bold text-danger-ink">
                        <FlagIcon className="size-3.5" />
                        {REPORT_TARGET_LABELS[report.targetType]} ·{" "}
                        {REPORT_REASON_LABELS[report.reason]}
                      </p>
                      <h3 className="mt-2 text-base font-bold text-ink">
                        {targetTitle}
                      </h3>
                      <p className="mt-1 text-xs text-muted">
                        گزارش‌دهنده: {report.reporter.name ?? "—"} (
                        {report.reporter.email}) ·{" "}
                        <time dateTime={report.createdAt.toISOString()}>
                          {formatFaDateTime(report.createdAt)}
                        </time>
                      </p>
                    </div>
                    <Link
                      href={targetHref}
                      className="rounded-xl border border-line bg-surface-2/60 px-3 py-1.5 text-xs font-semibold text-muted transition hover:border-brand/35 hover:bg-brand-soft hover:text-brand-ink"
                    >
                      دیدن محتوا (۴۰۴)
                    </Link>
                  </div>

                  {report.note ? (
                    <p className="mt-3 rounded-2xl bg-surface-2/50 p-3.5 text-xs leading-6 text-ink-soft">
                      «{report.note}»
                    </p>
                  ) : null}

                  <form
                    action={resolveContentReportAction}
                    data-testid={`report-resolution-form-${report.id}`}
                    className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4"
                  >
                    <input type="hidden" name="reportId" value={report.id} />
                    <input
                      name="note"
                      aria-label="یادداشت رسیدگی (اختیاری)"
                      maxLength={500}
                      placeholder="یادداشت رسیدگی (اختیاری)"
                      className="min-w-48 flex-1 rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15"
                    />
                    <button
                      type="submit"
                      name="status"
                      value="RESOLVED"
                      data-testid={`report-resolve-${report.id}`}
                      className="inline-flex items-center gap-1.5 rounded-2xl bg-accent px-4 py-2.5 text-sm font-bold text-on-accent shadow-sm transition hover:brightness-105"
                    >
                      <CheckIcon className="size-4" />
                      رسیدگی شد
                    </button>
                    <button
                      type="submit"
                      name="status"
                      value="DISMISSED"
                      data-testid={`report-dismiss-${report.id}`}
                      className="inline-flex items-center gap-1.5 rounded-2xl bg-danger-soft px-4 py-2.5 text-sm font-bold text-danger-ink ring-1 ring-inset ring-danger/25 transition hover:bg-danger hover:text-on-danger"
                    >
                      <XIcon className="size-3.5" />
                      رد گزارش
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <SectionHeader
          id="pending-review-title"
          title="در انتظار بازبینی"
          icon={ClockIcon}
          meta={
            <span className="rounded-full border border-warn/25 bg-warn-soft px-2.5 py-1 text-[11px] font-bold text-warn-ink">
              {pending.length} دوره
            </span>
          }
        />

        {pending.length === 0 ? (
          <div className="rounded-[2rem] border border-dashed border-line-strong bg-surface p-8 text-center shadow-card">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-warn-soft text-warn-ink">
              <CheckIcon className="size-5" />
            </span>
            <p className="mt-3 text-sm font-semibold text-muted">
              صف خالی است. دوره‌های ارسال‌شدهٔ معلم‌ها اینجا نمایش داده می‌شوند.
            </p>
          </div>
        ) : (
          <ul className="space-y-4">
            {pending.map((course) => (
              <li
                key={course.id}
                data-testid={`pending-${course.slug}`}
                className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 start-0 w-1 bg-gradient-to-b from-warn to-brand"
                />
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-ink">
                      {course.title}
                    </h3>
                    <p
                      className="mt-1 inline-block rounded-lg bg-surface-2/70 px-2 py-0.5 text-[11px] text-muted"
                      dir="ltr"
                    >
                      {course.slug}
                    </p>
                    <p className="mt-2 text-xs text-muted">
                      نویسنده: {course.author?.name ?? "—"} (
                      {course.author?.email ?? "—"})
                    </p>
                  </div>
                  <Link
                    href={`/courses/${course.slug}`}
                    className="rounded-xl border border-line bg-surface-2/60 px-3 py-1.5 text-xs font-semibold text-muted transition hover:border-brand/35 hover:bg-brand-soft hover:text-brand-ink"
                  >
                    پیش‌نمایش یادگیرنده (۴۰۴)
                  </Link>
                </div>

                <ul className="mt-4 grid gap-1.5 rounded-2xl bg-surface-2/45 p-3.5 text-xs leading-6 text-ink-soft sm:grid-cols-2">
                  {course.lessons.map((lesson) => (
                    <li key={lesson.id} className="flex items-start gap-1.5">
                      <BookIcon className="mt-0.5 size-3.5 shrink-0 text-brand" />
                      <span>
                        {lesson.title} — {lesson.questions.length} سؤال
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex flex-wrap items-start gap-3 border-t border-line pt-4">
                  <form action={approveCourseAction}>
                    <input type="hidden" name="courseId" value={course.id} />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-2xl bg-accent px-4 py-2.5 text-sm font-bold text-on-accent shadow-sm transition hover:brightness-105"
                    >
                      <CheckIcon className="size-4" />
                      تأیید و انتشار
                    </button>
                  </form>

                  <form
                    action={rejectCourseAction}
                    className="flex flex-1 flex-wrap items-center gap-2"
                  >
                    <input type="hidden" name="courseId" value={course.id} />
                    <input
                      name="note"
                      required
                      minLength={3}
                      maxLength={500}
                      placeholder="یادداشت رد (برای معلم)"
                      className="min-w-48 flex-1 rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-muted focus:border-danger focus:bg-surface focus:ring-4 focus:ring-danger/15"
                    />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-2xl bg-danger-soft px-4 py-2.5 text-sm font-bold text-danger-ink ring-1 ring-inset ring-danger/25 transition hover:bg-danger hover:text-on-danger"
                    >
                      <XIcon className="size-3.5" />
                      رد با یادداشت
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <SectionHeader id="published-title" title="دوره‌های منتشرشده" />
        {published.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-line-strong bg-surface p-6 text-sm text-muted shadow-card">
            هنوز دوره‌ای منتشر نشده است.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {published.map((course) => (
              <li
                key={course.id}
                className="flex items-center justify-between gap-3 rounded-3xl border border-line bg-surface p-4 shadow-card transition hover:border-accent/35"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent-ink ring-1 ring-inset ring-accent/25">
                    <BookIcon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">
                      {course.title}
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-muted" dir="ltr">
                      {course.slug}
                    </p>
                  </div>
                </div>
                <form action={unpublishCourseAction}>
                  <input type="hidden" name="courseId" value={course.id} />
                  <button
                    type="submit"
                    className="shrink-0 rounded-xl border border-line bg-surface-2/50 px-3 py-1.5 text-xs font-semibold text-muted transition hover:border-warn/35 hover:bg-warn-soft hover:text-warn-ink"
                  >
                    لغو انتشار
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <SectionHeader id="audit-title" title="آخرین اقدام‌ها" icon={ClockIcon} />
        {audit.length === 0 ? (
          <p className="text-sm text-muted">هنوز اقدامی ثبت نشده است.</p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-[2rem] border border-line bg-surface shadow-card">
            {audit.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs transition hover:bg-surface-2/40"
              >
                <span className="rounded-full bg-brand-soft px-2.5 py-1 font-bold text-brand-ink">
                  {ACTION_LABELS[entry.action] ?? entry.action}
                </span>
                <span className="text-muted">
                  {entry.actor?.name ?? entry.actor?.email ?? "—"} ·{" "}
                  <span dir="ltr">{entry.targetType}</span>
                </span>
                <time
                  className="text-muted"
                  dateTime={entry.createdAt.toISOString()}
                >
                  {formatFaDateTime(entry.createdAt)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
