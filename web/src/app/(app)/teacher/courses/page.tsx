import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/server/auth/guards";
import { listTeacherCourses } from "@/server/services/authoring";
import { STATUS_LABELS, STATUS_TONES } from "@/domain/authoring/course-workflow";

export const metadata: Metadata = { title: "دوره‌های من (معلم)" };

export default async function TeacherCoursesPage() {
  const user = await requireRole("TEACHER", "/teacher/courses");
  const courses = await listTeacherCourses({ id: user.id, role: user.role });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-widest text-brand">پنل معلم</p>
          <h1 className="mt-1 text-2xl font-bold text-ink">دوره‌های من</h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">
            پیش‌نویس بساز، درس و سؤال اضافه کن و برای بازبینی بفرست. دوره فقط بعد از
            تأیید ادمین برای یادگیرنده نمایش داده می‌شود.
          </p>
        </div>
        <Link
          href="/teacher/courses/new"
          className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-on-brand transition hover:bg-brand-strong"
        >
          + دورهٔ جدید
        </Link>
      </header>

      {courses.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-line-strong bg-surface p-8 text-center">
          <p className="text-sm font-semibold text-ink">هنوز دوره‌ای نساخته‌ای.</p>
          <p className="mt-2 text-sm text-muted">
            با «دورهٔ جدید» یک پیش‌نویس بساز؛ سپس درس و سؤال اضافه کن.
          </p>
        </section>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {courses.map((course) => (
            <li
              key={course.id}
              className="flex h-full flex-col rounded-2xl border border-line bg-surface p-5 shadow-card transition hover:border-brand/40 hover:shadow-pop"
            >
              <div className="flex items-start justify-between gap-2">
                <Link
                  href={`/teacher/courses/${course.slug}/edit`}
                  className="min-w-0 text-lg font-bold text-ink transition hover:text-brand-ink"
                >
                  {course.title}
                </Link>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${STATUS_TONES[course.status]}`}
                >
                  {STATUS_LABELS[course.status]}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted" dir="ltr">
                {course.slug}
              </p>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
                <p className="text-xs text-muted">
                  {course.lessons.length} درس
                  {course.reviewNote ? " · یادداشت بازبینی دارد" : ""}
                </p>
                <Link
                  href={`/teacher/courses/${course.slug}/health`}
                  className="rounded-lg border border-line bg-surface-2 px-3 py-1.5 text-[11px] font-semibold text-ink-soft transition hover:border-brand/40 hover:text-brand-ink"
                >
                  سلامت دوره
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
