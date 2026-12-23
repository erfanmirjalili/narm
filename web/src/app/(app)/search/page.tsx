import type { Metadata } from "next";
import Link from "next/link";
import { ContentSearchForm } from "@/components/content-search-form";
import { CourseCover } from "@/components/course-cover";
import { RatingBadge } from "@/components/course-rating";
import {
  BookIcon,
  CheckIcon,
  SearchIcon,
  SparklesIcon,
} from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";
import { formatFaNumber } from "@/domain/format";
import { requireUser } from "@/server/auth/guards";
import {
  ContentError,
  searchPublishedContent,
  type ContentSearchView,
} from "@/server/services/content";

export const metadata: Metadata = { title: "جست‌وجوی محتوا" };

type SearchPageProps = {
  searchParams: Promise<{
    q?: string | string[];
    ok?: string;
    error?: string;
  }>;
};

const OK_MESSAGES: Record<string, string> = {
  rating: "امتیاز تو ثبت شد و میانگین دوره به‌روز شد.",
};

const SUGGESTIONS = ["کش", "ایندکس", "صف پیام", "تعادل بار"];

function firstParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  await requireUser("/search");
  const { q, ok, error } = await searchParams;
  const rawQuery = firstParam(q);

  let result: ContentSearchView = {
    query: rawQuery.trim().slice(0, 80),
    tokens: [],
    courses: [],
    lessons: [],
    truncated: false,
  };
  let queryError: string | null = null;
  try {
    result = await searchPublishedContent(rawQuery);
  } catch (caught) {
    queryError =
      caught instanceof ContentError
        ? caught.message
        : "جست‌وجو انجام نشد. دوباره تلاش کن.";
  }

  const hasQuery = result.query.length > 0;
  const hasResults = result.courses.length > 0 || result.lessons.length > 0;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="جست‌وجو"
        icon={SearchIcon}
        title="جست‌وجو در دوره‌ها و درس‌ها"
        description="عنوان دوره‌ها و متن درس‌های منتشرشده را جست‌وجو کن. املای عربی/فارسی، نیم‌فاصله، اعراب و ارقام هر دو خط یکسان در نظر گرفته می‌شوند."
        actions={
          <Link
            href="/courses"
            className="inline-flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
          >
            <BookIcon className="size-4" />
            همهٔ دوره‌ها
          </Link>
        }
      />

      {ok && OK_MESSAGES[ok] ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-2xl bg-accent-soft px-4 py-3 text-sm font-semibold text-accent-ink ring-1 ring-inset ring-accent/25"
        >
          <CheckIcon className="size-4 shrink-0" />
          {OK_MESSAGES[ok]}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger-ink ring-1 ring-inset ring-danger/25"
        >
          {error}
        </p>
      ) : null}
      {queryError ? (
        <p
          role="alert"
          data-testid="search-query-error"
          className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger-ink ring-1 ring-inset ring-danger/25"
        >
          {queryError}
        </p>
      ) : null}

      <section
        aria-label="فرم جست‌وجو"
        className="relative overflow-hidden rounded-[2rem] border border-brand/25 bg-gradient-to-bl from-brand-soft/70 via-surface to-surface p-5 shadow-card sm:p-6"
      >
        <div
          aria-hidden="true"
          className="dot-grid pointer-events-none absolute inset-0 opacity-25"
        />
        <div className="relative">
          <ContentSearchForm
            key={result.query}
            defaultValue={result.query}
            autoFocus={!hasQuery}
          />
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>پیشنهاد:</span>
            {SUGGESTIONS.map((suggestion) => (
              <Link
                key={suggestion}
                href={`/search?q=${encodeURIComponent(suggestion)}`}
                className="rounded-full border border-line bg-surface px-3 py-1 font-semibold transition hover:border-brand/35 hover:bg-brand-soft hover:text-brand-ink"
              >
                {suggestion}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {!hasQuery ? (
        <section className="rounded-3xl border border-dashed border-line-strong bg-surface p-10 text-center shadow-card">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand-ink">
            <SearchIcon className="size-6" />
          </span>
          <p className="mt-4 text-sm font-bold text-ink">
            دنبال چه مفهومی هستی؟
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted">
            یک عبارت مثل «کش» یا «ایندکس» بنویس تا دوره‌ها و درس‌های مرتبط را
            ببینی.
          </p>
        </section>
      ) : !hasResults ? (
        <section
          data-testid="search-empty"
          className="rounded-3xl border border-dashed border-line-strong bg-surface p-10 text-center shadow-card"
        >
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-warn-soft text-warn-ink">
            <SparklesIcon className="size-6" />
          </span>
          <p className="mt-4 text-sm font-bold text-ink">
            نتیجه‌ای برای «{result.query}» پیدا نشد.
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted">
            املای عبارت را بررسی کن یا کلمهٔ کوتاه‌تری امتحان کن؛ همهٔ واژه‌های
            عبارت باید در عنوان یا متن یک محتوا پیدا شوند.
          </p>
        </section>
      ) : (
        <div className="space-y-7">
          <p
            role="status"
            className="rounded-2xl border border-line bg-surface/70 px-4 py-3 text-xs leading-6 text-muted"
          >
            برای «{result.query}»{" "}
            <strong className="font-bold text-ink">
              {formatFaNumber(result.courses.length)} دوره
            </strong>{" "}
            و{" "}
            <strong className="font-bold text-ink">
              {formatFaNumber(result.lessons.length)} درس
            </strong>{" "}
            پیدا شد.
            {result.truncated
              ? " نتیجه‌ها به مرتبط‌ترین موارد محدود شده‌اند؛ عبارت دقیق‌تری امتحان کن."
              : ""}
          </p>

          {result.courses.length > 0 ? (
            <section
              aria-labelledby="search-courses-title"
              data-testid="search-courses"
              className="space-y-4"
            >
              <SectionHeader
                id="search-courses-title"
                title="دوره‌ها"
                icon={BookIcon}
                meta={`${formatFaNumber(result.courses.length)} نتیجه`}
              />
              <ul className="grid gap-5 lg:grid-cols-2">
                {result.courses.map((hit, index) => (
                  <li key={hit.courseId} data-testid={`search-course-${hit.courseSlug}`}>
                    <Link
                      href={`/courses/${hit.courseSlug}`}
                      className="surface-lift group flex h-full flex-col overflow-hidden rounded-[2rem] border border-line bg-surface shadow-card hover:border-brand/45"
                    >
                      <CourseCover
                        slug={hit.courseSlug}
                        title={hit.courseTitle}
                        lessonCount={hit.lessonCount}
                        indexLabel={formatFaNumber(index + 1).padStart(2, "۰")}
                      />
                      <div className="flex flex-1 flex-col p-5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-bold leading-8 text-ink transition group-hover:text-brand-ink">
                            {hit.courseTitle}
                          </h3>
                          <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-ink-soft ring-1 ring-inset ring-line">
                            {formatFaNumber(hit.lessonCount)} درس
                          </span>
                          <RatingBadge
                            average={hit.rating.average}
                            count={hit.rating.count}
                          />
                        </div>
                        <p className="mt-2 flex-1 text-sm leading-7 text-muted">
                          {hit.description ??
                            "توضیحی برای این دوره ثبت نشده است."}
                        </p>
                        <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-brand-ink">
                          دیدن دوره
                          <span aria-hidden="true">←</span>
                        </span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {result.lessons.length > 0 ? (
            <section
              aria-labelledby="search-lessons-title"
              data-testid="search-lessons"
              className="space-y-4"
            >
              <SectionHeader
                id="search-lessons-title"
                title="درس‌ها"
                icon={SparklesIcon}
                meta={`${formatFaNumber(result.lessons.length)} نتیجه`}
              />
              <ul className="space-y-3">
                {result.lessons.map((hit) => (
                  <li
                    key={hit.lessonId}
                    data-testid={`search-lesson-${hit.courseSlug}-${hit.lessonSlug}`}
                  >
                    <Link
                      href={`/courses/${hit.courseSlug}/lessons/${hit.lessonSlug}`}
                      className="group flex items-start gap-4 rounded-3xl border border-line bg-surface p-4 shadow-card transition hover:border-brand/40 hover:bg-surface-2/40 sm:p-5"
                    >
                      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-xs font-bold text-brand-ink ring-1 ring-inset ring-brand/25">
                        {formatFaNumber(hit.order + 1)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-bold leading-7 text-ink transition group-hover:text-brand-ink">
                          {hit.lessonTitle}
                        </span>
                        <span className="mt-0.5 block text-[11px] font-semibold text-muted">
                          درس {formatFaNumber(hit.order + 1)} · دورهٔ{" "}
                          {hit.courseTitle}
                        </span>
                        {hit.excerpt ? (
                          <span className="mt-2 block text-xs leading-7 text-ink-soft">
                            {hit.excerpt}
                          </span>
                        ) : null}
                      </span>
                      <span
                        aria-hidden="true"
                        className="mt-1 hidden shrink-0 text-lg text-muted transition group-hover:text-brand-ink sm:block"
                      >
                        ←
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}
