import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArchitectureMotif, SparkGlyph } from "@/components/architecture-motif";
import { ArenaDistribution } from "@/components/arena/arena-distribution";
import { ArenaHealthStatus } from "@/components/arena/arena-health-status";
import { ArenaShareActions } from "@/components/arena/arena-share-actions";
import { ArenaWhatIf } from "@/components/arena/arena-what-if";
import {
  ArrowLeftIcon,
  BookIcon,
  CheckIcon,
  ChevronDownIcon,
  RefreshIcon,
  SparklesIcon,
  TargetIcon,
} from "@/components/icons";
import { getArenaScenario } from "@/domain/arena/catalog";
import {
  arenaCardPath,
  arenaMetricHealth,
  arenaResultPath,
  arenaScenarioPath,
  decodeArenaResult,
} from "@/domain/arena/engine";
import {
  formatArenaMetricDelta,
  formatArenaMetricValue,
  formatArenaNumber,
  formatArenaPercent,
} from "@/domain/arena/format";
import type { ArenaScoreDistribution } from "@/domain/arena/weekly";
import { isFeatureEnabled } from "@/lib/features";
import { requestBaseUrl } from "@/server/http/base-url";
import { getCurrentUser } from "@/server/auth/guards";
import { saveArenaResultAction } from "@/server/actions/arena-profile";
import { getArenaWeekDistribution } from "@/server/services/arena-aggregate";
import { isArenaResultSaved } from "@/server/services/arena-profile";

type ResultPageProps = {
  params: Promise<{ scenarioSlug: string; code: string }>;
};

function notFoundMetadata(): Metadata {
  return {
    title: "این صفحه پیدا نشد | نارم",
    robots: { index: false, follow: false },
  };
}

