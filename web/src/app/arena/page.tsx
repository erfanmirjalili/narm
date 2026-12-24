import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArchitectureMotif, SparkGlyph } from "@/components/architecture-motif";
import { BrandMark } from "@/components/brand-mark";
import { ArenaDistribution } from "@/components/arena/arena-distribution";
import {
  ArrowLeftIcon,
  BookIcon,
  BoltIcon,
  CheckIcon,
  ClockIcon,
  LayersIcon,
  LockIcon,
  SparklesIcon,
  TargetIcon,
  TrophyIcon,
} from "@/components/icons";
import {
  LEARNER_ARENA_SCENARIOS,
  PUBLIC_ARENA_SCENARIOS,
  featuredArenaScenario,
} from "@/domain/arena/catalog";
import {
  weeklyArenaScenario,
  type ArenaScoreDistribution,
} from "@/domain/arena/weekly";
import { formatFaNumber } from "@/domain/format";
import { isFeatureEnabled } from "@/lib/features";
import { getCurrentUser } from "@/server/auth/guards";
import {
  getLearnerArenaOverview,
  type LearnerArenaOverview,
} from "@/server/services/arena-access";
import { getArenaWeekDistribution } from "@/server/services/arena-aggregate";

export const metadata: Metadata = {
  title: "آرنای نارم | بازی بحران طراحی سیستم",
  description:
    "شش بحران واقعی طراحی سیستم: دو سناریوی عمومی بدون ثبت‌نام و چهار سناریوی یادگیرنده که بعد از تکمیل درس‌ها باز می‌شوند. چهار تصمیم در هر سناریو و حدود سه دقیقه.",
  openGraph: {
    title: "آرنای نارم | بازی بحران طراحی سیستم",
    description:
      "دو بحران عمومی بدون ثبت‌نام و چهار سناریوی یادگیرنده وابسته به درس‌ها. بدون XP، فقط تصمیم‌های تو.",
    siteName: "نارم",
    locale: "fa_IR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "آرنای نارم | بازی بحران طراحی سیستم",
    description:
      "دو بحران عمومی بدون ثبت‌نام و چهار سناریوی یادگیرنده وابسته به درس‌ها. چهار تصمیم در هر سناریو.",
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
    title: "دو مسیر بازی",
    text: "دو سناریوی عمومی بدون حساب برای شروع سریع، و چهار سناریوی یادگیرنده که بعد از تکمیل درس‌های لازم باز می‌شوند.",
  },
  {
    icon: ClockIcon,
    title: "حدود سه دقیقه",
    text: "زمان‌سنج اجباری نیست؛ می‌توانی فکر کنی و بعد تصمیم بگیری.",
  },
];

