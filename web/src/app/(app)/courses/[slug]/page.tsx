import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { XpBar } from "@/components/xp-bar";
import { ProgressBar } from "@/components/progress-bar";
import { XpAmount } from "@/components/xp-amount";
import { BookIcon, CheckIcon, LockIcon, TargetIcon } from "@/components/icons";
import { ArchitectureMotif } from "@/components/architecture-motif";
import { SectionHeader } from "@/components/ui";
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

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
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
      <nav aria-label="مسیر صفحه" className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <Link href="/courses" className="transition hover:text-brand-ink">
          دوره‌ها
        </Link>
        <span className="text-line-strong">/</span>
        <span className="text-ink-soft">{course.title}</span>
      </nav>

      <header className="relative isolate overflow-hidden rounded-[2rem] bg-inverse-bg p-6 text-inverse-text shadow-2xl ring-1 ring-inverse-border sm:p-8">
        <div aria-hidden="true" className="arcade-grid pointer-events-none absolute inset-0 opacity-45" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-20 -top-24 size-72 rounded-full bg-inverse-glow-primary blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -start-16 size-72 rounded-full bg-inverse-glow-success blur-3xl"
        />
        <ArchitectureMotif
          variant="stack"
          className="pointer-events-none absolute -end-8 -top-6 hidden h-[125%] w-auto text-inverse-brand/20 sm:block"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-inverse-brand/70 to-transparent"
        />

        <div className="relative flex flex-wrap items-start justify-between gap-7">
          <div className="min-w-0 max-w-2xl flex-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-inverse-surface-strong px-3 py-1 text-[11px] font-bold text-inverse-brand ring-1 ring-inset ring-inverse-border">
              <TargetIcon className="size-3.5" />
              مسیر طراحی سیستم
            </span>
            <h1 className="mt-3 text-2xl font-bold leading-snug sm:text-4xl">{course.title}</h1>
            <p className="mt-3 max-w-xl text-sm leading-8 text-inverse-text-soft">
              {course.description ?? "توضیحی برای این دوره ثبت نشده است."}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="rounded-full bg-inverse-surface-strong px-3 py-1 text-inverse-text-soft">
                {fa(course.lessons.length)} درس
              </span>
              <span className="rounded-full bg-inverse-surface-strong px-3 py-1 text-inverse-text-soft">
                {fa(completedCount)} درس کامل‌شده
              </span>
              <span className="rounded-full bg-inverse-success-soft px-3 py-1 text-inverse-success">
                {fa(coursePercent)}٪ پیشرفت
              </span>
            </div>

            <div className="mt-5 max-w-md">
              <ProgressBar
                value={coursePercent}
                label={`پیشرفت دورهٔ ${course.title}`}
                tone="inverse"
                size="md"
              />
            </div>
          </div>

          <div className="relative w-full max-w-xs overflow-hidden rounded-3xl bg-inverse-surface p-4 ring-1 ring-inset ring-inverse-border backdrop-blur">
            <div
              aria-hidden="true"
              className="dot-grid pointer-events-none absolute inset-0 opacity-20"
            />
            <div className="relative flex items-center gap-2 text-[11px] font-bold text-inverse-muted">
              <span className="grid size-7 place-items-center rounded-lg bg-inverse-brand/20 text-inverse-brand">
                <BookIcon className="size-3.5" />
              </span>
              وضعیت یادگیرنده
            </div>
            <div className="relative mt-3">
              <XpBar xp={user.xp} level={user.level} size="full" inverse />
            </div>
            {course.lessons.length > 0 && nextLesson ? (
              <>
                <Link
                  href={`/courses/${course.slug}/lessons/${nextLesson.slug}`}
                  className="relative mt-4 flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3 text-center text-sm font-bold text-on-accent shadow-[0_14px_34px_-16px_color-mix(in_srgb,var(--success)_85%,transparent)] transition hover:brightness-105"
                >
                  {completedCount === 0 ? "شروع دوره" : "ادامهٔ یادگیری"}
                  <span aria-hidden="true">←</span>
                </Link>
                <p className="relative mt-2 truncate text-center text-[10px] text-inverse-muted">
                  درس بعدی: {nextLesson.title}
                </p>
              </>
            ) : null}
          </div>
        </div>
      </header>

      {!course.enrolled ? (
        <form
          action={enrollAction}
          className="relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-3xl border border-warn/40 bg-warn-soft p-5"
        >
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-warn/15 text-warn-ink">
              <TargetIcon className="size-5" />
            </span>
            <p className="text-sm font-medium leading-7 text-warn-ink">
              هنوز در این دوره ثبت‌نام نکرده‌ای. با ثبت‌نام، پیشرفتت در داشبورد ذخیره
              می‌شود.
            </p>
          </div>
          <input type="hidden" name="courseId" value={course.id} />
          <button
            type="submit"
            className="rounded-2xl bg-warn px-5 py-2.5 text-sm font-bold text-on-warning shadow-sm transition hover:brightness-105"
          >
            ثبت‌نام در دوره
          </button>
        </form>
      ) : null}

      <section aria-labelledby="course-path-title" className="space-y-4">
        <SectionHeader
          id="course-path-title"
          title="نقشهٔ درس‌ها"
          meta={`${fa(completedCount)} از ${fa(course.lessons.length)} ایستگاه کامل شده`}
        />

        {course.lessons.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line-strong bg-surface p-10 text-center text-sm text-muted">
            این دوره هنوز درسی ندارد.
          </div>
        ) : (
          <ol className="relative space-y-3 before:absolute before:bottom-8 before:start-[2.2rem] before:top-8 before:hidden before:w-px before:bg-gradient-to-b before:from-brand/60 before:via-line-strong before:to-line sm:before:block">
            {course.lessons.map((lesson, index) => {
              const isCurrent = lesson.id === currentLessonId;
              const isFuture = !lesson.completed && !isCurrent;

              return (
                <li key={lesson.id} className="relative">
                  <Link
                    href={`/courses/${course.slug}/lessons/${lesson.slug}`}
                    className={`group flex items-center gap-4 rounded-3xl border p-4 transition sm:p-5 ${
 isCurrent
 ? "border-brand/60 bg-gradient-to-l from-brand-soft/80 via-surface to-surface shadow-card motion-safe:hover:-translate-y-0.5 hover:border-brand hover:shadow-pop"
 : isFuture
 ? "border-line bg-surface-2/50 hover:border-line-strong hover:bg-surface-2"
 : "border-line bg-surface/80 hover:border-accent/50 hover:bg-surface hover:shadow-card"
 }`}
                  >
                    <span
                      className={`relative z-10 grid size-11 shrink-0 place-items-center rounded-2xl text-sm font-bold shadow-sm ${
 isCurrent
 ? "bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand ring-4 ring-brand/15"
 : lesson.completed
 ? "bg-accent-soft text-accent-ink ring-2 ring-accent/35"
 : "bg-surface text-muted ring-1 ring-inset ring-line-strong"
 }`}
                      aria-label={
                        lesson.completed
                          ? "کامل‌شده"
                          : isCurrent
                            ? "درس جاری"
                            : `درس ${index + 1}`
                      }
                    >
                      {lesson.completed ? <CheckIcon className="size-5" /> : fa(index + 1)}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span
                          className={`font-bold leading-7 ${
 isCurrent
 ? "text-ink"
 : lesson.completed
 ? "text-ink-soft"
 : "text-muted"
 }`}
                        >
                          {lesson.title}
                        </span>
                        {isCurrent ? (
                          <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-bold text-brand-ink ring-1 ring-inset ring-brand/25">
                            ایستگاه فعلی
                          </span>
                        ) : null}
                      </span>
                      <span className="mt-1 block text-xs leading-6 text-muted">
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
                      <span className="shrink-0 rounded-xl border border-line bg-surface-2 px-3.5 py-2 text-xs font-bold text-ink-soft transition group-hover:border-accent/40 group-hover:bg-accent-soft group-hover:text-accent-ink">
                        مرور
                      </span>
                    ) : isCurrent ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-brand px-3.5 py-2 text-xs font-bold text-on-brand shadow-sm transition group-hover:bg-brand-strong">
                        شروع
                        <span aria-hidden="true">←</span>
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-xl bg-surface-2 p-2 text-muted" title="درس آینده">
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
      </section>
    </div>
  );
}
