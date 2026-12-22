import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArchitectureMotif, SparkGlyph } from "@/components/architecture-motif";
import { BrandMark } from "@/components/brand-mark";
import { ArenaDistribution } from "@/components/arena/arena-distribution";
import {
  ArrowLeftIcon,
  BoltIcon,
  CheckIcon,
  ClockIcon,
  LayersIcon,
  SparklesIcon,
  TargetIcon,
} from "@/components/icons";
import { ARENA_SCENARIOS, featuredArenaScenario } from "@/domain/arena/catalog";
import {
  weeklyArenaScenario,
  type ArenaScoreDistribution,
} from "@/domain/arena/weekly";
import { isFeatureEnabled } from "@/lib/features";
import { getArenaWeekDistribution } from "@/server/services/arena-aggregate";

export const metadata: Metadata = {
  title: "آرنای نارم | بازی بحران طراحی سیستم",
  description:
    "چهار بحران واقعی طراحی سیستم، چهار تصمیم در هر سناریو و حدود سه دقیقه. بدون ثبت‌نام بازی کن و نتیجه‌ات را با دوستانت به اشتراک بگذار.",
  openGraph: {
    title: "آرنای نارم | بازی بحران طراحی سیستم",
    description:
      "چهار بحران واقعی طراحی سیستم، چهار تصمیم در هر سناریو. بدون ثبت‌نام، بدون XP، فقط تصمیم‌های تو.",
    siteName: "نارم",
    locale: "fa_IR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "آرنای نارم | بازی بحران طراحی سیستم",
    description:
      "چهار بحران واقعی طراحی سیستم، چهار تصمیم در هر سناریو. بدون ثبت‌نام بازی کن.",
  },
};

const rules = [
  {
    icon: TargetIcon,
    title: "چهار تصمیم",
    text: "در هر سناریو چهار نقطهٔ تصمیم داری؛ هر انتخاب شاخص‌های سیستم را تغییر می‌دهد.",
  },
  {
    icon: LayersIcon,
    title: "چهار بحران",
    text: "هم‌زمانی فروش بلیت، ترافیک فروش ویژه، پیام‌های تکراری صف و یک کلید داغ؛ هر کدام یک دنیای متفاوت.",
  },
  {
    icon: ClockIcon,
    title: "حدود سه دقیقه",
    text: "زمان‌سنج اجباری نیست؛ می‌توانی فکر کنی و بعد تصمیم بگیری.",
  },
];

