import type { Metadata } from "next";
import Link from "next/link";
import { listPublishedCourses } from "@/server/db/courses";
import { requireUser } from "@/server/auth/guards";
import { ProgressBar } from "@/components/progress-bar";
import { BookIcon, CheckIcon, SparklesIcon, TargetIcon } from "@/components/icons";
import { CourseCover } from "@/components/course-cover";
import { ContentSearchForm } from "@/components/content-search-form";
import { RatingBadge } from "@/components/course-rating";
import { PageHeader, SectionHeader } from "@/components/ui";
import { isFeatureEnabled } from "@/lib/features";

export const metadata: Metadata = {
  title: "دوره‌ها",
};

function faNumber(value: number): string {
  return value.toLocaleString("fa-IR");
}

export default async function CoursesPage() {
  const user = await requireUser("/courses");
  const courses = await listPublishedCourses(user.id);
  const arenaEnabled = isFeatureEnabled("arena");
  const firstCourse = courses[0] ?? null;
  // First-run onboarding: shown only until the learner finishes any lesson.
  // It is not dismissible state; completing a lesson removes it naturally.
  const isNewLearner =
    firstCourse !== null && courses.every((course) => course.completedCount === 0);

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

      <section
        aria-label="جست‌وجوی محتوا"
        className="relative overflow-hidden rounded-3xl border border-line bg-gradient-to-bl from-brand-soft/60 via-surface to-surface p-4 shadow-soft sm:p-5"
      >
        <div
          aria-hidden="true"
          className="dot-grid pointer-events-none absolute inset-0 opacity-20"
        />
        <div className="relative">
          <p className="mb-2.5 text-xs font-bold text-brand-ink">
            دنبال درس یا مفهوم خاصی هستی؟
          </p>
          <ContentSearchForm />
        </div>
      </section>

      {isNewLearner && firstCourse ? (
        <section
          aria-labelledby="first-steps-title"
          data-testid="first-steps"
          className="relative isolate overflow-hidden rounded-[2rem] border border-brand/30 bg-gradient-to-bl from-brand-soft/70 via-surface to-surface p-5 shadow-card sm:p-6"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-16 -top-20 size-52 rounded-full bg-brand/15 blur-3xl"
          />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-1.5 rounded-full border border-brand/25 bg-surface/80 px-3 py-1 text-[11px] font-bold text-brand-ink">
                <SparklesIcon className="size-3.5" />
                شروع سریع
              </p>
              <h2
                id="first-steps-title"
                className="mt-2.5 text-lg font-bold text-ink sm:text-xl"
              >
                سه قدم تا اولین XP
              </h2>
              <p className="mt-1.5 text-sm leading-7 text-muted">
                هیچ درسی قفل نیست و لازم نیست همه‌چیز را از قبل بدانی؛ فقط قدم اول را
                بردار.
              </p>
            </div>
            <Link
              href={`/courses/${firstCourse.slug}`}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-2xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
            >
              شروع اولین دوره
              <span aria-hidden="true">←</span>
            </Link>
          </div>

          <ol className="relative mt-5 grid gap-3 md:grid-cols-3">
            {[
              {
                title: "یک درس کوتاه بخوان",
                text: "درس‌ها کوتاه‌اند و فقط مفهوم‌های اصلی طراحی سیستم را می‌گویند.",
                href: `/courses/${firstCourse.slug}`,
                action: "رفتن به دوره",
              },
              {
                title: "کوییز بده و بازخورد بگیر",
                text: "هر سؤال را جداگانه می‌بینی؛ بعد از هر پاسخ درست و توضیحش را می‌گیری.",
                href: `/courses/${firstCourse.slug}`,
                action: "دیدن درس‌ها",
              },
              ...(arenaEnabled
                ? [
                    {
                      title: "بدون حساب هم آرنا هست",
                      text: "اگر می‌خواهی اول یک بحران واقعی را امتحان کنی، آرنا بدون ثبت‌نام است.",
                      href: "/arena",
                      action: "ورود به آرنا",
                    },
                  ]
                : [
                    {
                      title: "تعیین سطح اختیاری",
                      text: "با چند سؤال کوتاه نقطهٔ شروع مناسب را پیدا کن؛ هیچ درسی قفل نمی‌شود.",
                      href: "/placement",
                      action: "شروع تعیین سطح",
                    },
                  ]),
            ].map((step, index) => (
              <li
                key={step.title}
                className="flex flex-col rounded-2xl border border-line bg-surface/85 p-4 shadow-soft"
              >
                <span className="grid size-8 place-items-center rounded-xl bg-brand-soft text-xs font-bold text-brand-ink ring-1 ring-inset ring-brand/20">
                  {faNumber(index + 1)}
                </span>
                <h3 className="mt-3 text-sm font-bold text-ink">{step.title}</h3>
                <p className="mt-1 flex-1 text-xs leading-6 text-muted">{step.text}</p>
                <Link
                  href={step.href}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand-ink transition hover:text-brand"
                >
                  {step.action}
                  <span aria-hidden="true">←</span>
                </Link>
              </li>
            ))}
          </ol>

          <p className="relative mt-4 flex items-center gap-1.5 text-xs text-muted">
            <TargetIcon className="size-3.5 shrink-0 text-brand" />
            می‌توانی از داشبورد هم تعیین سطح اختیاری را شروع کنی.
          </p>
        </section>
      ) : null}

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
                    className="surface-lift group relative flex h-full flex-col overflow-hidden rounded-[2rem] border border-line bg-surface shadow-card hover:border-brand/45"
                  >
                    <CourseCover
                      slug={course.slug}
                      title={course.title}
                      lessonCount={course.lessonCount}
                      indexLabel={faNumber(index + 1).padStart(2, "۰")}
                    />
                    <span
                      className={`absolute end-5 top-5 z-10 rounded-full px-3 py-1 text-[11px] font-bold shadow-soft ring-1 ring-inset backdrop-blur ${
 done
 ? "bg-accent-soft text-accent-ink ring-accent/30"
 : started
 ? "bg-warn-soft text-warn-ink ring-warn/30"
 : "bg-surface-glass text-ink-soft ring-line"
 }`}
                    >
                      {done
                        ? "تمام شد ✓"
                        : started
                          ? "در حال یادگیری"
                          : "تازه · شروع‌نشده"}
                    </span>

                    <div className="flex flex-1 flex-col p-5 sm:p-6">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold leading-8 text-ink transition group-hover:text-brand-ink">
                          {course.title}
                        </h2>
                        <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-ink-soft ring-1 ring-inset ring-line">
                          {faNumber(course.lessonCount)} درس
                        </span>
                        <RatingBadge
                          average={course.ratingAverage}
                          count={course.ratingCount}
                        />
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
                          <span className="font-bold tabular-nums text-ink">{faNumber(percent)}٪</span>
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
