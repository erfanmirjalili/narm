import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { XpBar } from "@/components/xp-bar";
import { ProgressBar } from "@/components/progress-bar";
import { XpAmount } from "@/components/xp-amount";
import { CheckIcon, LockIcon } from "@/components/icons";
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
  const currentLessonId =
    course.lessons.find((lesson) => !lesson.completed)?.id ?? null;

  return (
    <div className="space-y-8">
      <nav aria-label="مسیر صفحه" className="text-sm text-muted">
        <Link href="/courses" className="transition hover:text-brand-ink">
          دوره‌ها
        </Link>
        <span className="mx-2 text-line-strong">/</span>
        <span className="text-ink-soft">{course.title}</span>
      </nav>

      <header className="relative overflow-hidden rounded-3xl bg-inverse-bg p-6 text-inverse-text shadow-2xl ring-1 ring-inverse-border sm:p-8">
        <div className="pointer-events-none absolute -end-20 -top-24 size-64 rounded-full bg-inverse-glow-primary blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 -start-16 size-64 rounded-full bg-inverse-glow-success blur-3xl" />

        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <span className="rounded-full bg-inverse-surface-strong px-3 py-1 text-[11px] font-semibold text-inverse-text-soft ring-1 ring-inset ring-inverse-border">
              دورهٔ طراحی سیستم
            </span>
            <h1 className="mt-3 text-2xl font-black sm:text-3xl">{course.title}</h1>
            <p className="mt-3 text-sm leading-8 text-inverse-text-soft">
              {course.description ?? "توضیحی برای این دوره ثبت نشده است."}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-inverse-surface-strong px-3 py-1 text-inverse-text-soft">
                {course.lessons.length} درس
              </span>
              <span className="rounded-full bg-inverse-surface-strong px-3 py-1 text-inverse-text-soft">
                {completedCount} درس کامل‌شده
              </span>
              <span className="rounded-full bg-inverse-success-soft px-3 py-1 font-semibold text-inverse-success">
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

          <div className="w-full max-w-xs rounded-2xl bg-inverse-surface p-4 ring-1 ring-inset ring-inverse-border">
            <XpBar xp={user.xp} level={user.level} size="full" inverse />
            {course.lessons.length > 0 && nextLesson ? (
              <Link
                href={`/courses/${course.slug}/lessons/${nextLesson.slug}`}
                className="mt-4 block rounded-xl bg-accent px-4 py-2.5 text-center text-sm font-bold text-on-accent transition hover:bg-accent/90"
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
            className="rounded-xl bg-warn px-4 py-2 text-sm font-bold text-on-warning transition hover:opacity-90"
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
          {course.lessons.map((lesson, index) => {
            const isCurrent = lesson.id === currentLessonId;
            const isFuture = !lesson.completed && !isCurrent;

            return (
              <li key={lesson.id}>
                <Link
                  href={`/courses/${course.slug}/lessons/${lesson.slug}`}
                  className={`group flex items-center gap-4 rounded-2xl border p-5 transition ${
                    isCurrent
                      ? "border-brand bg-surface-2 shadow-card motion-safe:hover:-translate-y-0.5 hover:border-brand-strong hover:shadow-pop"
                      : isFuture
                        ? "border-line bg-surface-2/50 hover:border-line-strong hover:bg-surface-2"
                        : "border-line bg-surface/60 hover:border-line-strong hover:bg-surface-2/60"
                  }`}
                >
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold ${
                      isCurrent
                        ? "bg-brand text-on-brand"
                        : lesson.completed
                          ? "bg-accent-soft text-accent-ink"
                          : "bg-surface text-muted ring-1 ring-inset ring-line"
                    }`}
                    aria-label={
                      lesson.completed
                        ? "کامل‌شده"
                        : isCurrent
                          ? "درس جاری"
                          : `درس ${index + 1}`
                    }
                  >
                    {lesson.completed ? <CheckIcon className="size-4" /> : index + 1}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span
                      className={`block font-semibold ${
                        isCurrent
                          ? "text-ink"
                          : lesson.completed
                            ? "text-ink-soft"
                            : "text-muted"
                      }`}
                    >
                      {lesson.title}
                    </span>
                    <span className="mt-1 block text-xs text-muted">
                      {lesson.completed ? (
                        "قبلاً کامل کرده‌ای · با بهترکردن نمره XP بگیر"
                      ) : (
                        <span className="inline-flex flex-wrap items-center gap-1">
                          {isCurrent ? "درس جاری ·" : null}
                          تا{" "}
                          <XpAmount
                            amount={
                              lesson.xpReward +
                              lesson.questionCount * RULES.correctAnswerXp +
                              RULES.perfectBonusXp
                            }
                          />
                        </span>
                      )}
                    </span>
                  </span>

                  {lesson.completed ? (
                    <span className="shrink-0 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-xs font-semibold text-ink-soft transition group-hover:border-line-strong group-hover:text-ink">
                      مرور
                    </span>
                  ) : isCurrent ? (
                    <span className="shrink-0 rounded-full bg-brand px-3 py-1.5 text-xs font-semibold text-on-brand transition group-hover:bg-brand-strong">
                      شروع
                    </span>
                  ) : (
                    <span className="shrink-0 text-muted" title="درس آینده">
                      <LockIcon className="size-4" />
                      <span className="sr-only">درس آینده</span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