export default async function ArenaHubPage() {
  await connection();
  if (!isFeatureEnabled("arena")) notFound();

  const featured = featuredArenaScenario();
  const weekly = weeklyArenaScenario(new Date());
  let weeklyDistribution: ArenaScoreDistribution | null = null;
  try {
    weeklyDistribution = (await getArenaWeekDistribution(weekly.scenario.slug))
      .distribution;
  } catch (error) {
    // The Arena stays fully playable even if aggregate stats are unavailable.
    console.error("[arena-hub] weekly distribution unavailable", error);
  }

  return (
    <div data-testid="arena-hub">
      <section className="relative isolate overflow-hidden rounded-[2.5rem] border border-inverse-border bg-inverse-bg p-6 text-inverse-text shadow-lift sm:p-10 lg:p-12">
        <div
          aria-hidden="true"
          className="arcade-grid pointer-events-none absolute inset-0 opacity-50"
        />
        <div
          aria-hidden="true"
          className="console-topline pointer-events-none absolute inset-x-0 top-0 h-px"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-24 -top-28 size-80 rounded-full bg-inverse-glow-primary blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -start-20 size-72 rounded-full bg-inverse-glow-success blur-3xl"
        />
        <ArchitectureMotif
          variant="network"
          className="pointer-events-none absolute -end-16 -top-10 hidden h-[115%] w-auto text-inverse-brand/15 lg:block"
        />

        <div className="relative grid items-center gap-9 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex min-h-9 items-center gap-2 rounded-full border border-inverse-border bg-inverse-surface-strong px-3.5 py-1.5 text-[11px] font-bold text-inverse-brand">
                <SparklesIcon className="size-3.5" />
                Narm Arena
              </span>
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-inverse-border bg-inverse-surface px-3 py-1.5 text-[11px] font-semibold text-inverse-muted">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-inverse-success" />
                بدون ثبت‌نام
              </span>
            </div>

            <h1 className="mt-5 text-3xl font-bold leading-[1.35] sm:text-5xl sm:leading-[1.25]">
              آرنای نارم
              <span className="mt-2 block text-gradient-brand">
                بحران را مدیریت کن
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-8 text-inverse-text-soft sm:text-base">
              {ARENA_SCENARIOS.length.toLocaleString("fa-IR")} سناریوی واقعی طراحی
              سیستم، چهار تصمیم در هر کدام و یک نتیجهٔ ۰ تا ۱۰۰. بدون حساب کاربری،
              بدون XP و بدون زمان‌سنج اجباری.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href={`/arena/${featured.slug}`}
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-accent px-6 py-3 text-sm font-bold text-on-accent shadow-[0_16px_34px_-20px_color-mix(in_srgb,var(--success)_95%,transparent)] transition hover:brightness-105"
              >
                شروع «{featured.title}»
                <ArrowLeftIcon className="size-4" />
              </Link>
              <Link
                href="#scenarios"
                className="inline-flex min-h-12 items-center rounded-2xl border border-inverse-border bg-inverse-surface px-5 py-3 text-sm font-semibold text-inverse-text-soft transition hover:bg-inverse-surface-strong hover:text-inverse-text"
              >
                دیدن همهٔ سناریوها
              </Link>
            </div>

            <ul className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-inverse-muted">
              <li className="inline-flex items-center gap-1.5">
                <CheckIcon className="size-3.5 text-inverse-success" />
                {ARENA_SCENARIOS.length.toLocaleString("fa-IR")} سناریو
              </li>
              <li className="inline-flex items-center gap-1.5">
                <CheckIcon className="size-3.5 text-inverse-success" />
                ۴ تصمیم در هر سناریو
              </li>
              <li className="inline-flex items-center gap-1.5">
                <CheckIcon className="size-3.5 text-inverse-success" />
                نتیجهٔ قابل اشتراک
              </li>
            </ul>
          </div>

          <div aria-hidden="true" className="relative mx-auto w-full max-w-sm">
            <div className="relative overflow-hidden rounded-[2rem] border border-inverse-border bg-inverse-surface p-5 shadow-2xl ring-1 ring-inset ring-inverse-border">
              <div className="arcade-grid pointer-events-none absolute inset-0 opacity-40" />
              <div className="relative">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="grid size-8 place-items-center rounded-xl bg-inverse-brand/20 text-inverse-brand ring-1 ring-inset ring-inverse-border">
                      <BrandMark className="size-4" />
                    </span>
                    <p className="text-sm font-bold">وضعیت بحران</p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-inverse-surface-strong px-2.5 py-1 text-[10px] font-bold text-inverse-text-soft ring-1 ring-inset ring-inverse-border">
                    <span className="size-1.5 motion-safe:animate-pulse rounded-full bg-danger" />
                    در جریان
                  </span>
                </div>

                <div className="mt-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[10px] text-inverse-muted">امتیاز سلامت</p>
                    <p className="mt-1 text-5xl font-bold leading-none">۵۸</p>
                  </div>
                  <span className="rounded-2xl bg-inverse-surface-strong px-3 py-2 text-[11px] font-bold text-inverse-brand">
                    تصمیم ۲ از ۴
                  </span>
                </div>

                <div className="mt-5 space-y-3">
                  {[
                    ["زمان پاسخ", 62, "bg-warn"],
                    ["بار سیستم", 38, "bg-danger"],
                    ["درستی داده", 84, "bg-inverse-success"],
                  ].map(([label, value, tone]) => (
                    <div key={label as string}>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-inverse-muted">{label}</span>
                        <span className="font-bold text-inverse-text-soft">
                          {value}٪
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-inverse-surface-strong">
                        <div
                          className={`h-full rounded-full ${tone}`}
                          style={{ width: `${value}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-5 rounded-2xl bg-inverse-surface-strong p-3 ring-1 ring-inset ring-inverse-border">
                  <p className="text-[10px] font-semibold text-inverse-brand">
                    تصمیم بعدی
                  </p>
                  <p className="mt-1 text-sm font-bold leading-6">
                    صف ورودی بسازی یا ظرفیت را بالا ببری؟
                  </p>
                </div>
              </div>
            </div>
            <div className="float-soft absolute -bottom-4 -start-2 hidden items-center gap-2 rounded-2xl border border-inverse-border bg-inverse-surface px-3 py-2 text-[11px] font-bold text-inverse-text shadow-pop sm:flex">
              <SparkGlyph className="size-3.5 text-inverse-success" />
              بدون ذخیره در حساب
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="weekly-title"
        data-testid="arena-weekly"
        className="relative mt-8 overflow-hidden rounded-[2rem] border border-accent/30 bg-gradient-to-bl from-accent-soft/60 via-surface to-surface p-5 shadow-card sm:p-7"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-accent/10 blur-3xl"
        />
        <div className="relative grid gap-5 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-surface/80 px-3 py-1 text-[11px] font-bold text-accent-ink">
              <SparklesIcon className="size-3.5" />
              چالش مشترک این هفته
            </p>
            <h2
              id="weekly-title"
              className="mt-3 text-xl font-bold leading-[1.45] text-ink sm:text-2xl"
            >
              این هفته همه یک بحران را بازی می‌کنند
            </h2>
            <p className="mt-1.5 text-sm font-bold text-accent-ink">
              {weekly.scenario.title} · {weekly.scenario.hook}
            </p>
            <p className="mt-2 max-w-xl text-sm leading-7 text-muted">
              {weekly.scenario.summary}
            </p>
            <p className="mt-2 text-xs leading-6 text-muted">
              هر هفته یک سناریوی مشترک انتخاب می‌شود تا نتیجه‌ات را با بقیه
              مقایسه کنی. نتیجه در حسابت ذخیره نمی‌شود؛ فقط امتیاز به‌صورت
              ناشناس و تجمیعی برای توزیع همین هفته شمرده می‌شود.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Link
                href={`/arena/${weekly.scenario.slug}`}
                data-testid="arena-weekly-cta"
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-brand px-5 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
              >
                شروع چالش هفته
                <ArrowLeftIcon className="size-4" />
              </Link>
              <span className="text-xs font-medium text-muted">
                هفتهٔ جدید، سناریوی جدید
              </span>
            </div>
          </div>

          <div className="min-w-0">
            {weeklyDistribution ? (
              <ArenaDistribution
                distribution={weeklyDistribution}
                compact
              />
            ) : (
              <div className="rounded-2xl border border-dashed border-line-strong bg-surface/85 p-4 text-xs leading-6 text-muted">
                توزیع امتیاز این هفته وقتی نمایش داده می‌شود که حداقل ۵ نفر
                چالش را بازی کرده باشند. هیچ نام، حساب یا انتخاب فردی در این
                آمار ذخیره نمی‌شود.
              </div>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="scenarios" className="mt-12" id="scenarios">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="max-w-2xl">
            <p className="eyebrow inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand-soft px-3 py-1 text-[11px] font-bold text-brand-ink">
              <SparkGlyph className="size-3" />
              انتخاب بحران
            </p>
            <h2 id="scenarios" className="mt-2 text-xl font-bold text-ink sm:text-2xl">
              کدام سیستم را نجات می‌دهی؟
            </h2>
            <p className="mt-2 text-sm leading-7 text-muted">
              هر سناریو یک داستان کوتاه است؛ هیچ گزینه‌ای از قبل «درست» علامت
              نخورده و هر انتخاب یک معامله دارد.
            </p>
          </div>
          <span className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold text-muted">
            {ARENA_SCENARIOS.length.toLocaleString("fa-IR")} سناریو · هر کدام ۴ تصمیم
          </span>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ARENA_SCENARIOS.map((scenario, index) => (
            <article
              key={scenario.slug}
              data-testid="arena-scenario-card"
              className="rise-in surface-lift group relative isolate flex flex-col overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card hover:border-brand/40"
              style={{ animationDelay: `${index * 60}ms` }}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-brand/60 to-transparent"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-6 -start-2 text-[5rem] font-bold leading-none text-ink/[0.035]"
              >
                ۰{index + 1}
              </span>
              <div className="relative flex items-start justify-between gap-2">
                <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-soft to-surface-2 text-brand-ink ring-1 ring-inset ring-brand/20 shadow-soft">
                  <TargetIcon className="size-5" />
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {scenario.slug === weekly.scenario.slug ? (
                    <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[10px] font-bold text-accent-ink ring-1 ring-inset ring-accent/25">
                      چالش هفته
                    </span>
                  ) : null}
                  <span className="rounded-full border border-line bg-surface-2 px-2.5 py-1 text-[10px] font-bold text-muted">
                    {scenario.durationLabel}
                  </span>
                </div>
              </div>
              <p className="relative mt-4 text-[10px] font-bold tracking-wide text-brand-ink">
                {scenario.englishTitle}
              </p>
              <h3 className="relative mt-1 text-lg font-bold text-ink">
                {scenario.title}
              </h3>
              <p className="relative mt-1 text-xs font-semibold text-accent-ink">
                {scenario.hook}
              </p>
              <p className="relative mt-2 flex-1 text-sm leading-7 text-muted">
                {scenario.summary}
              </p>
              <div className="relative mt-4 flex items-center justify-between gap-2 border-t border-line pt-4">
                <span className="text-[11px] font-medium text-muted">
                  {scenario.steps.length} تصمیم · نتیجهٔ ۰ تا ۱۰۰
                </span>
                <Link
                  href={`/arena/${scenario.slug}`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-bold text-on-brand transition hover:bg-brand-strong"
                  aria-label={`شروع سناریوی ${scenario.title}`}
                >
                  شروع
                  <ArrowLeftIcon className="size-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="rules" className="mt-12">
        <div className="flex items-center gap-2.5">
          <span className="grid size-5 place-items-center rounded-lg bg-brand-soft ring-1 ring-inset ring-brand/25">
            <BoltIcon className="size-3 text-brand-ink" />
          </span>
          <h2 id="rules" className="text-lg font-bold text-ink">
            چطور کار می‌کند؟
          </h2>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {rules.map((rule) => (
            <article
              key={rule.title}
              className="relative overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-card"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/20">
                <rule.icon className="size-4" />
              </span>
              <h3 className="mt-3 text-sm font-bold text-ink">{rule.title}</h3>
              <p className="mt-1.5 text-xs leading-6 text-muted">{rule.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="relative mt-12 overflow-hidden rounded-[2rem] border border-line bg-surface-2/60 p-6 shadow-card sm:p-8">
        <div
          aria-hidden="true"
          className="dot-grid pointer-events-none absolute inset-0 opacity-25"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl">
            <p className="eyebrow text-[11px] font-bold text-brand-ink">
              یک بازی، نه یک آزمون
            </p>
            <h2 className="mt-1 text-lg font-bold text-ink sm:text-xl">
              نتیجهٔ تو فقط بازتاب تصمیم‌های همین شبیه‌سازی است
            </h2>
            <p className="mt-2 text-sm leading-7 text-muted">
              آرنا آزمون روان‌سنجی یا ارزیابی شغلی نیست و به XP، استریک یا پت
              دست نمی‌زند. نتیجه در حساب ذخیره نمی‌شود؛ لینک نتیجه فقط همان
              انتخاب‌ها را بازسازی می‌کند.
            </p>
          </div>
          <Link
            href={`/arena/${featured.slug}`}
            className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-brand px-5 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
          >
            اولین بحران را شروع کن
            <ArrowLeftIcon className="size-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
