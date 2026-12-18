import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/server/auth/guards";
import { listTeacherCourses } from "@/server/services/authoring";
import {
  STATUS_LABELS,
  STATUS_TONES,
} from "@/domain/authoring/course-workflow";
import {
  BookIcon,
  ChartIcon,
  LayersIcon,
  SparklesIcon,
} from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";

export const metadata: Metadata = { title: "دوره‌های من (معلم)" };

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

export default async function TeacherCoursesPage() {
  const user = await requireRole("TEACHER", "/teacher/courses");
  const courses = await listTeacherCourses({ id: user.id, role: user.role });

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="پنل معلم"
        icon={LayersIcon}
        title="دوره‌های من"
        description="پیش‌نویس بساز، درس و سؤال اضافه کن و برای بازبینی بفرست. دوره فقط بعد از تأیید ادمین برای یادگیرنده نمایش داده می‌شود."
        actions={
          <Link
            href="/teacher/courses/new"
            className="inline-flex items-center gap-1.5 rounded-2xl bg-brand px-5 py-2.5 text-sm font-black text-on-brand shadow-[0_16px_34px_-18px_color-mix(in_srgb,var(--primary)_90%,transparent)] transition hover:-translate-y-0.5 hover:bg-brand-strong"
          >
            <span aria-hidden="true">+</span>
            دورهٔ جدید
          </Link>
        }
      />

      {courses.length === 0 ? (
        <section className="relative overflow-hidden rounded-[2rem] border border-dashed border-line-strong bg-surface p-8 text-center shadow-card sm:p-10">
          <div
            aria-hidden="true"
            className="dot-grid pointer-events-none absolute inset-0 opacity-25"
          />
          <span className="relative mx-auto grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/25">
            <BookIcon className="size-6" />
          </span>
          <p className="relative mt-4 text-sm font-black text-ink">
            هنوز دوره‌ای نساخته‌ای.
          </p>
          <p className="relative mx-auto mt-2 max-w-md text-sm leading-7 text-muted">
            با «دورهٔ جدید» یک پیش‌نویس بساز؛ سپس درس و سؤال اضافه کن.
          </p>
          <Link
            href="/teacher/courses/new"
            className="relative mt-5 inline-flex items-center gap-2 rounded-2xl bg-brand px-5 py-2.5 text-sm font-black text-on-brand shadow-sm transition hover:bg-brand-strong"
          >
            <SparklesIcon className="size-4" />
            دورهٔ جدید
          </Link>
        </section>
      ) : (
        <section aria-labelledby="teacher-courses-title" className="space-y-4">
          <SectionHeader
            id="teacher-courses-title"
            title="فهرست دوره‌ها"
            meta={`${fa(courses.length)} دوره`}
          />
          <ul className="grid gap-4 sm:grid-cols-2">
            {courses.map((course) => (
              <li
                key={course.id}
                className="group relative flex h-full flex-col overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card transition hover:-translate-y-0.5 hover:border-brand/45 hover:shadow-pop"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 start-0 w-1 bg-gradient-to-b from-brand to-accent opacity-70"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -end-12 -top-16 size-36 rounded-full bg-brand/10 blur-2xl"
                />
                <div className="relative flex items-start justify-between gap-3">
                  <Link
                    href={`/teacher/courses/${course.slug}/edit`}
                    className="min-w-0 text-lg font-black leading-8 text-ink transition group-hover:text-brand-ink"
                  >
                    {course.title}
                  </Link>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ring-current/15 ${STATUS_TONES[course.status]}`}
                  >
                    {STATUS_LABELS[course.status]}
                  </span>
                </div>
                <p
                  className="relative mt-1 rounded-lg bg-surface-2/60 px-2 py-1 text-[11px] text-muted"
                  dir="ltr"
                >
                  {course.slug}
                </p>
                <div className="relative mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
                  <p className="text-xs font-semibold text-muted">
                    {course.lessons.length} درس
                    {course.reviewNote ? " · یادداشت بازبینی دارد" : ""}
                  </p>
                  <Link
                    href={`/teacher/courses/${course.slug}/health`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface-2 px-3 py-1.5 text-[11px] font-bold text-ink-soft transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
                  >
                    <ChartIcon className="size-3.5" />
                    سلامت دوره
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
