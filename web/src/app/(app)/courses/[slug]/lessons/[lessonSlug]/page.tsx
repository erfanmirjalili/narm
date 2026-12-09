import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { QuizForm } from "@/components/quiz-form";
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
            درس · تا {maxXp} XP
          </p>
          <h1 className="mt-2 text-2xl font-bold text-ink sm:text-3xl">{lesson.title}</h1>
        </header>

        <div className="lesson-content">
          <Markdown remarkPlugins={[remarkGfm]}>{lesson.content}</Markdown>
        </div>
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
