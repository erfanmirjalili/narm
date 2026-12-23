import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { QuizForm } from "@/components/quiz-form";
import { ContentReportForm } from "@/components/content-report-form";
import { XpAmount } from "@/components/xp-amount";
import { ArchitectureMotif } from "@/components/architecture-motif";
import { BookIcon, BoltIcon, CheckIcon, TargetIcon } from "@/components/icons";
import { splitLessonContent } from "@/domain/lesson-content";
import { getLessonForLearner, getPublishedLessonMeta } from "@/server/db/courses";
import { requireUser } from "@/server/auth/guards";
import { RULES } from "@/domain/gamification/rules";
import { isFeatureEnabled } from "@/lib/features";

type LessonPageProps = {
  params: Promise<{ slug: string; lessonSlug: string }>;
  searchParams: Promise<{ ok?: string; error?: string }>;
};

const OK_MESSAGES: Record<string, string> = {
  reported: "گزارشت برای بررسی به مدیر ارسال شد.",
  already_reported: "قبلاً این درس را گزارش کرده‌ای؛ گزارش تو در صف بررسی است.",
};

export async function generateMetadata({ params }: LessonPageProps): Promise<Metadata> {
  const { slug, lessonSlug } = await params;
  const meta = await getPublishedLessonMeta(slug, lessonSlug);
  if (!meta) return { title: "درس" };
  const plain = meta.content
    .replace(/[#>*`_\-[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const description =
    plain.length > 155 ? `${plain.slice(0, 152).trimEnd()}…` : plain;
  return {
    title: `${meta.title} | ${meta.courseTitle}`,
    description:
      description ||
      `درس «${meta.title}» از دورهٔ ${meta.courseTitle} در نارم.`,
    openGraph: {
      title: `${meta.title} | ${meta.courseTitle}`,
      description,
      type: "article",
    },
  };
}

export default async function LessonPage({ params, searchParams }: LessonPageProps) {
  const { slug, lessonSlug } = await params;
  const { ok, error } = await searchParams;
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
  const plainWords = lesson.content
    .replace(/[#>*`_\-[\]()]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const readingMinutes = Math.max(2, Math.ceil(plainWords.length / 160));

  return (
    <div className="mx-auto max-w-4xl space-y-7">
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

      {ok && OK_MESSAGES[ok] ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-2xl border border-accent/25 bg-accent-soft px-4 py-3 text-sm font-semibold text-accent-ink"
        >
          <CheckIcon className="size-4 shrink-0" />
          {OK_MESSAGES[ok]}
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

      <header className="relative isolate overflow-hidden rounded-[2rem] border border-line bg-surface p-6 shadow-card sm:p-8">
        <div
          aria-hidden="true"
          className="console-topline pointer-events-none absolute inset-x-0 top-0 h-px"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-brand/15 blur-3xl"
        />
        <ArchitectureMotif
          variant="stack"
          className="pointer-events-none absolute -end-10 -top-5 hidden h-[130%] w-auto text-brand/12 sm:block"
        />
        <div className="relative flex flex-wrap items-end justify-between gap-5">
          <div className="min-w-0 max-w-2xl">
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
            <h1 className="mt-4 text-2xl font-bold leading-[1.5] text-ink sm:text-4xl">
              {lesson.title}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
              <span>مطالعهٔ حدود {readingMinutes.toLocaleString("fa-IR")} دقیقه</span>
              <span aria-hidden="true" className="size-1 rounded-full bg-line-strong" />
              <span>بدون عجله بخوان؛ بعد از درس کوییز کوتاه است</span>
            </p>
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

      <article className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-l from-transparent via-line-strong to-transparent"
        />
        <div className="mx-auto max-w-[44rem]">
          {hasStructuredContent ? (
            <div className="space-y-7">
              {content.intro ? (
                <aside className="relative overflow-hidden rounded-3xl border border-brand/25 bg-gradient-to-bl from-brand-soft via-surface-2 to-surface-2 p-5 sm:p-6">
                  <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0 opacity-30" />
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-0 start-0 w-1 bg-gradient-to-b from-brand via-brand-strong to-accent"
                  />
                  <p className="relative mb-2 inline-flex items-center gap-1.5 text-[11px] font-bold text-brand-ink">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-brand" />
                    در یک نگاه
                  </p>
                  <div className="lesson-content relative">
                    <Markdown remarkPlugins={[remarkGfm]}>{content.intro}</Markdown>
                  </div>
                </aside>
              ) : null}

              {content.sections.length > 0 ? (
                <div className="space-y-5">
                  {content.sections.map((section, index) => (
                    <section
                      key={`${section.title}-${index}`}
                      className="group relative rounded-3xl border border-line-soft bg-surface-2/45 p-5 transition hover:border-brand/30 hover:bg-surface-2/70 sm:p-7"
                    >
                      <div className="flex items-start gap-3.5">
                        <span
                          aria-hidden="true"
                          className="grid size-9 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-xs font-bold text-on-brand shadow-[0_10px_22px_-12px_color-mix(in_srgb,var(--primary)_90%,transparent)]"
                        >
                          {(index + 1).toLocaleString("fa-IR")}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold text-muted">
                            بخش {(index + 1).toLocaleString("fa-IR")}
                          </p>
                          <h2 className="mt-0.5 text-base font-bold leading-7 text-ink sm:text-lg">
                            {section.title}
                          </h2>
                        </div>
                      </div>
                      <div className="lesson-content mt-4 sm:ps-[3.25rem]">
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
        </div>
      </article>

      <section
        id="quiz"
        className="relative isolate overflow-hidden rounded-[2rem] border border-brand/30 bg-gradient-to-b from-surface-2 to-surface p-5 shadow-card sm:p-8"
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
        <ArchitectureMotif
          variant="network"
          className="pointer-events-none absolute -bottom-8 -end-8 hidden h-44 w-auto text-brand/10 sm:block"
        />
        <h2 id="quiz-heading" className="sr-only">
          کوییز درس
        </h2>
        <div className="relative">
          <QuizForm
            key={`${lesson.id}-${lesson.variant}`}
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

      <ContentReportForm
        targetType="LESSON"
        courseSlug={lesson.course.slug}
        lessonSlug={lesson.slug}
        returnTo={`/courses/${lesson.course.slug}/lessons/${lesson.slug}`}
      />
    </div>
  );
}
