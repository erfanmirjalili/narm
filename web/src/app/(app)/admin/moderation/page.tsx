import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/server/auth/guards";
import {
  approveCourseAction,
  rejectCourseAction,
  unpublishCourseAction,
} from "@/server/actions/authoring";
import { getModerationQueue, listAuditLog } from "@/server/services/authoring";

export const metadata: Metadata = { title: "صف بازبینی" };

type ModerationPageProps = {
  searchParams: Promise<{ error?: string; ok?: string }>;
};

const OK_MESSAGES: Record<string, string> = {
  approved: "دوره تأیید و برای یادگیرنده منتشر شد.",
  rejected: "دوره با یادداشت به پیش‌نویس معلم برگشت.",
  unpublished: "انتشار دوره لغو شد.",
};

const ACTION_LABELS: Record<string, string> = {
  COURSE_CREATED: "ساخت دوره",
  COURSE_UPDATED: "ویرایش دوره",
  COURSE_SUBMITTED: "ارسال به بازبینی",
  COURSE_APPROVED: "تأیید و انتشار",
  COURSE_REJECTED: "رد با یادداشت",
  COURSE_UNPUBLISHED: "لغو انتشار",
  AI_DRAFT_CREATED: "پیش‌نویس AI",
};

export default async function ModerationPage({ searchParams }: ModerationPageProps) {
  await requireRole("ADMIN", "/admin/moderation");
  const { error, ok } = await searchParams;
  const [{ pending, published }, audit] = await Promise.all([
    getModerationQueue(),
    listAuditLog(20),
  ]);

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs font-semibold tracking-widest text-brand">پنل مدیر</p>
        <h1 className="mt-1 text-2xl font-bold text-ink">صف بازبینی محتوا</h1>
        <p className="mt-2 max-w-3xl text-sm leading-7 text-muted">
          فقط دوره‌های تأییدشده برای یادگیرنده نمایش داده می‌شوند. هر تصمیم با
          شناسهٔ ادمین و زمان در `AuditLog` ثبت می‌شود.
        </p>
      </header>

      {ok && OK_MESSAGES[ok] ? (
        <p role="status" className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent-ink">
          {OK_MESSAGES[ok]}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger-ink">
          {error}
        </p>
      ) : null}

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-ink">در انتظار بازبینی</h2>
          <span className="rounded-full bg-warn-soft px-2.5 py-1 text-[11px] font-semibold text-warn-ink">
            {pending.length} دوره
          </span>
        </div>

        {pending.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line-strong bg-surface p-6 text-sm text-muted">
            صف خالی است. دوره‌های ارسال‌شدهٔ معلم‌ها اینجا نمایش داده می‌شوند.
          </p>
        ) : (
          <ul className="space-y-4">
            {pending.map((course) => (
              <li
                key={course.id}
                data-testid={`pending-${course.slug}`}
                className="rounded-2xl border border-line bg-surface p-5 shadow-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-ink">{course.title}</h3>
                    <p className="mt-1 text-xs text-muted" dir="ltr">
                      {course.slug}
                    </p>
                    <p className="mt-2 text-xs text-muted">
                      نویسنده: {course.author?.name ?? "—"} ({course.author?.email ?? "—"})
                    </p>
                  </div>
                  <Link
                    href={`/courses/${course.slug}`}
                    className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted transition hover:text-ink"
                  >
                    پیش‌نمایش یادگیرنده (۴۰۴)
                  </Link>
                </div>

                <ul className="mt-3 space-y-1 text-xs text-ink-soft">
                  {course.lessons.map((lesson) => (
                    <li key={lesson.id}>
                      • {lesson.title} — {lesson.questions.length} سؤال
                    </li>
                  ))}
                </ul>

                <div className="mt-4 flex flex-wrap items-start gap-3">
                  <form action={approveCourseAction}>
                    <input type="hidden" name="courseId" value={course.id} />
                    <button
                      type="submit"
                      className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition hover:opacity-90"
                    >
                      تأیید و انتشار
                    </button>
                  </form>

                  <form action={rejectCourseAction} className="flex flex-1 flex-wrap items-center gap-2">
                    <input type="hidden" name="courseId" value={course.id} />
                    <input
                      name="note"
                      required
                      minLength={3}
                      maxLength={500}
                      placeholder="یادداشت رد (برای معلم)"
                      className="min-w-48 flex-1 rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-danger focus:ring-2 focus:ring-danger/20"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-danger-soft px-4 py-2 text-sm font-semibold text-danger-ink transition hover:bg-danger hover:text-on-danger"
                    >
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
        <h2 className="text-lg font-bold text-ink">دوره‌های منتشرشده</h2>
        {published.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line-strong bg-surface p-6 text-sm text-muted">
            هنوز دوره‌ای منتشر نشده است.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {published.map((course) => (
              <li
                key={course.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{course.title}</p>
                  <p className="mt-1 truncate text-[11px] text-muted" dir="ltr">
                    {course.slug}
                  </p>
                </div>
                <form action={unpublishCourseAction}>
                  <input type="hidden" name="courseId" value={course.id} />
                  <button
                    type="submit"
                    className="shrink-0 rounded-lg border border-line px-3 py-1.5 text-xs text-muted transition hover:bg-warn-soft hover:text-warn-ink"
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
        <h2 className="text-lg font-bold text-ink">آخرین اقدام‌ها</h2>
        {audit.length === 0 ? (
          <p className="text-sm text-muted">هنوز اقدامی ثبت نشده است.</p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {audit.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
              >
                <span className="font-semibold text-ink-soft">
                  {ACTION_LABELS[entry.action] ?? entry.action}
                </span>
                <span className="text-muted">
                  {entry.actor?.name ?? entry.actor?.email ?? "—"} ·{" "}
                  <span dir="ltr">{entry.targetType}</span>
                </span>
                <time className="text-muted" dir="ltr">
                  {entry.createdAt.toISOString().slice(0, 16).replace("T", " ")}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
