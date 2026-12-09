import type { Metadata } from "next";
import Link from "next/link";
import { listPublishedCourses } from "@/server/db/courses";
import { requireUser } from "@/server/auth/guards";

export const metadata: Metadata = {
  title: "دوره‌ها",
};

export default async function CoursesPage() {
  const user = await requireUser("/courses");
  const courses = await listPublishedCourses(user.id);

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-widest text-indigo-500">
          مسیر یادگیری
        </p>
        <h1 className="text-2xl font-bold text-slate-900">
          سلام {user.name ?? "یادگیرنده"} 👋
        </h1>
        <p className="max-w-2xl text-sm leading-7 text-slate-500">
          یک دوره انتخاب کن، درس‌ها را بخوان، کوییز بده و XP جمع کن. هر درس کوتاه
          است و بعد از هر کوییز بازخورد کامل می‌گیری.
        </p>
      </header>

      {courses.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">هنوز دوره‌ای منتشر نشده.</p>
          <p className="mt-2 text-sm text-slate-500">
            اگر معلم هستی، محتوا را از پنل خودت بساز؛ اگر یادگیرنده‌ای، کمی بعد دوباره سر بزن.
          </p>
        </section>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {courses.map((course) => {
            const percent =
              course.lessonCount === 0
                ? 0
                : Math.round((course.completedCount / course.lessonCount) * 100);

            return (
              <li key={course.slug}>
                <Link
                  href={`/courses/${course.slug}`}
                  className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-indigo-300 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="text-lg font-bold text-slate-900 group-hover:text-indigo-700">
                      {course.title}
                    </h2>
                    <span className="shrink-0 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-600">
                      {course.lessonCount} درس
                    </span>
                  </div>
                  <p className="mt-3 flex-1 text-sm leading-7 text-slate-500">
                    {course.description ?? "توضیحی برای این دوره ثبت نشده است."}
                  </p>

                  <div className="mt-5">
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        {course.completedCount > 0
                          ? `${course.completedCount} از ${course.lessonCount} درس کامل شده`
                          : "شروع‌نشده"}
                      </span>
                      <span>{percent}%</span>
                    </div>
                    <div
                      className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100"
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
                    <span className="mt-3 block text-sm font-semibold text-indigo-600">
                      {course.completedCount > 0 ? "ادامهٔ یادگیری ←" : "مشاهدهٔ دوره ←"}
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
