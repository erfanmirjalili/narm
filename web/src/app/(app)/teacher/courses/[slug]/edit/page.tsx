import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/server/auth/guards";
import { AiDraftPanel } from "@/components/ai-draft-panel";
import { XpAmount } from "@/components/xp-amount";
import {
  addLessonAction,
  addQuestionAction,
  submitCourseAction,
  updateCourseAction,
} from "@/server/actions/authoring";
import {
  AuthoringError,
  getTeacherCourse,
} from "@/server/services/authoring";
import {
  canSubmit,
  isEditable,
  STATUS_LABELS,
  STATUS_TONES,
} from "@/domain/authoring/course-workflow";

export const metadata: Metadata = { title: "ویرایش دوره" };

type EditCoursePageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ error?: string; ok?: string; created?: string }>;
};

const SUCCESS_MESSAGES: Record<string, string> = {
  metadata: "مشخصات دوره ذخیره شد.",
  lesson: "درس اضافه شد.",
  question: "سؤال اضافه شد.",
  submitted: "دوره برای بازبینی ارسال شد؛ تا تأیید ادمین منتشر نمی‌شود.",
};

export default async function EditCoursePage({
  params,
  searchParams,
}: EditCoursePageProps) {
  const { slug } = await params;
  const { error, ok, created } = await searchParams;
  const user = await requireRole("TEACHER", `/teacher/courses/${slug}/edit`);

  let course: Awaited<ReturnType<typeof getTeacherCourse>>;
  try {
    course = await getTeacherCourse(slug, { id: user.id, role: user.role });
  } catch (caught) {
    if (caught instanceof AuthoringError) notFound();
    throw caught;
  }

  const editable = isEditable(course.status);
  const submittable = canSubmit(course.status);
  const totalQuestions = course.lessons.reduce(
    (sum, lesson) => sum + lesson.questions.length,
    0,
  );

  return (
    <div className="space-y-6">
      <nav className="text-sm text-muted">
        <Link href="/teacher/courses" className="transition hover:text-brand-ink">
          دوره‌های من
        </Link>
        <span className="mx-2 text-line-strong">/</span>
        <span className="text-ink-soft">{course.title}</span>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold text-ink">{course.title}</h1>
            <span
              data-testid="course-status"
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${STATUS_TONES[course.status]}`}
            >
              {STATUS_LABELS[course.status]}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted" dir="ltr">
            {course.slug}
          </p>
          <p className="mt-2 text-sm text-muted">
            {course.lessons.length} درس · {totalQuestions} سؤال
          </p>
        </div>

        {submittable ? (
          <form action={submitCourseAction}>
            <input type="hidden" name="courseId" value={course.id} />
            <input type="hidden" name="slug" value={course.slug} />
            <button
              type="submit"
              className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-on-brand transition hover:bg-brand-strong"
            >
              ارسال برای بازبینی
            </button>
          </form>
        ) : null}
      </header>

      {created ? (
        <p role="status" className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent-ink">
          پیش‌نویس ساخته شد. حالا یک درس و حداقل یک سؤال اضافه کن.
        </p>
      ) : null}
      {ok && SUCCESS_MESSAGES[ok] ? (
        <p role="status" className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent-ink">
          {SUCCESS_MESSAGES[ok]}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger-ink">
          {error}
        </p>
      ) : null}
      {course.reviewNote ? (
        <p className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn-ink">
          <strong>یادداشت بازبینی: </strong>
          {course.reviewNote}
        </p>
      ) : null}
      {!editable ? (
        <p className="rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm text-muted">
          این دوره در وضعیت «{STATUS_LABELS[course.status]}» است و محتوایش قابل ویرایش
          نیست.
        </p>
      ) : null}

      <section className="rounded-2xl border border-line bg-surface p-5 shadow-card">
        <h2 className="text-lg font-bold text-ink">مشخصات دوره</h2>
        <form action={updateCourseAction} className="mt-4 space-y-3">
          <input type="hidden" name="courseId" value={course.id} />
          <input type="hidden" name="slug" value={course.slug} />
          <fieldset disabled={!editable} className="space-y-3">
            <label className="block text-sm font-semibold text-ink">
              عنوان دوره
              <input
                name="title"
                defaultValue={course.title}
                required
                minLength={3}
                maxLength={120}
                className="mt-1.5 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-normal text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:bg-surface-2 disabled:text-muted"
              />
            </label>
            <label className="block text-sm font-semibold text-ink">
              توضیح دوره
              <textarea
                name="description"
                defaultValue={course.description ?? ""}
                rows={3}
                maxLength={500}
                className="mt-1.5 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-normal text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:bg-surface-2 disabled:text-muted"
              />
            </label>
            <button
              type="submit"
              className="rounded-xl border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink-soft transition hover:bg-surface-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
            >
              ذخیرهٔ مشخصات
            </button>
          </fieldset>
        </form>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-ink">درس‌ها</h2>
          <span className="text-xs text-muted">{totalQuestions} سؤال</span>
        </div>

        {course.lessons.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line-strong bg-surface p-6 text-sm text-muted">
            هنوز درسی ندارد. از فرم پایین اولین درس را اضافه کن.
          </p>
        ) : (
          <ul className="space-y-4">
            {course.lessons.map((lesson) => (
              <li
                key={lesson.id}
                className="rounded-2xl border border-line bg-surface p-5 shadow-card"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-bold text-ink">
                    {lesson.order}. {lesson.title}
                  </h3>
                  <span className="text-[11px] text-muted" dir="ltr">
                    {lesson.slug} · <XpAmount amount={lesson.xpReward} />
                  </span>
                </div>

                <p className="mt-2 whitespace-pre-line text-xs leading-6 text-muted">
                  {lesson.content.length > 180
                    ? `${lesson.content.slice(0, 180)}…`
                    : lesson.content}
                </p>

                {lesson.questions.length > 0 ? (
                  <ol className="mt-3 space-y-2">
                    {lesson.questions.map((question) => (
                      <li
                        key={question.id}
                        className="rounded-xl bg-surface-2 px-3 py-2 text-xs text-ink-soft"
                      >
                        <p className="font-semibold text-ink">{question.prompt}</p>
                        {question.options.length > 0 ? (
                          <ul className="mt-1 space-y-0.5">
                            {question.options.map((option) => (
                              <li
                                key={option.id}
                                className={option.isCorrect ? "font-semibold text-accent-ink" : ""}
                              >
                                {option.isCorrect ? "✓ " : "• "}
                                {option.text}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-1 text-muted">
                            پاسخ کوتاه · پذیرفته‌شده: {question.acceptedAnswers.join("، ")}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-3 rounded-xl bg-warn-soft px-3 py-2 text-xs text-warn-ink">
                    این درس هنوز سؤال ندارد؛ برای ارسال به بازبینی حداقل یک سؤال لازم است.
                  </p>
                )}

                {editable ? (
                  <details className="mt-3 rounded-xl border border-line bg-surface p-3">
                    <summary className="cursor-pointer text-sm font-semibold text-ink">
                      افزودن سؤال
                    </summary>
                    <form action={addQuestionAction} className="mt-3 space-y-3">
                      <input type="hidden" name="lessonId" value={lesson.id} />
                      <input type="hidden" name="slug" value={course.slug} />

                      <label className="block text-xs font-semibold text-ink">
                        نوع سؤال
                        <select
                          name="type"
                          defaultValue="SINGLE_CHOICE"
                          className="mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-sm font-normal text-ink"
                        >
                          <option value="SINGLE_CHOICE">چندگزینه‌ای</option>
                          <option value="TRUE_FALSE">درست / نادرست</option>
                          <option value="SHORT_TEXT">پاسخ کوتاه</option>
                        </select>
                      </label>

                      <label className="block text-xs font-semibold text-ink">
                        متن سؤال
                        <input
                          name="prompt"
                          required
                          minLength={5}
                          maxLength={500}
                          className="mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-sm font-normal text-ink"
                        />
                      </label>

                      <label className="block text-xs font-semibold text-ink">
                        توضیح پاسخ
                        <textarea
                          name="explanation"
                          rows={2}
                          maxLength={1000}
                          className="mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-sm font-normal text-ink"
                        />
                      </label>

                      <div className="grid gap-2 sm:grid-cols-2">
                        <label className="block text-xs font-semibold text-ink">
                          گزینهٔ ۱
                          <input
                            name="option1"
                            maxLength={300}
                            className="mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-sm font-normal text-ink"
                          />
                        </label>
                        <label className="block text-xs font-semibold text-ink">
                          گزینهٔ ۲
                          <input
                            name="option2"
                            maxLength={300}
                            className="mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-sm font-normal text-ink"
                          />
                        </label>
                      </div>

                      <label className="block text-xs font-semibold text-ink">
                        گزینهٔ درست
                        <select
                          name="correctIndex"
                          defaultValue="0"
                          className="mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-sm font-normal text-ink"
                        >
                          <option value="0">گزینهٔ ۱</option>
                          <option value="1">گزینهٔ ۲</option>
                        </select>
                      </label>

                      <label className="block text-xs font-semibold text-ink">
                        پاسخ‌های پذیرفته‌شده (برای پاسخ کوتاه؛ هر خط یک پاسخ)
                        <textarea
                          name="acceptedAnswers"
                          rows={2}
                          className="mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-sm font-normal text-ink"
                        />
                      </label>

                      <button
                        type="submit"
                        className="rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-on-brand transition hover:bg-brand-strong"
                      >
                        افزودن سؤال
                      </button>
                    </form>
                  </details>
                ) : null}

                {editable ? <AiDraftPanel lessonId={lesson.id} /> : null}
              </li>
            ))}
          </ul>
        )}

        {editable ? (
          <details className="rounded-2xl border border-dashed border-brand/40 bg-brand-soft/30 p-5">
            <summary className="cursor-pointer text-sm font-bold text-brand-ink">
              + افزودن درس
            </summary>
            <form action={addLessonAction} className="mt-4 space-y-3">
              <input type="hidden" name="courseId" value={course.id} />
              <input type="hidden" name="slug" value={course.slug} />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold text-ink">
                  عنوان درس
                  <input
                    name="lessonTitle"
                    required
                    minLength={3}
                    maxLength={120}
                    className="mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-sm font-normal text-ink"
                  />
                </label>
                <label className="block text-xs font-semibold text-ink">
                  شناسهٔ درس
                  <input
                    name="lessonSlug"
                    required
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    dir="ltr"
                    className="mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-sm font-normal text-ink"
                  />
                </label>
              </div>
              <label className="block text-xs font-semibold text-ink">
                متن درس
                <textarea
                  name="content"
                  required
                  minLength={10}
                  rows={5}
                  className="mt-1 w-full rounded-lg border border-line bg-surface px-2.5 py-2 text-sm font-normal text-ink"
                />
              </label>
              <label className="block text-xs font-semibold text-ink">
                XP درس
                <input
                  name="xpReward"
                  type="number"
                  min={0}
                  max={50}
                  defaultValue={10}
                  className="mt-1 w-24 rounded-lg border border-line bg-surface px-2.5 py-2 text-sm font-normal text-ink"
                />
              </label>
              <button
                type="submit"
                className="rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-on-brand transition hover:bg-brand-strong"
              >
                افزودن درس
              </button>
            </form>
          </details>
        ) : null}
      </section>
    </div>
  );
}