const scenarioCardClass =
  "rise-in surface-lift group relative isolate flex flex-col overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card hover:border-brand/40";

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

  const viewer = await getCurrentUser();
  let learnerOverview: LearnerArenaOverview | null = null;
  if (viewer) {
    try {
      learnerOverview = await getLearnerArenaOverview(viewer.id);
    } catch (error) {
      console.error("[arena-hub] learner overview unavailable", error);
    }
  }

  const arenaPath = "/arena";
  const loginHref = `/login?next=${encodeURIComponent(arenaPath)}`;
  const registerHref = `/register?next=${encodeURIComponent(arenaPath)}`;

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
                {PUBLIC_ARENA_SCENARIOS.length.toLocaleString("fa-IR")} سناریوی عمومی بدون ثبت‌نام
              </span>
            </div>

            <h1 className="mt-5 text-3xl font-bold leading-[1.35] sm:text-5xl sm:leading-[1.25]">
              آرنای نارم
              <span className="mt-2 block text-gradient-brand">
                بحران را مدیریت کن
              </span>
            </h1>

            <p className="mt-5 max-w-xl text-sm leading-8 text-inverse-text-soft sm:text-base">
              {PUBLIC_ARENA_SCENARIOS.length.toLocaleString("fa-IR")} سناریوی عمومی
              برای بازی بدون حساب، و{" "}
              {LEARNER_ARENA_SCENARIOS.length.toLocaleString("fa-IR")} سناریوی
              یادگیرنده که بعد از تکمیل درس‌های مشخص باز می‌شوند. چهار تصمیم در
              هر سناریو، نتیجهٔ ۰ تا ۱۰۰، بدون XP و بدون زمان‌سنج اجباری.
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
                دیدن سناریوهای عمومی
              </Link>
              <Link
                href="#learner-scenarios"
                className="inline-flex min-h-12 items-center rounded-2xl border border-inverse-border bg-inverse-surface px-5 py-3 text-sm font-semibold text-inverse-text-soft transition hover:bg-inverse-surface-strong hover:text-inverse-text"
              >
                سناریوهای یادگیرنده
              </Link>
            </div>

            <ul className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-inverse-muted">
              <li className="inline-flex items-center gap-1.5">
                <CheckIcon className="size-3.5 text-inverse-success" />
                {PUBLIC_ARENA_SCENARIOS.length.toLocaleString("fa-IR")} سناریوی عمومی
              </li>
              <li className="inline-flex items-center gap-1.5">
                <CheckIcon className="size-3.5 text-inverse-success" />
                {LEARNER_ARENA_SCENARIOS.length.toLocaleString("fa-IR")} سناریوی یادگیرنده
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
              عمومی: بدون ذخیره در حساب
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
              هر هفته یک سناریوی عمومی انتخاب می‌شود تا بدون حساب هم بتوانی
              شرکت کنی و نتیجه‌ات را با بقیه مقایسه کنی. نتیجه در حسابت ذخیره
              نمی‌شود؛ فقط امتیاز به‌صورت ناشناس و تجمیعی برای توزیع همین هفته
              شمرده می‌شود.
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
              <ArenaDistribution distribution={weeklyDistribution} compact />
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
              بدون حساب کاربری
            </p>
            <h2 id="scenarios" className="mt-2 text-xl font-bold text-ink sm:text-2xl">
              سناریوهای عمومی
            </h2>
            <p className="mt-2 text-sm leading-7 text-muted">
              همین حالا بدون ثبت‌نام بازی کن؛ نتیجه در حساب ذخیره نمی‌شود و
              می‌توانی لینکش را با دوستانت به اشتراک بگذاری. اگر حساب داشته
              باشی، می‌توانی نتیجه را در صفحهٔ نتیجه به‌صورت اختیاری ذخیره کنی.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold text-muted">
              {PUBLIC_ARENA_SCENARIOS.length.toLocaleString("fa-IR")} سناریو · هر کدام ۴ تصمیم
            </span>
            <Link
              href="/arena/compare"
              data-testid="arena-hub-compare-link"
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-brand/25 bg-brand-soft px-3.5 py-1.5 text-[11px] font-bold text-brand-ink transition hover:bg-brand-soft/70"
            >
              <LayersIcon className="size-3.5" />
              مقایسهٔ نتیجه‌ها
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {PUBLIC_ARENA_SCENARIOS.map((scenario, index) => (
            <article
              key={scenario.slug}
              data-testid="arena-scenario-card"
              data-slug={scenario.slug}
              data-access={scenario.access}
              data-locked="false"
              className={scenarioCardClass}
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
                    عمومی
                  </span>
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
                  {scenario.steps.length} تصمیم · بدون ذخیره در حساب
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

      <section
        aria-labelledby="learner-scenarios"
        data-testid="arena-learner-section"
        className="mt-12"
        id="learner-scenarios"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="max-w-2xl">
            <p className="eyebrow inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent-soft px-3 py-1 text-[11px] font-bold text-accent-ink">
              <TrophyIcon className="size-3" />
              مسیر یادگیرنده
            </p>
            <h2
              id="learner-scenarios"
              className="mt-2 text-xl font-bold text-ink sm:text-2xl"
            >
              سناریوهای یادگیرنده
            </h2>
            <p className="mt-2 text-sm leading-7 text-muted">
              سه سناریوی موضوعی و یک سناریوی جامع، هر کدام گره‌خورده به تکمیل
              درس‌های مشخص. نتیجه‌ها خودکار فقط در پروفایل آرنای تو ذخیره
              می‌شوند و امتیاز آرنا به XP، استریک، پت یا رتبهٔ یادگیری وصل
              نیست.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-line bg-surface px-3 py-1.5 text-[11px] font-semibold text-muted">
              {LEARNER_ARENA_SCENARIOS.length.toLocaleString("fa-IR")} سناریو · ۳ موضوعی + ۱ جامع
            </span>
            {viewer ? (
              <Link
                href="/arena/profile"
                data-testid="arena-hub-profile-link"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-brand/25 bg-brand-soft px-3.5 py-1.5 text-[11px] font-bold text-brand-ink transition hover:bg-brand-soft/70"
              >
                <TrophyIcon className="size-3.5" />
                پروفایل تصمیم‌گیری آرنا
              </Link>
            ) : null}
          </div>
        </div>

        {!viewer ? (
          <div
            data-testid="arena-guest-cta"
            className="relative mt-5 flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-[1.75rem] border border-dashed border-line-strong bg-surface-2/50 p-4 sm:p-5"
          >
            <div className="min-w-0 max-w-2xl">
              <p className="inline-flex items-center gap-1.5 text-sm font-bold text-ink">
                <LockIcon className="size-4 text-accent-ink" />
                برای بازی سناریوهای یادگیرنده وارد حسابت شو
              </p>
              <p className="mt-1.5 text-xs leading-6 text-muted">
                بعد از تکمیل درس‌های پیش‌نیاز هر سناریو، باز می‌شود و نتیجه‌ات
                هنگام بازی خودکار در پروفایل آرنای تو ذخیره می‌شود. سناریوهای
                عمومی همچنان بدون حساب در دسترس‌اند.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={loginHref}
                className="inline-flex min-h-11 items-center rounded-2xl bg-brand px-4 py-2.5 text-xs font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
              >
                ورود به حساب
              </Link>
              <Link
                href={registerHref}
                className="inline-flex min-h-11 items-center rounded-2xl border border-line bg-surface px-4 py-2.5 text-xs font-bold text-ink-soft transition hover:border-line-strong hover:bg-surface-2 hover:text-ink"
              >
                ساخت حساب
              </Link>
            </div>
          </div>
        ) : null}

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {LEARNER_ARENA_SCENARIOS.map((scenario, index) => {
            const access = learnerOverview?.accessBySlug[scenario.slug] ?? null;
            const record = learnerOverview?.recordsBySlug[scenario.slug] ?? null;
            const unlocked = viewer ? Boolean(access?.unlocked) : false;
            const locked = !unlocked;
            const remainingLessons =
              viewer && access ? access.remainingLessons : scenario.requiredLessons;
            const remainingCount = remainingLessons.length;
            const completedCount = access?.completedCount ?? 0;
            const totalRequired = scenario.requiredLessons.length;
            const loginTarget = `/login?next=${encodeURIComponent(`/arena/${scenario.slug}`)}`;
            const firstRemaining = remainingLessons[0];

            return (
              <article
                key={scenario.slug}
                data-testid="arena-scenario-card"
                data-slug={scenario.slug}
                data-access={scenario.access}
                data-kind={scenario.kind}
                data-locked={locked ? "true" : "false"}
                className={`${scenarioCardClass} ${
                  locked ? "border-line bg-surface-2/35" : ""
                }`}
                style={{
                  animationDelay: `${(index + PUBLIC_ARENA_SCENARIOS.length) * 60}ms`,
                }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-accent/60 to-transparent"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-6 -start-2 text-[5rem] font-bold leading-none text-ink/[0.035]"
                >
                  {String(index + 1).replace(/\d/g, (digit) =>
                    "۰۱۲۳۴۵۶۷۸۹"[Number(digit)] ?? digit,
                  )}
                </span>
                <div className="relative flex items-start justify-between gap-2">
                  <span
                    className={`grid size-11 place-items-center rounded-2xl ring-1 ring-inset shadow-soft ${
                      locked
                        ? "bg-warn-soft text-warn-ink ring-warn/25"
                        : "bg-gradient-to-br from-accent-soft to-surface-2 text-accent-ink ring-accent/20"
                    }`}
                  >
                    {locked ? (
                      <LockIcon className="size-5" />
                    ) : (
                      <TrophyIcon className="size-5" />
                    )}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full border border-accent/25 bg-accent-soft px-2.5 py-1 text-[10px] font-bold text-accent-ink">
                      {scenario.kind === "CUMULATIVE" ? "جامع" : "موضوعی"}
                    </span>
                    {locked ? (
                      <span
                        data-testid="arena-lock-badge"
                        className="inline-flex items-center gap-1 rounded-full border border-warn/30 bg-warn-soft px-2.5 py-1 text-[10px] font-bold text-warn-ink"
                      >
                        <LockIcon className="size-3" />
                        {viewer ? "قفل" : "نیاز به ورود"}
                      </span>
                    ) : (
                      <span className="rounded-full border border-accent/30 bg-accent-soft px-2.5 py-1 text-[10px] font-bold text-accent-ink">
                        باز شد
                      </span>
                    )}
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
                <p className="relative mt-2 text-sm leading-7 text-muted">
                  {scenario.summary}
                </p>

                {unlocked ? (
                  <div className="relative mt-4 rounded-2xl border border-accent/25 bg-accent-soft/40 px-3.5 py-3">
                    {record && record.bestScore !== null ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-bold text-accent-ink">
                            بهترین امتیاز آرنای تو
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-ink">
                            {formatFaNumber(record.bestScore)} از ۱۰۰ ·{" "}
                            {formatFaNumber(record.attempts)} تلاش
                          </p>
                        </div>
                        {record.latest ? (
                          <Link
                            href={`/arena/result/${scenario.slug}/${record.latest.code}`}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-accent/30 bg-surface px-3 py-2 text-[11px] font-bold text-accent-ink transition hover:bg-accent-soft"
                          >
                            آخرین نتیجه
                            <ArrowLeftIcon className="size-3.5" />
                          </Link>
                        ) : null}
                      </div>
                    ) : (
                      <p className="text-xs font-semibold leading-6 text-accent-ink">
                        همهٔ {formatFaNumber(totalRequired)} درس پیش‌نیاز کامل
                        شده است؛ آمادهٔ بازی هستی.
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="relative mt-4 rounded-2xl border border-dashed border-line-strong bg-surface/70 px-3.5 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="inline-flex items-center gap-1.5 text-xs font-bold text-warn-ink">
                        <BookIcon className="size-3.5" />
                        {viewer
                          ? `${formatFaNumber(remainingCount)} درس باقی‌مانده`
                          : `${formatFaNumber(remainingCount)} درس پیش‌نیاز`}
                      </p>
                      {viewer ? (
                        <span className="text-[10px] font-semibold text-muted">
                          {formatFaNumber(completedCount)} از{" "}
                          {formatFaNumber(totalRequired)} کامل شده
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-muted">
                          برای دیدن وضعیتت وارد شو
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 text-[11px] leading-6 text-muted">
                      {viewer
                        ? "برای باز شدن این سناریو، درس‌های زیر را کامل کن:"
                        : "این سناریو بعد از تکمیل درس‌های زیر برای حساب تو باز می‌شود:"}
                    </p>
                    <ul className="mt-2 grid gap-1.5">
                      {remainingLessons.map((lesson) => (
                        <li key={`${lesson.courseSlug}/${lesson.lessonSlug}`}>
                          <Link
                            href={`/courses/${lesson.courseSlug}/lessons/${lesson.lessonSlug}`}
                            data-testid="arena-required-lesson"
                            className="flex min-h-10 items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-[11px] font-semibold text-ink-soft transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
                          >
                            <span className="min-w-0">{lesson.title}</span>
                            <span aria-hidden="true" className="shrink-0">
                              ←
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="relative mt-4 flex items-center justify-between gap-2 border-t border-line pt-4">
                  <span className="text-[11px] font-medium text-muted">
                    {unlocked
                      ? "نتیجه خودکار در پروفایل آرنا ذخیره می‌شود"
                      : "امتیاز و پیشرفت فقط مخصوص آرناست"}
                  </span>
                  {unlocked ? (
                    <Link
                      href={`/arena/${scenario.slug}`}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-bold text-on-brand transition hover:bg-brand-strong"
                      aria-label={`شروع سناریوی ${scenario.title}`}
                    >
                      {record ? "بازی دوباره" : "شروع"}
                      <ArrowLeftIcon className="size-3.5" />
                    </Link>
                  ) : viewer ? (
                    <Link
                      href={
                        firstRemaining
                          ? `/courses/${firstRemaining.courseSlug}/lessons/${firstRemaining.lessonSlug}`
                          : "/courses/system-design-basics"
                      }
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-brand/30 bg-brand-soft px-3.5 py-2 text-xs font-bold text-brand-ink transition hover:bg-brand-soft/70"
                      aria-label={`رفتن به درس‌های پیش‌نیاز ${scenario.title}`}
                    >
                      رفتن به درس‌ها
                      <ArrowLeftIcon className="size-3.5" />
                    </Link>
                  ) : (
                    <Link
                      href={loginTarget}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-brand/30 bg-brand-soft px-3.5 py-2 text-xs font-bold text-brand-ink transition hover:bg-brand-soft/70"
                      aria-label={`ورود برای باز کردن ${scenario.title}`}
                    >
                      ورود برای باز کردن
                      <ArrowLeftIcon className="size-3.5" />
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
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
          <div className="max-w-2xl">
            <p className="eyebrow text-[11px] font-bold text-brand-ink">
              یک بازی، نه یک آزمون
            </p>
            <h2 className="mt-1 text-lg font-bold text-ink sm:text-xl">
              نتیجهٔ تو فقط بازتاب تصمیم‌های همین شبیه‌سازی است
            </h2>
            <p className="mt-2 text-sm leading-7 text-muted">
              آرنا آزمون روان‌سنجی یا ارزیابی شغلی نیست و به XP، استریک، پت یا
              کوئست دست نمی‌زند. سناریوهای عمومی بدون حساب و بدون ذخیره در
              حساب‌اند؛ نتیجهٔ سناریوهای یادگیرنده خودکار و فقط در پروفایل آرنای
              تو ذخیره می‌شود.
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
