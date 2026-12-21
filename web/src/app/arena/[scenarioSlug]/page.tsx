import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArchitectureMotif, SparkGlyph } from "@/components/architecture-motif";
import { ArenaRunner } from "@/components/arena/arena-runner";
import {
  ArrowLeftIcon,
  CheckIcon,
  ClockIcon,
  SparklesIcon,
  TargetIcon,
} from "@/components/icons";
import { getArenaScenario } from "@/domain/arena/catalog";
import { formatArenaMetricValue } from "@/domain/arena/format";
import { isFeatureEnabled } from "@/lib/features";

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

  return {
    title: `${scenario.title} | آرنای نارم`,
    description: `${scenario.summary} ${scenario.steps.length} تصمیم، بدون ثبت‌نام و بدون زمان‌سنج.`,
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

  return (
    <div data-testid="arena-scenario">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/arena"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold text-muted transition hover:bg-surface-2 hover:text-ink"
        >
          <span aria-hidden="true">→</span>
          همهٔ سناریوها
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold text-muted">
          <CheckIcon className="size-3.5 text-accent" />
          بدون ثبت‌نام · بدون XP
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
                نتیجه در حساب ذخیره نمی‌شود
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
        <ArenaRunner scenario={scenario} />
      </div>

      <section className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-line-strong bg-surface-2/40 px-4 py-3 text-xs leading-6 text-muted">
        <p>
          آرنا یک بازی تصمیم‌گیری است، نه آزمون روان‌سنجی یا ارزیابی شغلی. هیچ
          XP، استریک، پت یا کوئستی تغییر نمی‌کند.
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
