import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { QuizForm } from "@/components/quiz-form";
import { XpAmount } from "@/components/xp-amount";
import { BookIcon, BoltIcon, CheckIcon, TargetIcon } from "@/components/icons";
import { splitLessonContent } from "@/domain/lesson-content";
import { getLessonForLearner } from "@/server/db/courses";
import { requireUser } from "@/server/auth/guards";
import { RULES } from "@/domain/gamification/rules";
import { isFeatureEnabled } from "@/lib/features";

type LessonPageProps = {
  params: Promise<{ slug: string; lessonSlug: string }>;
};

export async function generateMetadata({ params }: LessonPageProps): Promise<Metadata> {
  const { lessonSlug } = await params;
  return { title: lessonSlug };
}

export default async function LessonPage({ params }: LessonPageProps) {
  const { slug, lessonSlug } = await params;
  const user = await requireUser(`/courses/${slug}/lessons/${lessonSlug}`);

  const lesson = await getLessonForLearner(slug, lessonSlug, user.id);
  if (!lesson) notFound();

  const maxXp =
    lesson.xpReward +
    lesson.questions.length * RULES.correctAnswerXp +
    RULES.perfectBonusXp;
  const content = splitLessonContent(lesson.content);
  const hasStructuredContent =
    content.intro.length > 0 || content.sections.length > 0;

  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <nav aria-label="مسیر صفحه" className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <Link href="/courses" className="transition hover:text-brand-ink">
          دوره‌ها
        </Link>
        <span className="text-line-strong">/</span>
        <Link href={`/courses/${lesson.course.slug}`} className="transition hover:text-brand-ink">
          {lesson.course.title}
        </Link>
        <span className="text-line-strong">/</span>
        <span className="text-ink-soft">{lesson.title}</span>
      </nav>

      <header className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-6 shadow-card sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-brand/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-brand via-brand-strong to-accent"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-0 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/25 bg-brand-soft px-3 py-1 text-[11px] font-bold text-brand-ink">
                <BookIcon className="size-3.5" />
                درس {lesson.course.title}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-warn/30 bg-warn-soft px-3 py-1 text-[11px] font-bold text-warn-ink">
                <BoltIcon className="size-3.5" />
                تا <XpAmount amount={maxXp} />
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1 text-[11px] font-semibold text-muted">
                <TargetIcon className="size-3.5" />
                {lesson.questions.length.toLocaleString("fa-IR")} سؤال کوییز
              </span>
            </div>
            <h1 className="mt-4 text-2xl font-black leading-tight text-ink sm:text-4xl">
              {lesson.title}
            </h1>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2/70 px-4 py-3">
            <span className="grid size-9 place-items-center rounded-xl bg-accent-soft text-accent-ink">
              <CheckIcon className="size-4" />
            </span>
            <div className="text-xs">
              <p className="font-bold text-ink">مطالعهٔ کوتاه، سپس کوییز</p>
              <p className="mt-0.5 text-muted">بعد از خواندن، پایین صفحه پاسخ بده</p>
            </div>
          </div>
        </div>
      </header>

      <article className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-6 shadow-card sm:p-8">
        {hasStructuredContent ? (
          <div className="space-y-5">
            {content.intro ? (
              <aside className="relative overflow-hidden rounded-3xl border border-brand/25 bg-gradient-to-bl from-brand-soft via-surface-2 to-surface-2 p-5 sm:p-6">
                <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0 opacity-30" />
                <p className="relative mb-2 inline-flex items-center gap-1.5 text-[11px] font-bold tracking-widest text-brand-ink">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-brand" />
                  در یک نگاه
                </p>
                <div className="lesson-content relative">
                  <Markdown remarkPlugins={[remarkGfm]}>{content.intro}</Markdown>
                </div>
              </aside>
            ) : null}

            {content.sections.length > 0 ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {content.sections.map((section, index) => (
                  <section
                    key={`${section.title}-${index}`}
                    className={`group rounded-3xl border border-line bg-surface-2/60 p-5 transition hover:border-brand/35 hover:bg-surface-2 sm:p-6 ${
                      content.sections.length === 1 ||
                      (index === content.sections.length - 1 &&
                        content.sections.length % 2 === 1)
                        ? "lg:col-span-2"
                        : ""
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span
                        aria-hidden="true"
                        className="grid size-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand to-brand-ink text-xs font-black text-on-brand shadow-sm"
                      >
                        {(index + 1).toLocaleString("fa-IR")}
                      </span>
                      <h2 className="pt-1 text-base font-black leading-7 text-ink sm:text-lg">
                        {section.title}
                      </h2>
                    </div>
                    <div className="lesson-content mt-3 max-w-3xl">
                      <Markdown remarkPlugins={[remarkGfm]}>{section.body}</Markdown>
                    </div>
                  </section>
                ))}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="lesson-content">
            <Markdown remarkPlugins={[remarkGfm]}>{lesson.content}</Markdown>
          </div>
        )}
      </article>

      <section
        id="quiz"
        className="relative overflow-hidden rounded-[2rem] border border-brand/30 bg-gradient-to-b from-surface-2 to-surface p-5 shadow-card sm:p-8"
        aria-labelledby="quiz-heading"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-accent/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="arcade-grid pointer-events-none absolute inset-x-0 top-0 h-28 opacity-20 [mask-image:linear-gradient(to_bottom,black,transparent)]"
        />
        <h2 id="quiz-heading" className="sr-only">
          کوییز درس
        </h2>
        <div className="relative">
          <QuizForm
            courseSlug={lesson.course.slug}
            lessonId={lesson.id}
            variant={lesson.variant}
            variantCount={lesson.variantCount}
            questions={lesson.questions}
            nextLesson={lesson.nextLesson}
            caseFilesEnabled={isFeatureEnabled("caseFiles")}
            conceptualFeedbackEnabled={isFeatureEnabled("conceptualFeedback")}
          />
        </div>
      </section>
    </div>
  );
}
