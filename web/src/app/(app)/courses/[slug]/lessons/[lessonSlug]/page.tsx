import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { QuizForm } from "@/components/quiz-form";
import { getLessonForLearner } from "@/server/db/courses";
import { requireUser } from "@/server/auth/guards";

type LessonPageProps = {
  params: Promise<{ slug: string; lessonSlug: string }>;
};

export async function generateMetadata({ params }: LessonPageProps): Promise<Metadata> {
  const { lessonSlug } = await params;
  return { title: lessonSlug };
}

export default async function LessonPage({ params }: LessonPageProps) {
  const { slug, lessonSlug } = await params;
  await requireUser(`/courses/${slug}/lessons/${lessonSlug}`);

  const lesson = await getLessonForLearner(slug, lessonSlug);
  if (!lesson) notFound();

  return (
    <div className="space-y-8">
      <nav className="text-sm text-slate-500">
        <Link href="/courses" className="hover:text-indigo-600">
          دوره‌ها
        </Link>
        <span className="mx-2">/</span>
        <Link href={`/courses/${lesson.course.slug}`} className="hover:text-indigo-600">
          {lesson.course.title}
        </Link>
        <span className="mx-2">/</span>
        <span className="text-slate-700">{lesson.title}</span>
      </nav>

      <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <header className="mb-6 border-b border-slate-100 pb-5">
          <p className="text-xs font-semibold tracking-widest text-indigo-500">
            درس · {lesson.xpReward} XP
          </p>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">{lesson.title}</h1>
        </header>

        <div className="lesson-content">
          <Markdown remarkPlugins={[remarkGfm]}>{lesson.content}</Markdown>
        </div>
      </article>

      <section
        id="quiz"
        className="rounded-3xl border border-slate-200 bg-slate-50/60 p-6 sm:p-8"
        aria-labelledby="quiz-heading"
      >
        <h2 id="quiz-heading" className="sr-only">
          کوییز درس
        </h2>
        <QuizForm
          courseSlug={lesson.course.slug}
          lessonId={lesson.id}
          questions={lesson.questions}
          nextLesson={lesson.nextLesson}
        />
      </section>
    </div>
  );
}
