import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { ArchitectureMotif, SparkGlyph } from "@/components/architecture-motif";
import { ArenaRunner } from "@/components/arena/arena-runner";
import {
  ArrowLeftIcon,
  BookIcon,
  CheckIcon,
  ClockIcon,
  LockIcon,
  SparklesIcon,
  TargetIcon,
} from "@/components/icons";
import { getArenaScenario } from "@/domain/arena/catalog";
import { arenaLessonKey } from "@/domain/arena/access";
import { formatArenaMetricValue } from "@/domain/arena/format";
import { formatFaNumber } from "@/domain/format";
import { isFeatureEnabled } from "@/lib/features";
import { getCurrentUser } from "@/server/auth/guards";
import { getArenaScenarioAccess } from "@/server/services/arena-access";

type ScenarioPageProps = {
  params: Promise<{ scenarioSlug: string }>;
};

export async function generateMetadata({
  params,
}: ScenarioPageProps): Promise<Metadata> {
  await connection();
  const { scenarioSlug } = await params;
  const scenario = getArenaScenario(scenarioSlug);

  if (!isFeatureEnabled("arena") || !scenario) {
    return {
      title: "این صفحه پیدا نشد | نارم",
      robots: { index: false, follow: false },
    };
  }

  const isLearnerScenario = scenario.access === "LEARNER";
  return {
    title: `${scenario.title} | آرنای نارم`,
    description: isLearnerScenario
      ? `${scenario.summary} سناریوی یادگیرنده؛ بعد از تکمیل درس‌های پیش‌نیاز باز می‌شود و نتیجه‌اش خودکار در حساب ذخیره می‌شود.`
      : `${scenario.summary} ${scenario.steps.length} تصمیم، بدون ثبت‌نام و بدون زمان‌سنج.`,
    robots: isLearnerScenario
      ? { index: false, follow: false }
      : undefined,
    openGraph: {
      title: `${scenario.title} | آرنای نارم`,
      description: scenario.summary,
      siteName: "نارم",
      locale: "fa_IR",
      type: "website",
    },
  };
}

