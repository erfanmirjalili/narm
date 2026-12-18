import type { Metadata } from "next";
import Link from "next/link";
import { listPublishedCourses } from "@/server/db/courses";
import { requireUser } from "@/server/auth/guards";
import { ProgressBar } from "@/components/progress-bar";
import { BookIcon, CheckIcon, SparklesIcon } from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "دوره‌ها",
};

function faNumber(value: number): string {
  return value.toLocaleString("fa-IR");
}

export default async function CoursesPage() {
  const user = await requireUser("/courses");
  const courses = await listPublishedCourses(user.id);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="مسیر یادگیری"
        icon={BookIcon}
        title={`سلام ${user.name ?? "یادگیرنده"} 👋`}
        description="یک دوره انتخاب کن، درس‌ها را بخوان، کوییز بده و XP جمع کن. هر درس کوتاه است و بعد از هر کوییز بازخورد کامل می‌گیری."
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/25 bg-brand-soft px-3.5 py-1.5 text-xs font-bold text-brand-ink">
            <BookIcon className="size-3.5" />
            {faNumber(courses.length)} دورهٔ منتشرشده
          </span>
        }
      />

      {courses.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-line-strong bg-surface p-10 text-center shadow-card">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand-ink">
            <BookIcon className="size-6" />
          </span>
          <p className="mt-4 text-sm font-bold text-ink">هنوز دوره‌ای منتشر نشده.</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted">
            اگر معلم هستی، محتوا را از پنل خودت بساز؛ اگر یادگیرنده‌ای، کمی بعد دوباره سر بزن.
          </p>
        </section>
      ) : (
        <section aria-labelledby="course-list-title" className="space-y-4">
          <SectionHeader
            id="course-list-title"
            title="دوره‌های در دسترس"
            meta={`${faNumber(courses.length)} مسیر فعال`}
          />
          <ul className="grid gap-5 lg:grid-cols-2">
            {courses.map((course, index) => {
              const percent =
                course.lessonCount === 0
                  ? 0
                  : Math.round((course.completedCount / course.lessonCount) * 100);
              const started = course.completedCount > 0;
              const done = course.lessonCount > 0 && percent === 100;

              return (
                <li
                  key={course.slug}
                  style={{ animationDelay: `${index * 70}ms` }}
                  className="rise-in h-full"
                >
                  <Link
                    href={`/courses/${course.slug}`}
                    className="group relative flex h-full flex-col overflow-hidden rounded-[2rem] border border-line bg-surface shadow-card transition motion-safe:hover:-translate-y-1 hover:border-brand/45 hover:shadow-pop"
                  >
                    <div
                      aria-hidden="true"
                      className="relative h-24 overflow-hidden bg-gradient-to-bl from-brand/35 via-surface-2 to-surface-2"
                    >
                      <div className="arcade-grid absolute inset-0 opacity-30" />
                      <div className="absolute -end-8 -top-12 size-36 rounded-full bg-brand/25 blur-2xl" />
                      <span className="absolute -bottom-3 start-2 text-[5.5rem] font-black leading-none text-ink/5">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div className="relative flex h-full items-center justify-between gap-3 px-5">
                        <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand shadow-[0_12px_30px_-12px_color-mix(in_srgb,var(--primary)_80%,transparent)] transition motion-safe:group-hover:-rotate-3 group-hover:scale-105">
                          <BookIcon className="size-6" />
                        </span>
                        <span
                          className={`rounded-full px-3 py-1 text-[11px] font-bold ring-1 ring-inset ${
                            done
                              ? "bg-accent-soft text-accent-ink ring-accent/30"
                              : started
                                ? "bg-warn-soft text-warn-ink ring-warn/30"
                                : "bg-surface text-muted ring-line"
                          }`}
                        >
                          {done
                            ? "تمام شد ✓"
                            : started
                              ? "در حال یادگیری"
                              : "تازه · شروع‌نشده"}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col p-5 sm:p-6">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-black leading-8 text-ink transition group-hover:text-brand-ink">
                          {course.title}
                        </h2>
                        <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-ink-soft ring-1 ring-inset ring-line">
                          {faNumber(course.lessonCount)} درس
                        </span>
                      </div>
                      <p className="mt-2 line-clamp-2 min-h-12 text-sm leading-7 text-muted">
                        {course.description ?? "توضیحی برای این دوره ثبت نشده است."}
                      </p>

                      <div className="mt-5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-muted">
                            {started
                              ? `${faNumber(course.completedCount)} از ${faNumber(course.lessonCount)} درس کامل شده`
                              : "هنوز درسی را شروع نکرده‌ای"}
                          </span>
                          <span className="font-black tabular-nums text-ink">{faNumber(percent)}٪</span>
                        </div>
                        <ProgressBar
                          value={percent}
                          label={`پیشرفت ${course.title}`}
                          size="md"
                          tone={done ? "accent" : "brand"}
                          className="mt-2"
                        />
                      </div>

                      <div className="mt-5 flex items-center justify-between gap-3 border-t border-line/80 pt-4">
                        <span className="text-[11px] font-medium text-muted">
                          {started ? "از همان‌جا که بودی ادامه بده" : "با اولین درس شروع کن"}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                            started
                              ? "bg-accent-soft text-accent-ink group-hover:bg-accent group-hover:text-on-accent"
                              : "bg-brand text-on-brand group-hover:bg-brand-strong"
                          }`}
                        >
                          {started ? (
                            done ? (
                              <>
                                <CheckIcon className="size-3.5" />
                                مرور دوره
                              </>
                            ) : (
                              "ادامهٔ یادگیری"
                            )
                          ) : (
                            <>
                              <SparklesIcon className="size-3.5" />
                              مشاهدهٔ دوره
                            </>
                          )}
                          <span aria-hidden="true">←</span>
                        </span>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
