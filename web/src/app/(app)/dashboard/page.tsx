import type { Metadata } from "next";
import Link from "next/link";
import { XpBar } from "@/components/xp-bar";
import { requireUser } from "@/server/auth/guards";
import { getDashboardData } from "@/server/db/dashboard";
import { xpForLevel, xpIntoLevel, xpToNextLevel } from "@/domain/gamification/rules";

export const metadata: Metadata = {
  title: "پیشرفت من",
};

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(date);
}

function StatCard({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-black text-slate-900">{value}</p>
      {hint ? <p className="mt-1 text-[11px] text-slate-400">{hint}</p> : null}
    </div>
  );
}

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const data = await getDashboardData(user.id);

  const currentLevelXp = xpForLevel(user.level);
  const levelSpan = Math.max(1, xpToNextLevel(user.xp));
  const levelProgress = Math.min(
    100,
    Math.round((xpIntoLevel(user.xp) / levelSpan) * 100),
  );

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-widest text-indigo-500">پیشرفت من</p>
        <h1 className="text-2xl font-bold text-slate-900">
          {user.name ?? "یادگیرنده"}، اینجا مسیرت را می‌بینی
        </h1>
        <p className="max-w-2xl text-sm leading-7 text-slate-500">
          همهٔ اعداد این صفحه از دیتابیس می‌آیند؛ بعد از هر کوییز و هر refresh همان چیزی
          را می‌بینی که واقعاً ذخیره شده است.
        </p>
      </header>

      <section className="grid gap-4 lg:grid-cols-[1.2fr_2fr]">
        <div className="rounded-3xl bg-slate-950 p-6 text-slate-100">
          <div className="flex items-baseline justify-between">
            <div>
              <p className="text-xs text-slate-400">سطح فعلی</p>
              <p className="mt-1 text-3xl font-black">{user.level}</p>
            </div>
            <p className="text-sm text-slate-300">{user.xp} XP</p>
          </div>

          <div className="mt-5">
            <XpBar xp={user.xp} level={user.level} size="full" />
          </div>

          <p className="mt-4 text-xs leading-6 text-slate-400">
            از {currentLevelXp} XP شروع سطح {user.level}؛ {levelProgress}% تا سطح{" "}
            {user.level + 1} طی شده است.
          </p>

          {data.nextLesson ? (
            <Link
              href={`/courses/${data.nextLesson.courseSlug}/lessons/${data.nextLesson.lessonSlug}`}
              className="mt-5 block rounded-xl bg-emerald-400 px-4 py-2.5 text-center text-sm font-bold text-emerald-950 transition hover:bg-emerald-300"
            >
              ادامهٔ یادگیری: {data.nextLesson.lessonTitle}
            </Link>
          ) : data.courses.length > 0 ? (
            <Link
              href={`/courses/${data.courses[0].slug}`}
              className="mt-5 block rounded-xl bg-emerald-400 px-4 py-2.5 text-center text-sm font-bold text-emerald-950 transition hover:bg-emerald-300"
            >
              مرور دورهٔ {data.courses[0].title}
            </Link>
          ) : (
            <Link
              href="/courses"
              className="mt-5 block rounded-xl bg-emerald-400 px-4 py-2.5 text-center text-sm font-bold text-emerald-950 transition hover:bg-emerald-300"
            >
              شروع یک دوره
            </Link>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <StatCard
            label="درس کامل‌شده"
            value={String(data.stats.completedLessons)}
            hint="درس‌های یکتایی که حداقل یک بار کامل کرده‌ای"
          />
          <StatCard
            label="تلاش در کوییز"
            value={String(data.stats.totalAttempts)}
            hint="شامل تمرین‌های تکراری"
          />
          <StatCard
            label="دقت پاسخ‌ها"
            value={`${data.stats.accuracy}%`}
            hint={`${data.stats.correctAnswers} درست از ${data.stats.totalAnswers} پاسخ`}
          />
          <StatCard
            label="XP کل"
            value={String(user.xp)}
            hint={`${Math.max(0, xpForLevel(user.level + 1) - user.xp)} XP تا سطح بعد`}
          />
        </div>
      </section>

      <section aria-labelledby="my-courses" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="my-courses" className="text-lg font-bold text-slate-900">
            دوره‌های من
          </h2>
          <Link href="/courses" className="text-sm font-medium text-indigo-600 hover:text-indigo-500">
            همهٔ دوره‌ها ←
          </Link>
        </div>

        {data.courses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-700">هنوز در دوره‌ای ثبت‌نام نکرده‌ای.</p>
            <p className="mt-2 text-sm text-slate-500">
              از فهرست دوره‌ها یکی را انتخاب کن؛ با اولین کوییز، پیشرفتت اینجا ساخته می‌شود.
            </p>
            <Link
              href="/courses"
              className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
            >
              دیدن دوره‌ها
            </Link>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {data.courses.map((course) => {
              const percent =
                course.totalLessons === 0
                  ? 0
                  : Math.round((course.completedLessons / course.totalLessons) * 100);

              return (
                <li
                  key={course.slug}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-bold text-slate-900">{course.title}</h3>
                    <span className="shrink-0 rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
                      {course.completedLessons} از {course.totalLessons}
                    </span>
                  </div>

                  <div
                    className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100"
                    role="progressbar"
                    aria-valuenow={percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`پیشرفت ${course.title}`}
                  >
                    <div
                      className="h-full rounded-full bg-indigo-500"
                      style={{ width: `${percent}%` }}
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
                    <Link
                      href={`/courses/${course.slug}`}
                      className="font-medium text-indigo-600 hover:text-indigo-500"
                    >
                      جزئیات دوره
                    </Link>
                    {course.nextLesson ? (
                      <Link
                        href={`/courses/${course.slug}/lessons/${course.nextLesson.slug}`}
                        className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-700"
                      >
                        ادامه: {course.nextLesson.title}
                      </Link>
                    ) : (
                      <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                        همهٔ درس‌ها را دیده‌ای ✓
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="recent-activity" className="space-y-3">
        <h2 id="recent-activity" className="text-lg font-bold text-slate-900">
          فعالیت اخیر
        </h2>

        {data.recentAttempts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            هنوز کوییزی نداده‌ای. اولین درس را باز کن و بعد از خواندن، کوییز را کامل کن.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {data.recentAttempts.map((attempt) => (
              <li
                key={attempt.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {attempt.lessonTitle}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {attempt.courseTitle} · {formatDate(attempt.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span
                    className={`rounded-full px-3 py-1 font-semibold ${
                      attempt.score === attempt.maxScore
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {attempt.score} از {attempt.maxScore}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 font-semibold ${
                      attempt.xpEarned > 0
                        ? "bg-indigo-50 text-indigo-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {attempt.xpEarned > 0 ? `+${attempt.xpEarned} XP` : "بدون XP"}
                  </span>
                  <Link
                    href={`/courses/${attempt.courseSlug}/lessons/${attempt.lessonSlug}`}
                    className="font-medium text-indigo-600 hover:text-indigo-500"
                  >
                    مرور
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
