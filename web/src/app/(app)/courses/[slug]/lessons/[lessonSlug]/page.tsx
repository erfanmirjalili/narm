import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { QuizForm } from "@/components/quiz-form";
import { XpAmount } from "@/components/xp-amount";
import { splitLessonContent } from "@/domain/lesson-content";
import { getLessonForLearner } from "@/server/db/courses";
import { requireUser } from "@/server/auth/guards";
import { RULES } from "@/domain/gamification/rules";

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
    <div className="space-y-8">
      <nav aria-label="مسیر صفحه" className="flex flex-wrap items-center gap-2 text-sm text-muted">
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

      <article className="rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <header className="mb-6 border-b border-line pb-5">
          <p className="text-xs font-semibold tracking-widest text-brand">
            درس · تا <XpAmount amount={maxXp} />
          </p>
          <h1 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">{lesson.title}</h1>
        </header>

        {hasStructuredContent ? (
          <div className="space-y-4">
            {content.intro ? (
              <aside className="rounded-2xl border border-line bg-surface-2 p-4 sm:p-5">
                <p className="mb-1 text-[11px] font-semibold tracking-widest text-brand">
                  در یک نگاه
                </p>
                <div className="lesson-content">
                  <Markdown remarkPlugins={[remarkGfm]}>{content.intro}</Markdown>
                </div>
              </aside>
            ) : null}

            {content.sections.length > 0 ? (
              <div className="grid gap-4 lg:grid-cols-2">
                {content.sections.map((section, index) => (
                  <section
                    key={`${section.title}-${index}`}
                    className={`rounded-2xl border border-line bg-surface-2 p-5 ${
                      content.sections.length === 1 ||
                      (index === content.sections.length - 1 &&
                        content.sections.length % 2 === 1)
                        ? "lg:col-span-2"
                        : ""
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <span
                        aria-hidden="true"
                        className="grid size-6 shrink-0 place-items-center rounded-lg bg-brand-soft text-[11px] font-bold text-brand-ink"
                      >
                        {index + 1}
                      </span>
                      <h2 className="text-base font-bold leading-7 text-ink">
                        {section.title}
                      </h2>
                    </div>
                    <div className="lesson-content mt-2 max-w-3xl">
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
        className="rounded-3xl border border-line bg-surface-2 p-6 sm:p-8"
        aria-labelledby="quiz-heading"
      >
        <h2 id="quiz-heading" className="sr-only">
          کوییز درس
        </h2>
        <QuizForm
          courseSlug={lesson.course.slug}
          lessonId={lesson.id}
          variant={lesson.variant}
          variantCount={lesson.variantCount}
          questions={lesson.questions}
          nextLesson={lesson.nextLesson}
        />
      </section>
    </div>
  );
}
