import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/server/auth/guards";
import { AiDraftPanel } from "@/components/ai-draft-panel";
import { XpAmount } from "@/components/xp-amount";
import {
  CheckIcon,
  LayersIcon,
  SparklesIcon,
} from "@/components/icons";
import { SectionHeader } from "@/components/ui";
import { QUESTION_TYPE_LABELS, isTextQuestion } from "@/domain/question-types";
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

const inputClass =
  "mt-1.5 w-full rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5 text-sm font-normal text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15 disabled:cursor-not-allowed disabled:bg-surface-2 disabled:text-muted";

const miniLabelClass = "block text-xs font-bold text-ink-soft";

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
  const totalQuestions = course.lessons.reduce(
    (sum, lesson) => sum + lesson.questions.length,
    0,
  );
  const hasRequiredContent = course.lessons.length > 0 && totalQuestions > 0;
  const submittable = canSubmit(course.status) && hasRequiredContent;

  return (
    <div className="space-y-6">
      <nav
        aria-label="مسیر صفحه"
        className="flex flex-wrap items-center gap-2 text-xs text-muted"
      >
        <Link href="/teacher/courses" className="transition hover:text-brand-ink">
          دوره‌های من
        </Link>
        <span className="text-line-strong">/</span>
        <span className="text-ink-soft">{course.title}</span>
      </nav>

      <header className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-6 shadow-card sm:p-7">
        <div
          aria-hidden="true"
          className="arcade-grid pointer-events-none absolute inset-y-0 end-0 w-1/2 opacity-20 [mask-image:linear-gradient(to_left,black,transparent)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-brand/15 blur-3xl"
        />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-ink">
              <span className="size-1.5 rounded-full bg-brand" />
              پنل معلم · ویرایش دوره
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold leading-tight text-ink sm:text-3xl">
                {course.title}
              </h1>
              <span
                data-testid="course-status"
                className={`rounded-full px-3 py-1 text-[11px] font-bold ring-1 ring-inset ring-current/15 ${STATUS_TONES[course.status]}`}
              >
                {STATUS_LABELS[course.status]}
              </span>
            </div>
            <p
              className="mt-2 inline-block rounded-lg bg-surface-2/70 px-2.5 py-1 text-[11px] text-muted"
              dir="ltr"
            >
              {course.slug}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <span className="rounded-full border border-line bg-surface-2/60 px-3 py-1 text-ink-soft">
                {course.lessons.length} درس
              </span>
              <span className="rounded-full border border-line bg-surface-2/60 px-3 py-1 text-ink-soft">
                {totalQuestions} سؤال
              </span>
            </div>
          </div>

          {submittable ? (
            <form action={submitCourseAction}>
              <input type="hidden" name="courseId" value={course.id} />
              <input type="hidden" name="slug" value={course.slug} />
              <button
                type="submit"
                className="rounded-2xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand shadow-[0_16px_34px_-18px_color-mix(in_srgb,var(--primary)_90%,transparent)] transition hover:bg-brand-strong"
              >
                ارسال برای بازبینی
              </button>
            </form>
          ) : canSubmit(course.status) ? (
            <p className="max-w-xs rounded-2xl border border-warn/25 bg-warn-soft px-4 py-3 text-xs leading-6 text-warn-ink">
              برای ارسال به بازبینی، حداقل یک درس با یک سؤال لازم است.
            </p>
          ) : null}
        </div>
      </header>

      {created ? (
        <p
          role="status"
          className="rounded-2xl border border-accent/25 bg-accent-soft px-4 py-3 text-sm font-semibold text-accent-ink"
        >
          پیش‌نویس ساخته شد. حالا یک درس و حداقل یک سؤال اضافه کن.
        </p>
      ) : null}
      {ok && SUCCESS_MESSAGES[ok] ? (
        <p
          role="status"
          className="rounded-2xl border border-accent/25 bg-accent-soft px-4 py-3 text-sm font-semibold text-accent-ink"
        >
          {SUCCESS_MESSAGES[ok]}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium text-danger-ink"
        >
          {error}
        </p>
      ) : null}
      {course.reviewNote ? (
        <p className="rounded-2xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm leading-7 text-warn-ink">
          <strong>یادداشت بازبینی: </strong>
          {course.reviewNote}
        </p>
      ) : null}
      {!editable ? (
        <p className="rounded-2xl border border-line bg-surface-2 px-4 py-3 text-sm text-muted">
          این دوره در وضعیت «{STATUS_LABELS[course.status]}» است و محتوایش قابل
          ویرایش نیست.
        </p>
      ) : null}

      <section className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-14 -top-16 size-44 rounded-full bg-brand/10 blur-2xl"
        />
        <div className="relative flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/25">
            <SparklesIcon className="size-4" />
          </span>
          <h2 className="text-lg font-bold text-ink">مشخصات دوره</h2>
        </div>
        <form action={updateCourseAction} className="relative mt-4 space-y-4">
          <input type="hidden" name="courseId" value={course.id} />
          <input type="hidden" name="slug" value={course.slug} />
          <fieldset disabled={!editable} className="space-y-4">
            <label className="block text-sm font-bold text-ink">
              عنوان دوره
              <input
                name="title"
                defaultValue={course.title}
                required
                minLength={3}
                maxLength={120}
                className={inputClass}
              />
            </label>
            <label className="block text-sm font-bold text-ink">
              توضیح دوره
              <textarea
                name="description"
                defaultValue={course.description ?? ""}
                rows={3}
                maxLength={500}
                className={`${inputClass} resize-y leading-7`}
              />
            </label>
            <button
              type="submit"
              className="rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink disabled:cursor-not-allowed disabled:opacity-60"
            >
              ذخیرهٔ مشخصات
            </button>
          </fieldset>
        </form>
      </section>

      <section className="space-y-4">
        <SectionHeader
          id="edit-lessons-heading"
          title="درس‌ها"
          meta={`${totalQuestions} سؤال`}
          icon={LayersIcon}
        />

        {course.lessons.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-line-strong bg-surface p-6 text-sm text-muted shadow-card">
            هنوز درسی ندارد. از فرم پایین اولین درس را اضافه کن.
          </p>
        ) : (
          <ul className="space-y-5">
            {course.lessons.map((lesson) => (
              <li
                key={lesson.id}
                className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-6"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 start-0 w-1 bg-gradient-to-b from-brand to-accent opacity-70"
                />
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-ink">
                    {lesson.order}. {lesson.title}
                  </h3>
                  <span
                    className="rounded-full border border-line bg-surface-2/70 px-2.5 py-1 text-[11px] font-semibold text-muted"
                    dir="ltr"
                  >
                    {lesson.slug} · <XpAmount amount={lesson.xpReward} />
                  </span>
                </div>

                <p className="mt-3 whitespace-pre-line rounded-2xl bg-surface-2/50 p-4 text-xs leading-7 text-muted">
                  {lesson.content.length > 180
                    ? `${lesson.content.slice(0, 180)}…`
                    : lesson.content}
                </p>

                {lesson.questions.length > 0 ? (
                  <ol className="mt-4 space-y-2.5">
                    {lesson.questions.map((question) => (
                      <li
                        key={question.id}
                        className="rounded-2xl border border-line bg-surface-2/45 px-4 py-3 text-xs text-ink-soft"
                      >
                        <p className="text-sm font-bold leading-6 text-ink">
                          <span className="me-2 rounded-full border border-line bg-surface px-2 py-0.5 text-[10px] font-bold text-muted">
                            {QUESTION_TYPE_LABELS[question.type]}
                          </span>
                          {question.prompt}
                        </p>
                        {question.options.length > 0 ? (
                          <ul className="mt-2 space-y-0.5">
                            {question.options.map((option) => (
                              <li
                                key={option.id}
                                className={
                                  option.isCorrect
                                    ? "font-bold text-accent-ink"
                                    : ""
                                }
                              >
                                {option.isCorrect ? "✓ " : "• "}
                                {option.text}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <div className="mt-1.5 space-y-1 text-muted">
                            {question.acceptedAnswers.length > 0 ? (
                              <p>
                                {question.type === "FILL_BLANK"
                                  ? "پاسخ‌های جای خالی: "
                                  : "پاسخ‌های پذیرفته‌شده: "}
                                {question.acceptedAnswers.join("، ")}
                              </p>
                            ) : null}
                            {question.keyConcepts.length > 0 ? (
                              <p>
                                مفاهیم کلیدی:{" "}
                                {question.keyConcepts
                                  .map((concept) => concept.split("|")[0]?.trim())
                                  .filter(Boolean)
                                  .join("، ")}
                              </p>
                            ) : null}
                            {isTextQuestion(question.type) &&
                            question.acceptedAnswers.length === 0 &&
                            question.keyConcepts.length === 0 ? (
                              <p>بدون پاسخ یا مفهوم کلیدی ثبت‌شده</p>
                            ) : null}
                          </div>
                        )}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-4 rounded-2xl border border-warn/25 bg-warn-soft px-3.5 py-2.5 text-xs font-medium text-warn-ink">
                    این درس هنوز سؤال ندارد؛ برای ارسال به بازبینی حداقل یک سؤال
                    لازم است.
                  </p>
                )}

                {editable ? (
                  <details className="group mt-4 rounded-2xl border border-line bg-surface-2/40 p-4 open:bg-surface-2/70">
                    <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-bold text-brand-ink">
                      <span
                        aria-hidden="true"
                        className="grid size-6 place-items-center rounded-lg bg-brand-soft text-sm leading-none transition group-open:rotate-45"
                      >
                        +
                      </span>
                      افزودن سؤال
                    </summary>
                    <form action={addQuestionAction} className="mt-4 space-y-3.5">
                      <input type="hidden" name="lessonId" value={lesson.id} />
                      <input type="hidden" name="slug" value={course.slug} />

                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className={miniLabelClass}>
                          نوع سؤال
                          <select
                            name="type"
                            aria-label="نوع سؤال"
                            defaultValue="SINGLE_CHOICE"
                            className={inputClass}
                          >
                            <option value="SINGLE_CHOICE">چندگزینه‌ای</option>
                            <option value="TRUE_FALSE">درست / نادرست</option>
                            <option value="FILL_BLANK">جاخالی (___ در صورت سؤال)</option>
                            <option value="SHORT_TEXT">توضیح کوتاه</option>
                          </select>
                        </label>

                        <label className={miniLabelClass}>
                          توضیح پاسخ
                          <textarea
                            name="explanation"
                            rows={2}
                            maxLength={1000}
                            className={inputClass}
                          />
                        </label>
                      </div>

                      <label className={miniLabelClass}>
                        متن سؤال
                        <input
                          name="prompt"
                          required
                          minLength={5}
                          maxLength={500}
                          className={inputClass}
                        />
                      </label>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className={miniLabelClass}>
                          گزینهٔ ۱
                          <input
                            name="option1"
                            maxLength={300}
                            className={inputClass}
                          />
                        </label>
                        <label className={miniLabelClass}>
                          گزینهٔ ۲
                          <input
                            name="option2"
                            maxLength={300}
                            className={inputClass}
                          />
                        </label>
                      </div>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className={miniLabelClass}>
                          گزینهٔ درست
                          <select
                            name="correctIndex"
                            defaultValue="0"
                            className={inputClass}
                          >
                            <option value="0">گزینهٔ ۱</option>
                            <option value="1">گزینهٔ ۲</option>
                          </select>
                        </label>

                        <label className={miniLabelClass}>
                          پاسخ‌های پذیرفته‌شده (برای جاخالی یا پاسخ دقیق؛ هر خط یک پاسخ)
                          <textarea
                            name="acceptedAnswers"
                            rows={2}
                            className={inputClass}
                          />
                        </label>
                      </div>

                      <label className={miniLabelClass}>
                        مفاهیم کلیدی توضیح کوتاه (اختیاری؛ هر خط یک مفهوم با قالب
                        «برچسب|معادل۱|معادل۲»)
                        <textarea
                          name="keyConcepts"
                          rows={3}
                          dir="rtl"
                          placeholder={"مثلاً:\nمنبع اصلی|دیتابیس|database\nتاخیر|latency|کندی"}
                          className={`${inputClass} font-normal`}
                        />
                      </label>
                      <p className="text-[11px] leading-6 text-muted">
                        در سؤال جاخالی حتماً سه زیرخط (___) در متن سؤال بگذار. برای
                        «توضیح کوتاه» می‌توانی به‌جای پاسخ دقیق، مفاهیم کلیدی را وارد
                        کنی تا پاسخ learner با وجود همهٔ آن‌ها درست حساب شود.
                      </p>

                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
                      >
                        <CheckIcon className="size-3.5" />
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
          <details className="group rounded-[2rem] border border-dashed border-brand/40 bg-gradient-to-bl from-brand-soft/60 via-surface to-surface p-5 shadow-card open:border-solid">
            <summary className="flex cursor-pointer list-none items-center gap-2.5 text-sm font-bold text-brand-ink">
              <span
                aria-hidden="true"
                className="grid size-8 place-items-center rounded-xl bg-brand text-base leading-none text-on-brand shadow-sm transition group-open:rotate-45"
              >
                +
              </span>
              افزودن درس
            </summary>
            <form action={addLessonAction} className="mt-5 space-y-4">
              <input type="hidden" name="courseId" value={course.id} />
              <input type="hidden" name="slug" value={course.slug} />
              <div className="grid gap-4 sm:grid-cols-2">
                <label className={miniLabelClass}>
                  عنوان درس
                  <input
                    name="lessonTitle"
                    required
                    minLength={3}
                    maxLength={120}
                    className={inputClass}
                  />
                </label>
                <label className={miniLabelClass}>
                  شناسهٔ درس
                  <input
                    name="lessonSlug"
                    required
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    dir="ltr"
                    className={`${inputClass} font-mono`}
                  />
                </label>
              </div>
              <label className={miniLabelClass}>
                متن درس
                <textarea
                  name="content"
                  required
                  minLength={10}
                  rows={5}
                  className={`${inputClass} resize-y leading-7`}
                />
              </label>
              <label className={miniLabelClass}>
                XP درس
                <input
                  name="xpReward"
                  type="number"
                  min={0}
                  max={50}
                  defaultValue={10}
                  className={`${inputClass} w-28`}
                />
              </label>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-5 py-2.5 text-xs font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
              >
                <CheckIcon className="size-3.5" />
                افزودن درس
              </button>
            </form>
          </details>
        ) : null}
      </section>
    </div>
  );
}