export default async function ArenaScenarioPage({ params }: ScenarioPageProps) {
  await connection();
  if (!isFeatureEnabled("arena")) notFound();

  const { scenarioSlug } = await params;
  const scenario = getArenaScenario(scenarioSlug);
  if (!scenario) notFound();

  const isLearnerScenario = scenario.access === "LEARNER";
  const viewer = isLearnerScenario ? await getCurrentUser() : null;

  if (isLearnerScenario && !viewer) {
    redirect(`/login?next=${encodeURIComponent(`/arena/${scenario.slug}`)}`);
  }

  const access =
    isLearnerScenario && viewer
      ? await getArenaScenarioAccess(viewer.id, scenario)
      : null;
  const locked = isLearnerScenario && !access?.unlocked;

  const topBackLink = (
    <Link
      href="/arena"
      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold text-muted transition hover:bg-surface-2 hover:text-ink"
    >
      <span aria-hidden="true">→</span>
      همهٔ سناریوها
    </Link>
  );

  if (locked && access) {
    const completedKeys = new Set(
      access.completedRequired.map((lesson) =>
        arenaLessonKey(lesson.courseSlug, lesson.lessonSlug),
      ),
    );
    return (
      <div data-testid="arena-scenario" data-access={scenario.access}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {topBackLink}
          <span className="inline-flex items-center gap-1.5 rounded-full border border-warn/30 bg-warn-soft px-3 py-1.5 text-[11px] font-semibold text-warn-ink">
            <LockIcon className="size-3.5" />
            ویژهٔ یادگیرنده · قفل
          </span>
        </div>

        <section className="relative isolate mt-3 overflow-hidden rounded-[2.5rem] border border-line bg-surface p-6 shadow-lift sm:p-9">
          <div
            aria-hidden="true"
            className="console-topline pointer-events-none absolute inset-x-0 top-0 h-px"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-24 -top-28 size-80 rounded-full bg-brand/15 blur-3xl"
          />
          <div className="relative grid gap-7 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-brand/25 bg-brand-soft px-3.5 py-1.5 text-[11px] font-bold text-brand-ink">
                  <SparklesIcon className="size-3.5" />
                  Narm Arena · {scenario.englishTitle}
                </span>
                <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-[11px] font-semibold text-muted">
                  <ClockIcon className="size-3" />
                  {scenario.durationLabel}
                </span>
              </div>

              <h1 className="mt-4 text-3xl font-bold leading-[1.35] text-ink sm:text-4xl">
                {scenario.title}
              </h1>
              <p className="mt-2 text-sm font-bold text-accent-ink">{scenario.hook}</p>
              <p className="mt-3 max-w-2xl text-sm leading-8 text-ink-soft">
                {scenario.summary}
              </p>
            </div>

            <div className="relative rounded-3xl border border-line bg-surface-2/60 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-ink">شاخص‌های شروع بحران</p>
                <SparkGlyph className="size-4 text-brand/70" />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-2">
                {scenario.metrics.map((metric) => (
                  <div
                    key={metric.id}
                    className="min-w-0 rounded-2xl border border-line bg-surface px-3 py-2.5"
                  >
                    <dt className="truncate text-[10px] font-medium text-muted">
                      {metric.label}
                    </dt>
                    <dd className="mt-0.5 text-sm font-bold text-ink">
                      {formatArenaMetricValue(metric, metric.initial)}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="arena-locked-title"
          data-testid="arena-locked"
          data-remaining={access.remainingLessons.length}
          className="relative mt-5 overflow-hidden rounded-[2rem] border border-line bg-surface p-5 shadow-card sm:p-7"
        >
          <div
            aria-hidden="true"
            className="dot-grid pointer-events-none absolute inset-0 opacity-20"
          />
          <div className="relative">
            <div className="flex flex-wrap items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-warn-soft text-warn-ink ring-1 ring-inset ring-warn/25">
                <LockIcon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h2
                  id="arena-locked-title"
                  className="text-lg font-bold text-ink sm:text-xl"
                >
                  این سناریو هنوز قفل است
                </h2>
                <p className="mt-1.5 text-sm font-semibold text-warn-ink">
                  {formatFaNumber(access.remainingLessons.length)} درس باقی‌مانده
                  تا باز شدن این سناریو
                </p>
                <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">
                  این سناریو به درس‌های مشخصی از دورهٔ «مبانی طراحی سیستم» گره
                  خورده است. هر درس را که کامل کنی، از فهرست زیر کم می‌شود و
                  بعد از تکمیل همهٔ درس‌ها می‌توانی بازی کنی و نتیجه‌ات خودکار
                  در حساب تو ذخیره شود.
                </p>
              </div>
            </div>

            <div className="mt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
                  <BookIcon className="size-4 text-brand-ink" />
                  درس‌های پیش‌نیاز این سناریو
                </p>
                <span className="rounded-full border border-line bg-surface-2 px-3 py-1 text-[11px] font-semibold text-muted">
                  {formatFaNumber(access.completedCount)} از{" "}
                  {formatFaNumber(access.totalCount)} درس کامل شده
                </span>
              </div>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {scenario.requiredLessons.map((lesson) => {
                  const key = arenaLessonKey(
                    lesson.courseSlug,
                    lesson.lessonSlug,
                  );
                  const done = completedKeys.has(key);
                  return (
                    <li key={key}>
                      <Link
                        href={`/courses/${lesson.courseSlug}/lessons/${lesson.lessonSlug}`}
                        data-testid="arena-required-lesson"
                        data-completed={done ? "true" : "false"}
                        className={`flex min-h-12 items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition ${
                          done
                            ? "border-accent/30 bg-accent-soft/50 text-ink-soft hover:border-accent/50"
                            : "border-line bg-surface-2/40 text-ink-soft hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className={`grid size-5 shrink-0 place-items-center rounded-full ${
                              done
                                ? "bg-accent text-on-accent"
                                : "bg-surface-3 text-muted"
                            }`}
                          >
                            {done ? (
                              <CheckIcon className="size-3" />
                            ) : (
                              <LockIcon className="size-3" />
                            )}
                          </span>
                          <span className="min-w-0">{lesson.title}</span>
                        </span>
                        <span className="shrink-0 text-[10px] font-bold text-muted">
                          {done ? "تکمیل‌شده" : "باقی‌مانده"}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Link
                href={`/courses/${scenario.requiredLessons[0]?.courseSlug ?? "system-design-basics"}/lessons/${access.remainingLessons[0]?.lessonSlug ?? ""}`}
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-brand px-5 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
              >
                رفتن به اولین درس باقی‌مانده
                <ArrowLeftIcon className="size-4" />
              </Link>
              <Link
                href="/arena"
                className="inline-flex min-h-12 items-center rounded-2xl border border-line bg-surface px-5 py-3 text-sm font-semibold text-ink-soft transition hover:border-line-strong hover:bg-surface-2 hover:text-ink"
              >
                بازگشت به آرنا
              </Link>
            </div>
          </div>
        </section>

        <section className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-line-strong bg-surface-2/40 px-4 py-3 text-xs leading-6 text-muted">
          <p>
            آرنا یک بازی تصمیم‌گیری است، نه آزمون روان‌سنجی یا ارزیابی شغلی. امتیاز
            آرنا فقط درون آرنا می‌ماند و هیچ XP، استریک، پت یا کوئستی تغییر
            نمی‌کند.
          </p>
        </section>
      </div>
    );
  }

  return (
    <div
      data-testid="arena-scenario"
      data-access={scenario.access}
      data-auto-save={isLearnerScenario ? "true" : "false"}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        {topBackLink}
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold text-muted">
          <CheckIcon className="size-3.5 text-accent" />
          {isLearnerScenario
            ? "ویژهٔ یادگیرنده · ذخیرهٔ خودکار · بدون XP"
            : "بدون ثبت‌نام · بدون XP"}
        </span>
      </div>

      <section className="relative isolate mt-3 overflow-hidden rounded-[2.5rem] border border-line bg-surface p-6 shadow-lift sm:p-9">
        <div
          aria-hidden="true"
          className="console-topline pointer-events-none absolute inset-x-0 top-0 h-px"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-24 -top-28 size-80 rounded-full bg-brand/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -start-20 size-72 rounded-full bg-accent/10 blur-3xl"
        />
        <ArchitectureMotif
          variant="flow"
          className="pointer-events-none absolute -end-10 -bottom-16 hidden h-[130%] w-auto text-brand/10 lg:block"
        />

        <div className="relative grid gap-7 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-brand/25 bg-brand-soft px-3.5 py-1.5 text-[11px] font-bold text-brand-ink">
                <SparklesIcon className="size-3.5" />
                Narm Arena · {scenario.englishTitle}
              </span>
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-[11px] font-semibold text-muted">
                <ClockIcon className="size-3" />
                {scenario.durationLabel}
              </span>
              {isLearnerScenario ? (
                <span className="inline-flex min-h-9 items-center rounded-full border border-accent/30 bg-accent-soft px-3 py-1.5 text-[11px] font-bold text-accent-ink">
                  {scenario.kind === "CUMULATIVE" ? "سناریوی جامع" : "سناریوی موضوعی"}
                </span>
              ) : null}
            </div>

            <h1 className="mt-4 text-3xl font-bold leading-[1.35] text-ink sm:text-4xl">
              {scenario.title}
            </h1>
            <p className="mt-2 text-sm font-bold text-accent-ink">{scenario.hook}</p>
            <p className="mt-3 max-w-2xl text-sm leading-8 text-ink-soft">
              {scenario.summary}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <TargetIcon className="size-3.5 text-brand-ink" />
                {scenario.steps.length} تصمیم
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckIcon className="size-3.5 text-accent" />
                نتیجهٔ ۰ تا ۱۰۰
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckIcon className="size-3.5 text-accent" />
                {isLearnerScenario
                  ? "نتیجه خودکار در پروفایل آرنا ذخیره می‌شود"
                  : "نتیجه در حساب ذخیره نمی‌شود"}
              </span>
            </div>
          </div>

          <div className="relative rounded-3xl border border-line bg-surface-2/60 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-ink">شاخص‌های شروع بحران</p>
              <SparkGlyph className="size-4 text-brand/70" />
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-2">
              {scenario.metrics.map((metric) => (
                <div
                  key={metric.id}
                  className="min-w-0 rounded-2xl border border-line bg-surface px-3 py-2.5"
                >
                  <dt className="truncate text-[10px] font-medium text-muted">
                    {metric.label}
                  </dt>
                  <dd className="mt-0.5 text-sm font-bold text-ink">
                    {formatArenaMetricValue(metric, metric.initial)}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-3 text-[10px] leading-5 text-muted">
              این اعداد شبیه‌سازی‌اند؛ هر تصمیم می‌تواند چند شاخص را بهتر یا
              بدتر کند.
            </p>
          </div>
        </div>
      </section>

      <div className="mt-5">
        <ArenaRunner scenario={scenario} autoSave={isLearnerScenario} />
      </div>

      <section className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-line-strong bg-surface-2/40 px-4 py-3 text-xs leading-6 text-muted">
        <p>
          آرنا یک بازی تصمیم‌گیری است، نه آزمون روان‌سنجی یا ارزیابی شغلی.
          {isLearnerScenario
            ? " نتیجهٔ این سناریو فقط در پروفایل آرنای تو ذخیره می‌شود و هیچ XP، استریک، پت یا کوئستی تغییر نمی‌کند."
            : " هیچ XP، استریک، پت یا کوئستی تغییر نمی‌کند و نتیجه در حساب ذخیره نمی‌شود."}
        </p>
        <Link
          href="/arena"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 py-2 font-bold text-brand-ink transition hover:bg-brand-soft"
        >
          دیدن بقیهٔ سناریوها
          <ArrowLeftIcon className="size-3.5" />
        </Link>
      </section>
    </div>
  );
}