export async function generateMetadata({
  params,
}: ResultPageProps): Promise<Metadata> {
  await connection();
  if (!isFeatureEnabled("arena")) return notFoundMetadata();

  const { scenarioSlug, code } = await params;
  const scenario = getArenaScenario(scenarioSlug);
  const evaluation = scenario ? decodeArenaResult(scenario, code) : null;
  if (!scenario || !evaluation) return notFoundMetadata();

  const base = await requestBaseUrl();
  const title = `نتیجهٔ ${scenario.title} | آرنای نارم`;
  const description = `${formatArenaNumber(evaluation.score)} از ۱۰۰ · ${evaluation.verdict.title} · ${evaluation.profile.title}`;
  const image = {
    url: `${base}${arenaCardPath(scenario.slug, evaluation.code, "og")}`,
    width: 1200,
    height: 630,
    alt: description,
    type: "image/png",
  };

  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: {
      title,
      description,
      url: `${base}${arenaResultPath(scenario.slug, evaluation.code)}`,
      siteName: "نارم",
      locale: "fa_IR",
      type: "website",
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export default async function ArenaResultPage({ params }: ResultPageProps) {
  await connection();
  if (!isFeatureEnabled("arena")) notFound();

  const { scenarioSlug, code } = await params;
  const scenario = getArenaScenario(scenarioSlug);
  const evaluation = scenario ? decodeArenaResult(scenario, code) : null;
  if (!scenario || !evaluation) notFound();

  const resultPath = arenaResultPath(scenario.slug, evaluation.code);
  const scenarioPath = arenaScenarioPath(scenario.slug);
  const nextParam = encodeURIComponent(resultPath);

  let distribution: ArenaScoreDistribution | null = null;
  try {
    distribution = (await getArenaWeekDistribution(scenario.slug)).distribution;
  } catch (error) {
    console.error("[arena-result] weekly distribution unavailable", error);
  }

  const viewer = await getCurrentUser();
  let saved = false;
  if (viewer) {
    try {
      saved = await isArenaResultSaved(viewer.id, evaluation.code);
    } catch (error) {
      console.error("[arena-result] saved state unavailable", error);
    }
  }

  return (
    <div data-testid="arena-result">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/arena"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold text-muted transition hover:bg-surface-2 hover:text-ink"
        >
          <span aria-hidden="true">→</span>
          همهٔ سناریوها
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted">
          <CheckIcon className="size-3.5 text-accent" />
          {scenario.access === "LEARNER"
            ? viewer
              ? "سناریوی یادگیرنده · ذخیرهٔ خودکار در آرنا"
              : "برای ذخیرهٔ خودکار وارد حساب شو"
            : viewer
              ? "تا خودت نخواهی در حساب ذخیره نمی‌شود"
              : "نتیجه در حساب ذخیره نمی‌شود"}
        </span>
      </div>

      <section className="relative isolate mt-3 overflow-hidden rounded-[2rem] border border-inverse-border bg-inverse-bg p-5 text-inverse-text shadow-lift sm:rounded-[2.5rem] sm:p-9">
        <div
          aria-hidden="true"
          className="arcade-grid pointer-events-none absolute inset-0 opacity-45"
        />
        <div
          aria-hidden="true"
          className="console-topline pointer-events-none absolute inset-x-0 top-0 h-px"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -start-24 -top-28 size-80 rounded-full bg-inverse-glow-primary blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -end-24 size-80 rounded-full bg-inverse-glow-success blur-3xl"
        />
        <ArchitectureMotif
          variant="network"
          className="pointer-events-none absolute -end-16 -top-12 hidden h-[120%] w-auto text-inverse-brand/12 lg:block"
        />

        <div className="relative grid gap-5 lg:grid-cols-[1.15fr_0.85fr] lg:items-end lg:gap-7">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex min-h-8 items-center gap-2 rounded-full border border-inverse-border bg-inverse-surface-strong px-3 py-1.5 text-[11px] font-bold text-inverse-brand">
                <SparklesIcon className="size-3.5" />
                Narm Arena · نتیجهٔ شبیه‌سازی
              </span>
              <span className="inline-flex min-h-8 items-center rounded-full border border-inverse-border bg-inverse-surface px-3 py-1.5 text-[11px] font-semibold text-inverse-muted">
                {scenario.title}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-bold leading-[1.4] sm:mt-4 sm:text-4xl">
              {evaluation.verdict.title}
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-7 text-inverse-text-soft sm:leading-8">
              {evaluation.verdict.description}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-2xl border border-inverse-border bg-inverse-surface px-3.5 py-2 text-xs font-bold text-inverse-text-soft">
                <TargetIcon className="size-3.5 text-inverse-success" />
                سبک تصمیم‌گیری: {evaluation.profile.title}
              </span>
              <span className="inline-flex items-center gap-2 rounded-2xl border border-inverse-border bg-inverse-surface px-3.5 py-2 text-xs font-semibold text-inverse-muted">
                <SparkGlyph className="size-3.5 text-inverse-brand" />
                {evaluation.profile.englishTitle}
              </span>
            </div>
          </div>

          <div className="relative rounded-3xl border border-inverse-border bg-inverse-surface p-4 shadow-pop sm:p-5">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-inverse-brand">
                  امتیاز نهایی
                </p>
                <p className="mt-1 flex items-end gap-1.5">
                  <span
                    data-testid="arena-score"
                    className="text-5xl font-bold leading-none sm:text-7xl"
                  >
                    {formatArenaNumber(evaluation.score)}
                  </span>
                  <span className="mb-1.5 text-base font-bold text-inverse-brand">
                    از ۱۰۰
                  </span>
                </p>
              </div>
              <span className="rounded-full bg-inverse-surface-strong px-3 py-1.5 text-[11px] font-bold text-inverse-text-soft ring-1 ring-inset ring-inverse-border">
                {evaluation.profile.title}
              </span>
            </div>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-inverse-surface-strong">
              <div
                className="h-full rounded-full bg-gradient-to-l from-inverse-success to-inverse-brand-strong"
                style={{ width: `${evaluation.score}%` }}
              />
            </div>
            <p className="mt-2 text-xs leading-6 text-inverse-muted">
              {evaluation.profile.tagline}
            </p>
          </div>
        </div>
      </section>

      <ArenaShareActions
        resultPath={resultPath}
        storyPath={arenaCardPath(scenario.slug, evaluation.code, "story", true)}
        squarePath={arenaCardPath(scenario.slug, evaluation.code, "square", true)}
        ogPath={arenaCardPath(scenario.slug, evaluation.code, "og", true)}
        title={`نتیجهٔ من در ${scenario.title} | آرنای نارم`}
        text={`${evaluation.score} از ۱۰۰ در ${scenario.title}. تو هم امتحان کن.`}
      />

      {viewer ? (
        <section
          aria-labelledby="arena-save-title"
          data-testid="arena-save"
          data-saved={saved ? "true" : "false"}
          data-auto={scenario.access === "LEARNER" ? "true" : "false"}
          className="relative mt-4 overflow-hidden rounded-[1.75rem] border border-line bg-surface p-4 shadow-card sm:rounded-[2rem] sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 id="arena-save-title" className="text-sm font-bold text-ink">
                {scenario.access === "LEARNER"
                  ? saved
                    ? "این نتیجه به‌طور خودکار در حساب تو ذخیره شده است"
                    : "این نتیجه در حساب تو ذخیره نشده است"
                  : saved
                    ? "این نتیجه در حساب تو ذخیره شده است"
                    : "ذخیرهٔ این نتیجه در حساب، فقط اگر خودت بخواهی"}
              </h2>
              <p className="mt-1 max-w-2xl text-xs leading-6 text-muted">
                {scenario.access === "LEARNER"
                  ? saved
                    ? "نتیجه‌های سناریوهای یادگیرنده هنگام پایان بازی خودکار در پروفایل تصمیم‌گیری آرنا ذخیره می‌شوند؛ این امتیاز فقط مخصوص آرناست و به XP، استریک یا رتبه وصل نیست."
                    : "نتیجه‌های سناریوهای یادگیرنده فقط وقتی خودت بازی را کامل کنی خودکار ذخیره می‌شوند. برای ثبت این نتیجه، سناریو را یک بار بازی کن."
                  : saved
                    ? "فقط نتیجه‌هایی که خودت ذخیره کرده‌ای در پروفایل تصمیم‌گیری آرنا خلاصه می‌شوند؛ این کار به XP، استریک یا رتبه وصل نیست."
                    : "آرنا به‌طور پیش‌فرض هیچ نتیجه‌ای را در حسابت نگه نمی‌دارد. با ذخیرهٔ اختیاری، همین کد و امتیاز در پروفایل تصمیم‌گیری آرنا نشان داده می‌شود؛ ارزیابی روان‌شناختی یا شغلی نیست و XP یا رتبه نمی‌دهد."}
              </p>
            </div>
            {saved ? (
              <Link
                href="/arena/profile"
                data-testid="arena-profile-link"
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-brand px-4 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
              >
                پروفایل تصمیم‌گیری
                <span aria-hidden="true">←</span>
              </Link>
            ) : scenario.access === "PUBLIC" ? (
              <form action={saveArenaResultAction} className="shrink-0">
                <input type="hidden" name="scenarioSlug" value={scenario.slug} />
                <input type="hidden" name="code" value={evaluation.code} />
                <button
                  type="submit"
                  data-testid="arena-save-button"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl bg-brand px-4 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
                >
                  <CheckIcon className="size-4" />
                  ذخیره در حساب من
                </button>
              </form>
            ) : (
              <Link
                href={scenarioPath}
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-brand px-4 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
              >
                بازی دوباره و ذخیرهٔ خودکار
              </Link>
            )}
          </div>
        </section>
      ) : null}

      <section className="relative mt-4 overflow-hidden rounded-[1.75rem] border border-accent/25 bg-gradient-to-bl from-accent-soft/50 via-surface to-surface p-4 shadow-card sm:flex sm:items-center sm:justify-between sm:gap-4 sm:p-5">
        <div className="relative flex min-w-0 items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink ring-1 ring-inset ring-accent/20">
            <RefreshIcon className="size-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-ink">تو می‌تونی بهترش کنی؟</h2>
            <p className="mt-1 text-xs leading-6 text-muted">
              یک بار دیگر همین بحران را با تصمیم‌های متفاوت بازی کن و نتیجه را مقایسه کن.
            </p>
          </div>
        </div>
        <Link
          data-testid="arena-retry"
          href={scenarioPath}
          className="relative mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-brand px-4 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong sm:mt-0 sm:w-auto sm:shrink-0"
        >
          دوباره بازی کن
          <ArrowLeftIcon className="size-4" />
        </Link>
      </section>

      {distribution ? (
        <ArenaDistribution
          distribution={distribution}
          highlightScore={evaluation.score}
        />
      ) : null}

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-5">
        <div className="min-w-0 space-y-4">
          <section className="relative overflow-hidden rounded-[1.75rem] border border-line bg-surface p-4 shadow-card sm:rounded-[2rem] sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="eyebrow text-xs font-bold text-brand-ink">
                  سبک تصمیم‌گیری
                </p>
                <h2 className="mt-1 text-xl font-bold text-ink">
                  {evaluation.profile.title}
                </h2>
                <p className="mt-1 text-xs font-semibold text-accent-ink">
                  {evaluation.profile.tagline}
                </p>
              </div>
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/20">
                <SparklesIcon className="size-5" />
              </span>
            </div>
            <p className="mt-3 text-sm leading-7 text-ink-soft sm:leading-8">
              {evaluation.profile.description}
            </p>
            <p className="mt-3 rounded-xl border border-dashed border-line-strong bg-surface-2/50 px-3.5 py-2.5 text-xs leading-6 text-muted">
              این سبک فقط بازتاب چهار تصمیم همین سناریوست؛ آزمون روان‌سنجی یا
              ارزیابی شغلی نیست.
            </p>
          </section>

          <section
            aria-labelledby="result-metrics"
            className="rounded-[1.75rem] border border-line bg-surface p-4 shadow-card sm:rounded-[2rem] sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="eyebrow text-xs font-bold text-brand-ink">
                  شاخص‌های نهایی
                </p>
                <h2 id="result-metrics" className="mt-1 text-lg font-bold text-ink">
                  سیستم بعد از تصمیم‌های تو
                </h2>
              </div>
              <span className="rounded-full border border-line bg-surface-2 px-3 py-1 text-[11px] font-semibold text-muted">
                {scenario.title}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              {scenario.metrics.map((metric) => {
                const value = evaluation.metrics[metric.id];
                const health = Math.round(arenaMetricHealth(metric, value) * 100);
                return (
                  <div
                    key={metric.id}
                    className="min-w-0 rounded-2xl border border-line bg-surface-2/45 p-3"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                      <p className="min-w-0 text-xs font-semibold leading-5 text-ink-soft">
                        {metric.label}
                      </p>
                      <p className="text-xs font-bold text-ink sm:text-sm">
                        {formatArenaMetricValue(metric, value)}
                      </p>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`سلامت ${metric.label}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={health}
                      className="mt-2 h-2 overflow-hidden rounded-full bg-surface-3 shadow-[inset_0_1px_2px_rgb(2_6_23/0.18)]"
                    >
                      <div
                        className={`h-full rounded-full ${
                          health >= 70
                            ? "bg-accent"
                            : health >= 40
                              ? "bg-warn"
                              : "bg-danger"
                        }`}
                        style={{ width: `${health}%` }}
                      />
                    </div>
                    <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-muted">
                      <span>سلامت شبیه‌سازی: {formatArenaPercent(health)}</span>
                      <span aria-hidden="true">·</span>
                      <ArenaHealthStatus health={health} />
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          <details className="group rounded-[1.75rem] border border-line bg-surface p-4 shadow-card sm:rounded-[2rem] sm:p-6">
            <summary className="flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
              <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/20">
                <TargetIcon className="size-4" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 id="result-dimensions" className="text-sm font-bold text-ink">
                  ابعاد تصمیم‌گیری
                </h2>
                <p className="text-xs text-muted">
                  نسبت به بهترین انتخاب ممکن در همان بُعد
                </p>
              </div>
              <ChevronDownIcon className="size-4 shrink-0 text-muted transition group-open:rotate-180" />
            </summary>
            <div className="mt-4 space-y-4">
              {evaluation.dimensions.map((dimension) => (
                <div key={dimension.key}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-ink-soft">
                      {dimension.label}
                    </span>
                    <span className="text-xs font-bold text-ink">
                      {formatArenaPercent(dimension.value)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-3 shadow-[inset_0_1px_2px_rgb(2_6_23/0.18)]">
                    <div
                      className="h-full rounded-full bg-gradient-to-l from-brand via-brand-strong to-accent"
                      style={{ width: `${Math.max(2, dimension.value)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </details>

          <section
            aria-labelledby="result-decisions"
            className="rounded-[1.75rem] border border-line bg-surface p-4 shadow-card sm:rounded-[2rem] sm:p-6"
          >
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/20">
                <CheckIcon className="size-4" />
              </span>
              <div>
                <h2 id="result-decisions" className="text-sm font-bold text-ink">
                  مسیر تصمیم‌های تو
                </h2>
                <p className="text-xs text-muted">
                  هر تصمیم را باز کن تا نتیجه و اثرش را ببینی
                </p>
              </div>
            </div>

            <ol className="mt-3 space-y-2">
              {evaluation.steps.map((step, index) => (
                <li
                  key={step.stepId}
                  className="overflow-hidden rounded-2xl border border-line bg-surface-2/40"
                >
                  <details className="group/step">
                    <summary className="flex cursor-pointer list-none items-center gap-3 p-3.5 [&::-webkit-details-marker]:hidden">
                      <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand text-[11px] font-bold text-on-brand">
                        {formatArenaNumber(index + 1)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[11px] font-semibold text-muted">
                          تصمیم {formatArenaNumber(index + 1)}
                        </span>
                        <span className="mt-0.5 block text-sm font-bold text-ink">
                          {step.optionLabel}
                        </span>
                      </span>
                      <ChevronDownIcon className="size-4 shrink-0 text-muted transition group-open/step:rotate-180" />
                    </summary>
                    <div className="border-t border-line px-3.5 pb-3.5 pt-3">
                      <p className="text-xs leading-6 text-muted">{step.prompt}</p>
                      <p className="mt-1 text-xs leading-6 text-ink-soft">
                        {step.outcome}
                      </p>
                      {step.deltas.length > 0 ? (
                        <ul className="mt-2 flex flex-wrap gap-1.5">
                          {step.deltas.map((delta) => (
                            <li
                              key={delta.metricId}
                              className={`rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${
                                delta.improved === true
                                  ? "bg-accent-soft text-accent-ink ring-accent/25"
                                  : delta.improved === false
                                    ? "bg-danger-soft text-danger-ink ring-danger/25"
                                    : "bg-surface-2 text-muted ring-line"
                              }`}
                            >
                              {delta.label}:{" "}
                              {formatArenaMetricDelta(delta, delta.delta)}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </details>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-4 lg:space-y-5">
          <section
            aria-labelledby="result-learn"
            className="rounded-[1.75rem] border border-line bg-surface p-4 shadow-card sm:rounded-[2rem] sm:p-5"
          >
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/20">
                <BookIcon className="size-4" />
              </span>
              <h2 id="result-learn" className="text-sm font-bold text-ink">
                برای فکر کردن بیشتر
              </h2>
            </div>
            <ul className="mt-3 space-y-2">
              {scenario.recommendedLessons.map((lesson) => (
                <li key={lesson.lessonSlug}>
                  <Link
                    href={`/courses/${lesson.courseSlug}/lessons/${lesson.lessonSlug}`}
                    className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line bg-surface-2/40 px-3 py-2 text-xs font-semibold text-ink-soft transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
                  >
                    <span className="min-w-0">{lesson.title}</span>
                    <span aria-hidden="true">←</span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] leading-6 text-muted">
              این درس‌ها بخشی از مسیر یادگیری نارم‌اند و به نتیجهٔ آرنا وابسته
              نیستند.
            </p>
          </section>

          {viewer ? null : (
            <section className="rounded-[1.75rem] border border-dashed border-line-strong bg-surface-2/45 p-4 sm:rounded-[2rem] sm:p-5">
              <h2 className="text-sm font-bold text-ink">
                مسیر یادگیری‌ات را شروع کن
              </h2>
              <p className="mt-1.5 text-xs leading-6 text-muted">
                {scenario.access === "LEARNER"
                  ? "سناریوهای عمومی آرنا بدون حساب کار می‌کنند. این سناریو ویژهٔ حساب یادگیرنده است؛ وارد شو تا بعد از تکمیل درس‌های پیش‌نیاز بازی کنی و نتیجه خودکار در پروفایل آرنای تو ذخیره شود."
                  : "آرنا بدون حساب کار می‌کند. اگر خواستی درس‌های طراحی سیستم را ادامه بدهی، از همین‌جا شروع کن. نتیجهٔ آرنا در حساب ذخیره نمی‌شود."}
              </p>
              <div className="mt-3 grid gap-2">
                <Link
                  href={`/register?next=${nextParam}`}
                  className="inline-flex min-h-12 items-center justify-center rounded-2xl bg-brand px-4 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
                >
                  مسیر یادگیری‌ات را شروع کن
                </Link>
                <Link
                  href={`/login?next=${nextParam}`}
                  className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-semibold text-ink-soft transition hover:border-line-strong hover:bg-surface-2 hover:text-ink"
                >
                  ادامهٔ یادگیری
                </Link>
              </div>
            </section>
          )}

          <section className="rounded-[1.75rem] border border-line bg-surface p-4 shadow-card sm:rounded-[2rem] sm:p-5">
            <h2 className="text-sm font-bold text-ink">مقایسه با دوست</h2>
            <p className="mt-1.5 text-xs leading-6 text-muted">
              لینک نتیجهٔ خودت و دوستت را کنار هم بگذار تا امتیاز و شاخص‌ها را
              مقایسه کنید؛ هیچ داده‌ای از حساب دوستت خوانده نمی‌شود.
            </p>
            <Link
              href="/arena/compare"
              data-testid="arena-compare-link"
              className="mt-3 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-2xl border border-line bg-surface-2/50 px-4 py-2.5 text-sm font-bold text-ink-soft transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
            >
              باز کردن مقایسهٔ آرنا
              <span aria-hidden="true">←</span>
            </Link>
          </section>

          <p className="rounded-2xl border border-line bg-surface px-4 py-3 text-[11px] leading-6 text-muted">
            لینک این نتیجه عمومی است و فقط انتخاب‌های تو را در خود دارد؛ با باز
            کردن دوباره، همان نتیجه از نو محاسبه می‌شود.
          </p>
        </aside>
      </div>

      <ArenaWhatIf
        scenario={scenario}
        originalChoices={evaluation.choices}
        originalScore={evaluation.score}
      />
    </div>
  );
}
