import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { XpBar } from "@/components/xp-bar";
import { ProgressBar } from "@/components/progress-bar";
import { CheckIcon } from "@/components/icons";
import { getCourseDetail } from "@/server/db/courses";
import { requireUser } from "@/server/auth/guards";
import { enrollAction } from "@/server/actions/enrollment";
import { RULES } from "@/domain/gamification/rules";

type CoursePageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: CoursePageProps): Promise<Metadata> {
  const { slug } = await params;
  return { title: `دورهٔ ${slug}` };
}

export default async function CoursePage({ params }: CoursePageProps) {
  const { slug } = await params;
  const user = await requireUser(`/courses/${slug}`);
  const course = await getCourseDetail(slug, user.id);

  if (!course) notFound();

  const completedCount = course.lessons.filter((lesson) => lesson.completed).length;
  const coursePercent =
    course.lessons.length === 0
      ? 0
      : Math.round((completedCount / course.lessons.length) * 100);
  const nextLesson =
    course.lessons.find((lesson) => !lesson.completed) ?? course.lessons[0] ?? null;

  return (
    <div className="space-y-8">
      <nav aria-label="مسیر صفحه" className="text-sm text-muted">
        <Link href="/courses" className="transition hover:text-brand-ink">
          دوره‌ها
        </Link>
        <span className="mx-2 text-line-strong">/</span>
        <span className="text-ink-soft">{course.title}</span>
      </nav>

      <header className="relative overflow-hidden rounded-3xl bg-slate-950 p-6 text-slate-100 shadow-2xl ring-1 ring-white/10 sm:p-8">
        <div className="pointer-events-none absolute -end-20 -top-24 size-64 rounded-full bg-indigo-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -start-16 size-64 rounded-full bg-emerald-400/15 blur-3xl" />

        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-slate-200 ring-1 ring-inset ring-white/15">
              دورهٔ طراحی سیستم
            </span>
            <h1 className="mt-3 text-2xl font-black sm:text-3xl">{course.title}</h1>
            <p className="mt-3 text-sm leading-8 text-slate-300">
              {course.description ?? "توضیحی برای این دوره ثبت نشده است."}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-white/10 px-3 py-1 text-slate-200">
                {course.lessons.length} درس
              </span>
              <span className="rounded-full bg-white/10 px-3 py-1 text-slate-200">
                {completedCount} درس کامل‌شده
              </span>
              <span className="rounded-full bg-emerald-400/15 px-3 py-1 font-semibold text-emerald-300">
                {coursePercent}% پیشرفت
              </span>
            </div>

            <div className="mt-4 max-w-sm">
              <ProgressBar
                value={coursePercent}
                label={`پیشرفت دورهٔ ${course.title}`}
                tone="inverse"
                size="md"
              />
            </div>
          </div>

          <div className="w-full max-w-xs rounded-2xl bg-white/5 p-4 ring-1 ring-inset ring-white/10">
            <XpBar xp={user.xp} level={user.level} size="full" inverse />
            {course.lessons.length > 0 && nextLesson ? (
              <Link
                href={`/courses/${course.slug}/lessons/${nextLesson.slug}`}
                className="mt-4 block rounded-xl bg-emerald-400 px-4 py-2.5 text-center text-sm font-bold text-emerald-950 transition hover:bg-emerald-300"
              >
                {completedCount === 0 ? "شروع دوره" : "ادامهٔ یادگیری"}
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      {!course.enrolled ? (
        <form
          action={enrollAction}
          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-warn/40 bg-warn-soft p-5"
        >
          <input type="hidden" name="courseId" value={course.id} />
          <p className="text-sm leading-7 text-warn-ink">
            هنوز در این دوره ثبت‌نام نکرده‌ای. با ثبت‌نام، پیشرفتت در داشبورد ذخیره
            می‌شود.
          </p>
          <button
            type="submit"
            className="rounded-xl bg-warn px-4 py-2 text-sm font-bold text-slate-950 transition hover:opacity-90"
          >
            ثبت‌نام در دوره
          </button>
        </form>
      ) : null}

      {course.lessons.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-line-strong bg-surface p-8 text-center text-sm text-muted">
          این دوره هنوز درسی ندارد.
        </section>
      ) : (
        <ol className="space-y-3">
          {course.lessons.map((lesson, index) => (
            <li key={lesson.id}>
              <Link
                href={`/courses/${course.slug}/lessons/${lesson.slug}`}
                className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 shadow-card transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-pop"
              >
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold ${
                    lesson.completed
                      ? "bg-accent text-on-accent"
                      : "bg-surface-2 text-ink-soft"
                  }`}
                  aria-label={lesson.completed ? "کامل‌شده" : `درس ${index + 1}`}
                >
                  {lesson.completed ? <CheckIcon className="size-4" /> : index + 1}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink group-hover:text-brand-ink">
                    {lesson.title}
                  </span>
                  <span className="mt-1 block text-xs text-muted">
                    {lesson.completed
                      ? "قبلاً کامل کرده‌ای · با بهترکردن نمره XP بگیر"
                      : `تا ${
                          lesson.xpReward +
                          lesson.questionCount * RULES.correctAnswerXp +
                          RULES.perfectBonusXp
                        } XP`}
                  </span>
                </span>

                <span className="shrink-0 rounded-full bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand-ink transition group-hover:bg-brand group-hover:text-on-brand">
                  {lesson.completed ? "مرور" : "شروع"}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
