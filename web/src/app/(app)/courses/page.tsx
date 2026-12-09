import type { Metadata } from "next";
import Link from "next/link";
import { listPublishedCourses } from "@/server/db/courses";
import { requireUser } from "@/server/auth/guards";
import { ProgressBar } from "@/components/progress-bar";
import { BookIcon } from "@/components/icons";

export const metadata: Metadata = {
  title: "دوره‌ها",
};

export default async function CoursesPage() {
  const user = await requireUser("/courses");
  const courses = await listPublishedCourses(user.id);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-2">
          <p className="text-xs font-semibold tracking-widest text-brand">مسیر یادگیری</p>
          <h1 className="text-2xl font-bold text-ink sm:text-3xl">
            سلام {user.name ?? "یادگیرنده"} 👋
          </h1>
          <p className="max-w-2xl text-sm leading-7 text-muted">
            یک دوره انتخاب کن، درس‌ها را بخوان، کوییز بده و XP جمع کن. هر درس کوتاه
            است و بعد از هر کوییز بازخورد کامل می‌گیری.
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-card">
          <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand-ink">
            <BookIcon className="size-4" />
          </span>
          <div>
            <p className="text-[11px] text-muted">دوره‌های منتشرشده</p>
            <p className="text-lg font-black leading-tight text-ink">{courses.length}</p>
          </div>
        </div>
      </header>

      {courses.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-line-strong bg-surface p-8 text-center">
          <p className="text-sm font-semibold text-ink">هنوز دوره‌ای منتشر نشده.</p>
          <p className="mt-2 text-sm text-muted">
            اگر معلم هستی، محتوا را از پنل خودت بساز؛ اگر یادگیرنده‌ای، کمی بعد دوباره سر بزن.
          </p>
        </section>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {courses.map((course, index) => {
            const percent =
              course.lessonCount === 0
                ? 0
                : Math.round((course.completedCount / course.lessonCount) * 100);
            const started = course.completedCount > 0;

            return (
              <li key={course.slug} style={{ animationDelay: `${index * 60}ms` }} className="rise-in">
                <Link
                  href={`/courses/${course.slug}`}
                  className="group flex h-full flex-col rounded-2xl border border-line bg-surface p-6 shadow-card transition motion-safe:hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-pop"
                >
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid size-11 place-items-center rounded-xl bg-brand-soft text-brand-ink transition group-hover:bg-brand group-hover:text-on-brand">
                      <BookIcon className="size-5" />
                    </span>
                    <span className="shrink-0 rounded-full bg-surface-2 px-3 py-1 text-xs font-semibold text-ink-soft">
                      {course.lessonCount} درس
                    </span>
                  </div>

                  <h2 className="mt-4 text-lg font-bold text-ink group-hover:text-brand-ink">
                    {course.title}
                  </h2>
                  <p className="mt-2 flex-1 text-sm leading-7 text-muted">
                    {course.description ?? "توضیحی برای این دوره ثبت نشده است."}
                  </p>

                  <div className="mt-5">
                    <div className="flex items-center justify-between text-[11px] text-muted">
                      <span>
                        {started
                          ? `${course.completedCount} از ${course.lessonCount} درس کامل شده`
                          : "شروع‌نشده"}
                      </span>
                      <span className="font-semibold tabular-nums text-ink-soft">{percent}%</span>
                    </div>

                    <ProgressBar
                      value={percent}
                      label={`پیشرفت ${course.title}`}
                      size="md"
                      className="mt-1.5"
                    />

                    <span
                      className={`mt-4 inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                        started
                          ? "bg-accent-soft text-accent-ink group-hover:bg-accent group-hover:text-on-brand"
                          : "bg-brand-soft text-brand-ink group-hover:bg-brand group-hover:text-on-brand"
                      }`}
                    >
                      {started ? "ادامهٔ یادگیری" : "مشاهدهٔ دوره"}
                      <span aria-hidden>←</span>
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
