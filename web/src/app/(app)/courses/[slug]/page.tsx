import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { XpBar } from "@/components/xp-bar";
import { getCourseDetail } from "@/server/db/courses";
import { requireUser } from "@/server/auth/guards";
import { enrollAction } from "@/server/actions/enrollment";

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
  const nextLesson =
    course.lessons.find((lesson) => !lesson.completed) ?? course.lessons[0] ?? null;

  return (
    <div className="space-y-8">
      <nav className="text-sm text-slate-500">
        <Link href="/courses" className="hover:text-indigo-600">
          دوره‌ها
        </Link>
        <span className="mx-2">/</span>
        <span className="text-slate-700">{course.title}</span>
      </nav>

      <header className="rounded-3xl bg-slate-950 p-6 text-slate-100 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl">
            <h1 className="text-2xl font-bold sm:text-3xl">{course.title}</h1>
            <p className="mt-3 text-sm leading-8 text-slate-300">
              {course.description ?? "توضیحی برای این دوره ثبت نشده است."}
            </p>
            <p className="mt-4 text-xs text-slate-400">
              {course.lessons.length} درس · {completedCount} درس کامل‌شده
            </p>
          </div>

          <div className="w-full max-w-xs rounded-2xl bg-white/5 p-4">
            <XpBar xp={user.xp} level={user.level} size="full" />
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
        <form action={enrollAction} className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <input type="hidden" name="courseId" value={course.id} />
          <p className="text-sm text-amber-900">
            هنوز در این دوره ثبت‌نام نکرده‌ای. با ثبت‌نام، پیشرفتت در داشبورد
            ذخیره می‌شود.
          </p>
          <button
            type="submit"
            className="mt-3 rounded-xl bg-amber-500 px-4 py-2 text-sm font-bold text-amber-950 transition hover:bg-amber-400"
          >
            ثبت‌نام در دوره
          </button>
        </form>
      ) : null}

      {course.lessons.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          این دوره هنوز درسی ندارد.
        </section>
      ) : (
        <ol className="space-y-3">
          {course.lessons.map((lesson, index) => (
            <li key={lesson.id}>
              <Link
                href={`/courses/${course.slug}/lessons/${lesson.slug}`}
                className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-indigo-300 hover:shadow-sm"
              >
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold ${
                    lesson.completed
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                  aria-label={lesson.completed ? "کامل‌شده" : `درس ${index + 1}`}
                >
                  {lesson.completed ? "✓" : index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-slate-900">{lesson.title}</span>
                  <span className="mt-1 block text-xs text-slate-500">
                    {lesson.completed ? "قبلاً کامل کرده‌ای" : `پاداش: ${lesson.xpReward} XP`}
                  </span>
                </span>
                <span className="text-sm text-indigo-600">شروع ←</span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
