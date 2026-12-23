import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ComponentType, ReactNode } from "react";
import { requireUser } from "@/server/auth/guards";
import { getDashboardData } from "@/server/db/dashboard";
import { getDailyStatus } from "@/server/db/daily";
import { getPlacementSummary } from "@/server/db/placement";
import { getReviewSummary } from "@/server/db/review";
import { getMasteryMap } from "@/server/db/mastery";
import { MASTERY_LABEL } from "@/domain/learning/mastery";
import { getBadgeLibrary } from "@/server/db/badges";
import { getQuestBoard } from "@/server/db/quests";
import { getAdaptiveSummary } from "@/server/db/adaptive";
import { getCasesSummary, type CasesSummary } from "@/server/db/cases";
import { isFeatureEnabled } from "@/lib/features";
import {
  getOrCreateDailyPetMistake,
  type PetMistakeView,
} from "@/server/services/pet-mistakes";
import { getPetView } from "@/server/services/pet";
import type { CompanionView } from "@/domain/companion";
import { pickNextStep } from "@/domain/gamification/adaptive";
import { xpForLevel, xpIntoLevel, xpToNextLevel } from "@/domain/gamification/rules";
import { formatFaDate, formatFaNumber } from "@/domain/format";
import { ProgressBar } from "@/components/progress-bar";
import { XpAmount } from "@/components/xp-amount";
import { getWeeklyPlan } from "@/server/services/weekly-plan";
import { WeeklyPlanCard, type WeeklyPlanMessage } from "@/components/weekly-plan-card";
import { InfoHint, PageHeader, SectionHeader } from "@/components/ui";
import { ArchitectureMotif, SparkGlyph } from "@/components/architecture-motif";
import { PixelPet } from "@/components/pixel-pet";
import {
  AwardIcon,
  BoltIcon,
  BookIcon,
  ChartIcon,
  CheckIcon,
  FlameIcon,
  LayersIcon,
  PawIcon,
  SparklesIcon,
  TargetIcon,
  TrophyIcon,
} from "@/components/icons";

export const metadata: Metadata = {
  title: "پیشرفت من",
};

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "brand",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: ComponentType<{ className?: string }>;
  tone?: "brand" | "accent" | "warn";
}) {
  const tones = {
    brand: "bg-brand-soft text-brand-ink ring-brand/20",
    accent: "bg-accent-soft text-accent-ink ring-accent/20",
    warn: "bg-warn-soft text-warn-ink ring-warn/20",
  } as const;
  const bars = {
    brand: "from-brand via-brand-strong to-accent",
    accent: "from-accent via-accent to-brand",
    warn: "from-warn via-warn to-brand",
  } as const;

  return (
    <div className="surface-lift group relative overflow-hidden rounded-3xl border border-line bg-surface p-4 shadow-card hover:border-line-strong sm:p-5">
      <span
        aria-hidden="true"
        className={`absolute inset-x-5 top-0 h-0.5 rounded-b-full bg-gradient-to-l opacity-80 ${bars[tone]}`}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-8 -top-10 size-24 rounded-full bg-brand/10 blur-2xl opacity-0 transition group-hover:opacity-100"
      />
      <div className="relative flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-muted">{label}</p>
        <span className={`grid size-9 place-items-center rounded-2xl ring-1 ring-inset ${tones[tone]}`}>
          <Icon className="size-4" />
        </span>
      </div>
      <p className="relative mt-2 text-2xl font-bold leading-none text-ink sm:text-3xl">{value}</p>
      {hint ? <p className="relative mt-2 text-xs leading-5 text-muted">{hint}</p> : null}
    </div>
  );
}

function TodayCaseCard({ summary }: { summary: CasesSummary }) {
  const priority =
    summary.readyCount > 0
      ? "ready"
      : summary.correctionCount > 0
        ? "correction"
        : summary.causeCount > 0
          ? "cause"
          : summary.waitingCount > 0
            ? "waiting"
            : "empty";
  const title =
    priority === "ready"
      ? `${formatFaNumber(summary.readyCount)} پرونده آمادهٔ تأیید است`
      : priority === "correction"
        ? `${formatFaNumber(summary.correctionCount)} پرونده منتظر اصلاح است`
        : priority === "cause"
          ? `${formatFaNumber(summary.causeCount)} پرونده منتظر پیدا کردن علت است`
          : priority === "waiting"
            ? `${formatFaNumber(summary.waitingCount)} پرونده در انتظار موعد تأیید است`
            : "هنوز پروندهٔ فعالی نداری";
  const description =
    priority === "ready"
      ? "موعد تأیید رسیده؛ مرحلهٔ آخر را کامل کن و پرونده را ببند."
      : priority === "correction"
        ? "پاسخ درست مرحلهٔ اصلاح را ثبت کن تا پرونده به انتظار تأیید برود."
        : priority === "cause"
          ? "علت اشتباه را انتخاب کن؛ فقط پاسخ درست پرونده را جلو می‌برد."
          : priority === "waiting"
            ? "این پرونده‌ها تا موعدشان صبر می‌کنند؛ الان کاری لازم نیست."
            : "از اشتباه‌های ۱۴ روز اخیرت یک پرونده بساز و در سه مرحله ببندش.";
  const href = summary.primaryCaseId
    ? `/cases?case=${encodeURIComponent(summary.primaryCaseId)}`
    : "/cases";
  const action =
    priority === "empty"
      ? "ساختن پرونده"
      : priority === "waiting"
        ? "دیدن پرونده‌ها"
        : "ادامهٔ پرونده";

  return (
    <div
      data-testid="today-case-card"
      data-priority={priority}
      className="surface-lift group relative flex min-w-0 flex-col overflow-hidden rounded-[1.75rem] border border-brand/25 bg-gradient-to-bl from-brand-soft/60 via-surface to-surface p-4 shadow-card sm:p-5"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-brand/60 to-transparent"
      />
      <ArchitectureMotif
        variant="dossier"
        className="pointer-events-none absolute -bottom-10 -end-12 h-40 w-auto text-brand/10 transition duration-500 motion-safe:group-hover:scale-105"
      />

      <div className="relative flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-bold text-brand-ink">
          <span className="grid size-7 place-items-center rounded-xl bg-surface/80 ring-1 ring-inset ring-brand/20">
            <LayersIcon className="size-4" />
          </span>
          پرونده‌های اشتباه
        </span>
        <span className="rounded-full bg-surface/80 px-2.5 py-1 text-[11px] font-semibold text-muted ring-1 ring-inset ring-line">
          {formatFaNumber(summary.activeCount)} از {formatFaNumber(summary.maxActive)} فعال
        </span>
      </div>
      <p className="relative mt-3 text-sm font-bold leading-6 text-ink">{title}</p>
      <p className="relative mt-1 flex-1 text-xs leading-6 text-muted">{description}</p>
      {summary.activeCount > 0 ? (
        <div className="relative mt-3 flex flex-wrap gap-1.5 text-[11px] font-bold">
          {summary.readyCount > 0 ? (
            <span className="rounded-full bg-accent-soft px-2.5 py-1 text-accent-ink">
              آمادهٔ تأیید: {formatFaNumber(summary.readyCount)}
            </span>
          ) : null}
          {summary.correctionCount > 0 ? (
            <span className="rounded-full bg-warn-soft px-2.5 py-1 text-warn-ink">
              اصلاح: {formatFaNumber(summary.correctionCount)}
            </span>
          ) : null}
          {summary.causeCount > 0 ? (
            <span className="rounded-full bg-brand-soft px-2.5 py-1 text-brand-ink">
              علت: {formatFaNumber(summary.causeCount)}
            </span>
          ) : null}
          {summary.waitingCount > 0 ? (
            <span className="rounded-full bg-surface-2 px-2.5 py-1 text-ink-soft">
              در انتظار: {formatFaNumber(summary.waitingCount)}
            </span>
          ) : null}
        </div>
      ) : null}
      <Link
        href={href}
        className="relative mt-4 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-xl border border-line bg-surface/80 px-4 py-2.5 text-xs font-bold text-ink-soft transition hover:border-brand/40 hover:bg-surface hover:text-brand-ink"
      >
        {action}
        <span aria-hidden="true">←</span>
      </Link>
    </div>
  );
}

function TodayPetCard({
  view,
  pet,
}: {
  view: PetMistakeView | null;
  pet: CompanionView | null;
}) {
  return (
    <div
      data-testid="today-pet-card"
      className="surface-lift group relative flex min-w-0 flex-col overflow-hidden rounded-[1.75rem] border border-accent/25 bg-gradient-to-bl from-accent-soft/55 via-surface to-surface p-4 shadow-card sm:p-5"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-accent/60 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-10 -top-10 size-32 rounded-full bg-accent/10 blur-2xl"
      />
      <div className="relative flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-bold text-accent-ink">
          <span className="grid size-7 place-items-center rounded-xl bg-surface/80 ring-1 ring-inset ring-accent/20">
            <PawIcon className="size-4" />
          </span>
          اشتباه رایج امروز
        </span>
        <span className="rounded-full bg-surface/80 px-2.5 py-1 text-[11px] font-semibold text-muted ring-1 ring-inset ring-line">
          یک پاسخ در روز
        </span>
      </div>

      <div className="relative mt-3 flex items-start gap-3">
        {pet ? (
          <span
            aria-hidden="true"
            className="relative mt-0.5 grid size-12 shrink-0 place-items-center overflow-hidden rounded-2xl border border-accent/25 bg-surface/85 shadow-inner"
          >
            <span className="absolute inset-x-0 bottom-0 h-3.5 bg-accent/15" />
            <PixelPet
              species={pet.species}
              stage={pet.stage}
              className="relative h-11 w-auto"
            />
          </span>
        ) : null}
        <div className="min-w-0 flex-1">
          {view ? (
            <>
              <p className="text-sm font-bold leading-6 text-ink">
                {view.answered
                  ? "پاسخ امروزت را داده‌ای"
                  : "پت امروز یک باور اشتباه می‌گوید"}
              </p>
              <p className="mt-1 line-clamp-3 text-xs leading-6 text-muted">
                «{view.claim}»
              </p>
            </>
          ) : (
            <p className="text-xs leading-6 text-muted">
              امروز اشتباه رایجی آماده نیست؛ به اتاق پت سر بزن.
            </p>
          )}
        </div>
      </div>

      {view ? (
        <p className="relative mt-2 flex-1 text-xs leading-6 text-muted">
          {view.answered
            ? "می‌توانی توضیح و درس مرتبط را دوباره ببینی؛ پاسخ امروز قابل تغییر نیست."
            : "تشخیص بده درست است یا نه؛ این کار XP، باند یا استریک را تغییر نمی‌دهد."}
        </p>
      ) : (
        <span className="flex-1" />
      )}
      <Link
        href="/pet"
        className="relative mt-4 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-xl border border-line bg-surface/80 px-4 py-2.5 text-xs font-bold text-ink-soft transition hover:border-accent/40 hover:bg-surface hover:text-accent-ink"
      >
        {view?.answered ? "دیدن پاسخ امروز" : "رفتن به اتاق پت"}
        <span aria-hidden="true">←</span>
      </Link>
    </div>
  );
}

function TodayRhythmCard({
  week,
}: {
  week: {
    days: { day: Date; answers: number; lessons: number; active: boolean }[];
    totals: { activeDays: number; answers: number; correct: number; lessons: number };
  };
}) {
  const peak = Math.max(1, ...week.days.map((day) => day.answers));
  const weekday = new Intl.DateTimeFormat("fa-IR", {
    weekday: "narrow",
    timeZone: "UTC",
  });

  return (
    <div
      data-testid="today-rhythm-card"
      className="surface-lift group relative flex min-w-0 flex-col overflow-hidden rounded-[1.75rem] border border-line bg-surface p-4 shadow-card sm:p-5"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-line-strong to-transparent"
      />
      <div className="relative flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-xs font-bold text-ink-soft">
          <span className="grid size-7 place-items-center rounded-xl bg-surface-2 ring-1 ring-inset ring-line">
            <ChartIcon className="size-4 text-brand" />
          </span>
          ریتم هفتگی
        </span>
        <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-muted ring-1 ring-inset ring-line">
          ۷ روز اخیر
        </span>
      </div>
      <p className="relative mt-3 text-sm font-bold leading-6 text-ink">
        {week.totals.activeDays > 0
          ? `${formatFaNumber(week.totals.activeDays)} روز فعال از ۷ روز`
          : "این هفته هنوز فعالیتی ثبت نشده"}
      </p>
      <div
        role="img"
        aria-label={`فعالیت هفتگی: ${formatFaNumber(week.totals.activeDays)} روز فعال و ${formatFaNumber(week.totals.answers)} پاسخ`}
        className="relative mt-3 flex flex-1 items-end gap-1.5"
      >
        {week.days.map((day, index) => (
          <div
            key={day.day.toISOString()}
            className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
            title={`روز ${formatFaNumber(index + 1)}: ${day.active ? `${formatFaNumber(day.answers)} پاسخ` : "بدون فعالیت"}`}
          >
            <div className="flex h-12 w-full items-end justify-center rounded-xl bg-surface-2/80 p-1 ring-1 ring-inset ring-line-soft">
              <span
                className={`w-full rounded-lg transition-all ${
                  day.active
                    ? "bg-gradient-to-t from-brand to-brand-strong shadow-[0_0_12px_-4px_var(--primary-glow)]"
                    : "bg-line-strong/40"
                }`}
                style={{
                  height: day.active
                    ? `${Math.max(22, Math.round((Math.max(1, day.answers) / peak) * 100))}%`
                    : "14%",
                }}
              />
            </div>
            <span className="text-[11px] font-semibold text-muted">
              {weekday.format(day.day)}
            </span>
          </div>
        ))}
      </div>
      <p className="relative mt-3 flex-1 text-xs leading-6 text-muted">
        {week.totals.answers > 0
          ? `${formatFaNumber(week.totals.answers)} پاسخ در ۷ روز گذشته · دقت ${formatFaNumber(Math.round((week.totals.correct / week.totals.answers) * 100))}٪`
          : "یک درس کوتاه یا چند پاسخ، ریتم این هفته را شروع می‌کند."}
      </p>
      <Link
        href="/dashboard#adaptive-path"
        className="relative mt-4 inline-flex min-h-11 w-fit items-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-bold text-ink-soft transition hover:border-line-strong hover:text-ink"
      >
        دیدن جزئیات فعالیت
        <span aria-hidden="true">←</span>
      </Link>
    </div>
  );
}

type DashboardPageProps = {
  searchParams: Promise<{ ok?: string; error?: string }>;
};

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const user = await requireUser("/dashboard");

  // Admins do not have a learner progress view; their home is moderation.
  if (user.role === "ADMIN") redirect("/admin/moderation");

  const now = new Date();
  const { ok, error } = await searchParams;
  const caseFilesEnabled = isFeatureEnabled("caseFiles");
  const petMistakesEnabled = isFeatureEnabled("petMistakes");
  const [
    data,
    daily,
    placement,
    review,
    badges,
    quests,
    adaptive,
    cases,
    petMistake,
    petView,
    masteryMap,
    weeklyPlan,
  ] = await Promise.all([
      getDashboardData(user.id),
      getDailyStatus(user.id, now, user.timeZone),
      getPlacementSummary(user.id),
      getReviewSummary(user.id),
      getBadgeLibrary(user.id),
      getQuestBoard(user.id, now, user.timeZone),
      getAdaptiveSummary(user.id, now, user.timeZone),
      caseFilesEnabled
        ? getCasesSummary(user.id, now)
        : Promise.resolve(null),
      petMistakesEnabled
        ? getOrCreateDailyPetMistake(user.id, now, user.timeZone)
        : Promise.resolve(null),
      petMistakesEnabled
        ? getPetView(user.id, now, user.timeZone)
        : Promise.resolve(null),
      getMasteryMap(user.id, now),
      getWeeklyPlan(user.id, now, user.timeZone),
    ]);
  const planMessage: WeeklyPlanMessage =
    error
      ? { kind: "error", text: error }
      : ok === "plan"
        ? {
            kind: "ok",
            text:
              weeklyPlan.view.status === "reached"
                ? "هدف این هفته ثبت شد؛ به آن رسیده‌ای."
                : "هدف این هفته ثبت شد. هر وقت خواستی می‌توانی عوضش کنی.",
          }
        : null;
  const earnedBadges = badges.filter((badge) => badge.earnedAt !== null);
  const masteryRank = { practicing: 0, new: 1, secure: 2 } as const;
  const focusMasteryLessons = masteryMap.courses
    .flatMap((course) =>
      course.lessons.map((lesson) => ({
        ...lesson,
        courseSlug: course.slug,
        courseTitle: course.title,
      })),
    )
    .sort((a, b) => {
      const rank = masteryRank[a.mastery.status] - masteryRank[b.mastery.status];
      if (rank !== 0) return rank;
      if (a.mastery.status === "practicing") {
        return a.mastery.score - b.mastery.score;
      }
      return a.order - b.order;
    })
    .slice(0, 4);

  // Advisory only: nothing is locked and no XP changes because of this link.
  // The highest-reward unfinished quest is the most concrete daily action, so
  // it is promoted above the other suggestions once a course is under way.
  const activeQuest =
    quests.quests.find(
      (quest) => quest.status === "PENDING" && quest.progress < quest.target,
    ) ?? null;
  const nextStep = pickNextStep({
    weakTopics: adaptive.weakTopics,
    reviewReady: review.eligibleCount >= review.minQuestions,
    nextLesson: data.nextLesson
      ? {
          title: data.nextLesson.lessonTitle,
          href: `/courses/${data.nextLesson.courseSlug}/lessons/${data.nextLesson.lessonSlug}`,
        }
      : null,
    activeQuest: activeQuest
      ? {
          title: activeQuest.title,
          href: activeQuest.lessonHref ?? "/courses",
          progress: activeQuest.progress,
          target: activeQuest.target,
        }
      : null,
  });
  const peakAnswers = Math.max(
    1,
    ...adaptive.week.days.map((day) => day.answers),
  );
  const dayLabel = new Intl.DateTimeFormat("fa-IR", {
    day: "numeric",
    timeZone: "UTC",
  });

  const levelSpan = Math.max(1, xpToNextLevel(user.xp));
  const levelProgress = Math.min(
    100,
    Math.round((xpIntoLevel(user.xp) / levelSpan) * 100),
  );
  const remaining = Math.max(0, xpForLevel(user.level + 1) - user.xp);
  const goalPercent = daily.goalReached
    ? 100
    : Math.min(100, Math.round((daily.answersToday / daily.goalAnswers) * 100));
  const dailyXpPercent = Math.min(
    100,
    Math.round((daily.xpToday / daily.dailyCap) * 100),
  );
  const completedQuests = quests.quests.filter(
    (quest) => quest.status === "COMPLETED",
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="پیشرفت من"
        icon={TargetIcon}
        title={`${user.name ?? "یادگیرنده"}، اینجا مسیرت را می‌بینی`}
        description="از اینجا می‌بینی کجای مسیری، امروز چه کاری بیشتر کمکت می‌کند و با هر کوییز چه چیزی به دست آورده‌ای."
        actions={
          <Link
            href="/recap"
            data-testid="dashboard-recap-link"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-bold text-ink-soft transition hover:border-line-strong hover:bg-surface-2 hover:text-ink"
          >
            <ChartIcon className="size-3.5" />
            کارت هفته
          </Link>
        }
      />

      <section className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section
          aria-labelledby="next-step-title"
          data-testid="next-step"
          data-kind={nextStep.kind}
          className="relative isolate flex min-h-[17rem] flex-col justify-between overflow-hidden rounded-[2rem] border border-brand/30 bg-gradient-to-bl from-brand-soft via-surface to-surface p-6 shadow-lift sm:p-7"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-16 -top-20 size-64 rounded-full bg-brand/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -start-12 size-56 rounded-full bg-accent/10 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="architecture-grid pointer-events-none absolute inset-0 opacity-50 [mask-image:linear-gradient(to_left,transparent,black_55%)]"
          />
          <ArchitectureMotif
            variant="flow"
            className="pointer-events-none absolute -bottom-7 -end-10 hidden h-[125%] w-auto text-brand/25 sm:block"
          />
          <div
            aria-hidden="true"
            className="console-topline pointer-events-none absolute inset-x-0 top-0 h-px"
          />
          <div className="relative flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-brand/25 bg-surface/80 px-3 py-1 text-xs font-bold text-brand-ink shadow-soft backdrop-blur">
              <SparklesIcon className="size-3.5" />
              قدم بعدی
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-brand node-pulse" />
              بر اساس فعالیت اخیرت
            </span>
          </div>

          <div className="relative mt-5 max-w-2xl">
            <h2
              id="next-step-title"
              className="text-2xl font-bold leading-[1.5] text-ink sm:text-[2rem]"
            >
              {nextStep.title}
            </h2>
            <p className="mt-2.5 max-w-xl text-sm leading-7 text-muted">
              {nextStep.description}
            </p>
            {nextStep.kind === "quest" && activeQuest ? (
              <div className="mt-4 max-w-sm">
                <div className="mb-1.5 flex items-center justify-between text-xs text-muted">
                  <span>پیشرفت کوئست</span>
                  <span className="font-bold tabular-nums text-ink-soft">
                    {formatFaNumber(Math.min(activeQuest.progress, activeQuest.target))} از{" "}
                    {formatFaNumber(activeQuest.target)}
                  </span>
                </div>
                <ProgressBar
                  value={Math.min(
                    100,
                    Math.round(
                      (activeQuest.progress / Math.max(1, activeQuest.target)) * 100,
                    ),
                  )}
                  label={`پیشرفت کوئست ${activeQuest.title}`}
                  size="md"
                />
              </div>
            ) : null}
          </div>

          <div className="relative mt-6 flex flex-wrap items-center gap-3">
            <Link
              href={nextStep.href}
              className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-brand px-6 py-3 text-sm font-bold text-on-brand shadow-[0_18px_38px_-20px_color-mix(in_srgb,var(--primary)_95%,transparent)] transition hover:bg-brand-strong"
            >
              همین حالا شروع کن
              <span aria-hidden="true">←</span>
            </Link>
            <Link
              href="/courses"
              className="inline-flex min-h-12 items-center rounded-2xl border border-line bg-surface/75 px-5 py-3 text-sm font-semibold text-ink-soft backdrop-blur transition hover:border-line-strong hover:bg-surface hover:text-ink"
            >
              دیدن دوره‌ها
            </Link>
          </div>
        </section>

        <div className="relative overflow-hidden rounded-[2rem] bg-inverse-bg p-6 text-inverse-text shadow-2xl ring-1 ring-inverse-border">
          <div
            aria-hidden="true"
            className="arcade-grid pointer-events-none absolute inset-0 opacity-40"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-16 -top-20 size-52 rounded-full bg-inverse-glow-primary blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 -start-16 size-52 rounded-full bg-inverse-glow-success blur-3xl"
          />
          <ArchitectureMotif
            variant="network"
            className="pointer-events-none absolute -end-8 -top-3 h-[80%] w-auto text-inverse-brand/20"
          />
          <SparkGlyph className="pointer-events-none absolute end-4 top-4 size-4 text-inverse-brand/50" />

          <div className="relative flex items-center gap-5">
            <div
              className="grid size-24 shrink-0 place-items-center rounded-full"
              style={{
                background: `conic-gradient(color-mix(in srgb, var(--inverse-success) 78%, white) ${levelProgress * 3.6}deg, var(--inverse-surface-strong) 0deg)`,
              }}
              role="img"
              aria-label={`${formatFaNumber(levelProgress)}٪ پیشرفت تا سطح ${formatFaNumber(user.level + 1)}`}
            >
              <div className="grid size-[84px] place-items-center rounded-full bg-inverse-bg ring-1 ring-inset ring-inverse-border">
                <span className="text-[11px] text-inverse-muted">سطح</span>
                <span className="text-3xl font-bold leading-none">{formatFaNumber(user.level)}</span>
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-inverse-muted">XP کل</p>
              <p className="mt-1 text-2xl font-bold leading-none text-inverse-text">
                <XpAmount amount={user.xp} />
              </p>
              <p className="mt-1.5 text-xs leading-5 text-inverse-muted">
                {formatFaNumber(levelProgress)}٪ تا سطح {formatFaNumber(user.level + 1)}
                {remaining > 0 ? (
                  <>
                    {" · "}
                    <XpAmount amount={remaining} /> مانده
                  </>
                ) : (
                  " · آمادهٔ سطح بعدی"
                )}
              </p>
              <ProgressBar
                value={levelProgress}
                label={`پیشرفت تا سطح ${formatFaNumber(user.level + 1)}`}
                tone="inverse"
                size="md"
                className="mt-2"
              />
            </div>
          </div>

          <div className="relative mt-5 grid grid-cols-2 gap-2 border-t border-inverse-border pt-4">
            <div className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-inverse-surface px-3 py-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-inverse-surface-strong text-inverse-brand">
                <FlameIcon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] text-inverse-muted">روزهای پیوسته</p>
                <p className="truncate text-sm font-bold text-inverse-text">
                  {formatFaNumber(daily.streak)} روز
                </p>
              </div>
            </div>
            <div className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-inverse-surface px-3 py-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-inverse-surface-strong text-inverse-brand">
                <TargetIcon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[11px] text-inverse-muted">هدف امروز</p>
                <p className="truncate text-sm font-bold text-inverse-text">
                  {daily.goalReached ? (
                    <span className="inline-flex items-center gap-1">
                      انجام شد
                      <CheckIcon className="size-3.5 text-inverse-success" />
                    </span>
                  ) : (
                    `${formatFaNumber(daily.answersToday)} از ${formatFaNumber(daily.goalAnswers)}`
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="today-for-you-title"
        data-testid="today-for-you"
        className="space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-xl border border-brand/20 bg-brand-soft text-brand-ink">
              <SparklesIcon className="size-4" />
            </span>
            <h2
              id="today-for-you-title"
              className="text-base font-bold text-ink"
            >
              امروز برای تو
            </h2>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
            حداکثر سه کارت برای امروز
          </span>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {cases ? <TodayCaseCard summary={cases} /> : null}
          {petMistakesEnabled ? (
            <TodayPetCard
              view={petMistake}
              pet={petView?.adopted ? petView : null}
            />
          ) : null}
          <TodayRhythmCard week={adaptive.week} />
        </div>
      </section>

      <WeeklyPlanCard
        plan={weeklyPlan}
        returnTo="/dashboard"
        message={planMessage}
      />

      {user.role === "TEACHER" ? (
        <section
          aria-labelledby="teacher-tools"
          className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-6 shadow-card sm:p-7"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-16 -top-20 size-52 rounded-full bg-accent/10 blur-3xl"
          />
          <div className="relative flex flex-wrap items-center justify-between gap-5">
            <div className="min-w-0">
              <p className="text-xs font-bold text-brand">
                ابزارهای معلم
              </p>
              <h2 id="teacher-tools" className="mt-1 text-lg font-bold text-ink">
                پنل معلم
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-7 text-muted">
                دورهٔ جدید بساز، درس و سؤال اضافه کن و برای بازبینی بفرست.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/teacher/courses/new"
                className="rounded-2xl bg-brand px-4 py-2.5 text-sm font-bold text-on-brand transition hover:bg-brand-strong"
              >
                + دورهٔ جدید
              </Link>
              <Link
                href="/teacher/courses"
                className="rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink-soft transition hover:border-line-strong hover:text-ink"
              >
                مدیریت دوره‌ها
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="درس کامل‌شده"
          value={formatFaNumber(data.stats.completedLessons)}
          hint="درس‌های یکتایی که حداقل یک بار کامل کرده‌ای"
          icon={BookIcon}
          tone="brand"
        />
        <StatCard
          label="تلاش در کوییز"
          value={formatFaNumber(data.stats.totalAttempts)}
          hint="شامل تمرین‌های تکراری و بهبود نمره"
          icon={LayersIcon}
          tone="warn"
        />
        <StatCard
          label="دقت پاسخ‌ها"
          value={`${formatFaNumber(data.stats.accuracy)}٪`}
          hint={`${formatFaNumber(data.stats.correctAnswers)} درست از ${formatFaNumber(data.stats.totalAnswers)} پاسخ`}
          icon={TargetIcon}
          tone="accent"
        />
        <StatCard
          label="XP کل"
          value={<XpAmount amount={user.xp} />}
          hint={
            <>
              تا <XpAmount amount={remaining} />
            </>
          }
          icon={BoltIcon}
          tone="brand"
        />
      </section>

      <section aria-labelledby="path-tools" className="space-y-3">
        <SectionHeader id="path-tools" title="ابزارهای مسیر" />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="group relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card transition motion-safe:hover:-translate-y-0.5 hover:border-brand/40">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/20">
                  <TargetIcon className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink">تعیین سطح اختیاری</p>
                  <p className="mt-1 text-sm leading-6 text-muted">
                    {placement.status === "COMPLETED" && placement.recommendedLesson
                      ? `درس پیشنهادی تو: ${placement.recommendedLesson.title}`
                      : placement.status === "IN_PROGRESS"
                        ? "آزمون تعیین سطح نیمه‌کاره مانده است؛ از همان‌جا ادامه بده."
                        : `${formatFaNumber(placement.totalQuestions)} سؤال کوتاه برای پیدا کردن نقطهٔ شروع. هیچ درسی قفل نمی‌شود.`}
                  </p>
                </div>
              </div>
              <Link
                href="/placement"
                className="shrink-0 rounded-xl bg-ink px-4 py-2 text-xs font-bold text-canvas transition hover:opacity-85"
              >
                {placement.status === "COMPLETED"
                  ? "دیدن نتیجه"
                  : placement.status === "IN_PROGRESS"
                    ? "ادامهٔ تعیین سطح"
                    : "شروع تعیین سطح"}
              </Link>
            </div>

            {placement.status === "COMPLETED" && placement.recommendedLesson ? (
              <Link
                href={`/courses/${placement.recommendedLesson.courseSlug}/lessons/${placement.recommendedLesson.slug}`}
                className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-ink transition hover:text-brand"
              >
                شروع از درس پیشنهادی
                <span aria-hidden="true">←</span>
              </Link>
            ) : null}
          </div>

          <div className="group relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card transition motion-safe:hover:-translate-y-0.5 hover:border-accent/40">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent-ink ring-1 ring-inset ring-accent/20">
                  <SparklesIcon className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-ink">مرور اشتباه‌ها</p>
                  <p className="mt-1 text-sm leading-6 text-muted">
                    {review.eligibleCount >= review.minQuestions
                      ? `${formatFaNumber(review.eligibleCount)} سؤال از اشتباه‌های ${formatFaNumber(review.windowDays)} روز گذشته آمادهٔ مرور است${review.dueCount > 0 ? `؛ ${formatFaNumber(review.dueCount)} سؤال امروز موعد مرور فاصله‌دار دارد.` : "."}`
                      : `با ${formatFaNumber(review.minQuestions)} اشتباه در ${formatFaNumber(review.windowDays)} روز گذشته، مرور فعال می‌شود.`}
                  </p>
                </div>
              </div>
              {review.eligibleCount >= review.minQuestions ? (
                <Link
                  href="/review"
                  className="shrink-0 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-on-accent transition hover:opacity-90"
                >
                  شروع مرور
                </Link>
              ) : (
                <span className="shrink-0 rounded-xl border border-line px-4 py-2 text-xs font-bold text-muted">
                  در انتظار
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="personal-tools" className="space-y-3">
        <SectionHeader
          id="personal-tools"
          title="دفتر و بینش شخصی"
          meta="همه اختیاری‌اند و روی XP یا دسترسی اثری ندارند"
        />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <li>
            <Link
              href="/notebook"
              data-testid="dashboard-notebook-link"
              className="group flex h-full flex-col rounded-3xl border border-line bg-surface p-5 shadow-card transition hover:border-brand/40 hover:shadow-pop"
            >
              <span className="grid size-10 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/20">
                <BookIcon className="size-5" />
              </span>
              <span className="mt-3 text-sm font-bold text-ink">
                دفتر اشتباه‌ها
              </span>
              <span className="mt-1 text-xs leading-6 text-muted">
                اشتباه‌های گذشته و قانون‌های شخصی خودت؛ بدون قفل‌کردن درس.
              </span>
            </Link>
          </li>
          <li>
            <Link
              href="/calibration"
              data-testid="dashboard-calibration-link"
              className="group flex h-full flex-col rounded-3xl border border-line bg-surface p-5 shadow-card transition hover:border-brand/40 hover:shadow-pop"
            >
              <span className="grid size-10 place-items-center rounded-2xl bg-accent-soft text-accent-ink ring-1 ring-inset ring-accent/20">
                <TargetIcon className="size-5" />
              </span>
              <span className="mt-3 text-sm font-bold text-ink">
                اطمینان‌سنجی
              </span>
              <span className="mt-1 text-xs leading-6 text-muted">
                اطمینان گفته‌شده در برابر دقت واقعی؛ فقط بازخورد مشورتی.
              </span>
            </Link>
          </li>
          <li>
            <Link
              href="/arena/profile"
              data-testid="dashboard-arena-profile-link"
              className="group flex h-full flex-col rounded-3xl border border-line bg-surface p-5 shadow-card transition hover:border-brand/40 hover:shadow-pop"
            >
              <span className="grid size-10 place-items-center rounded-2xl bg-warn-soft text-warn-ink ring-1 ring-inset ring-warn/20">
                <TrophyIcon className="size-5" />
              </span>
              <span className="mt-3 text-sm font-bold text-ink">
                پروفایل آرنا
              </span>
              <span className="mt-1 text-xs leading-6 text-muted">
                خلاصهٔ نتیجه‌هایی که خودت ذخیره کرده‌ای؛ فقط از شبیه‌سازی‌ها.
              </span>
            </Link>
          </li>
          <li>
            <Link
              href="/arena/compare"
              data-testid="dashboard-arena-compare-link"
              className="group flex h-full flex-col rounded-3xl border border-line bg-surface p-5 shadow-card transition hover:border-brand/40 hover:shadow-pop"
            >
              <span className="grid size-10 place-items-center rounded-2xl bg-surface-2 text-ink-soft ring-1 ring-inset ring-line">
                <LayersIcon className="size-5" />
              </span>
              <span className="mt-3 text-sm font-bold text-ink">
                مقایسهٔ آرنا
              </span>
              <span className="mt-1 text-xs leading-6 text-muted">
                دو نتیجهٔ منتشرشده را کنار هم بگذار؛ بدون خواندن حساب دوستت.
              </span>
            </Link>
          </li>
          <li>
            <Link
              href="/insights"
              data-testid="dashboard-insights-link"
              className="group flex h-full flex-col rounded-3xl border border-line bg-surface p-5 shadow-card transition hover:border-brand/40 hover:shadow-pop"
            >
              <span className="grid size-10 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/20">
                <ChartIcon className="size-5" />
              </span>
              <span className="mt-3 text-sm font-bold text-ink">
                بینش‌های یادگیری
              </span>
              <span className="mt-1 text-xs leading-6 text-muted">
                ریتم، نوع سؤال، روند دقت و درس‌های نیازمند تمرین؛ مشورتی و بدون برچسب.
              </span>
            </Link>
          </li>
          <li>
            <Link
              href="/portfolio"
              data-testid="dashboard-portfolio-link"
              className="group flex h-full flex-col rounded-3xl border border-line bg-surface p-5 shadow-card transition hover:border-brand/40 hover:shadow-pop"
            >
              <span className="grid size-10 place-items-center rounded-2xl bg-accent-soft text-accent-ink ring-1 ring-inset ring-accent/20">
                <AwardIcon className="size-5" />
              </span>
              <span className="mt-3 text-sm font-bold text-ink">
                کارنامهٔ شواهد
              </span>
              <span className="mt-1 text-xs leading-6 text-muted">
                روبریک شفاف شواهد هر درس: تشخیص، کاربرد، تأیید با فاصله و توزیع روزها.
              </span>
            </Link>
          </li>
        </ul>
      </section>

      <section aria-labelledby="mastery-map" className="space-y-3">
        <SectionHeader
          id="mastery-map"
          title="نقشهٔ تسلط"
          meta={`${formatFaNumber(masteryMap.totals.secure)} تثبیت‌شده · ${formatFaNumber(masteryMap.totals.practicing)} در حال تمرین · ${formatFaNumber(masteryMap.totals.new)} بدون شاهد`}
          action={
            <Link
              href="/mastery"
              className="inline-flex items-center gap-1 text-sm font-semibold text-brand-ink transition hover:text-brand"
            >
              نقشهٔ کامل
              <span aria-hidden="true">←</span>
            </Link>
          }
        />

        <div className="rounded-3xl border border-line bg-surface p-5 shadow-card">
          <p className="text-xs leading-6 text-muted">
            تسلط از شواهد {formatFaNumber(masteryMap.windowDays)} روز گذشته ساخته می‌شود و فقط مشورتی است؛
            درس‌ها قفل نمی‌شوند. این درس‌ها بیشترین شانس پیشرفت را دارند:
          </p>
          {focusMasteryLessons.length > 0 ? (
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {focusMasteryLessons.map((lesson) => (
                <li
                  key={lesson.id}
                  className="rounded-2xl border border-line bg-surface-2/50 p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-muted">
                        {lesson.courseTitle} · درس {formatFaNumber(lesson.order)}
                      </p>
                      <Link
                        href={`/courses/${lesson.courseSlug}/lessons/${lesson.slug}`}
                        className="mt-1 block text-sm font-bold leading-6 text-ink transition hover:text-brand-ink"
                      >
                        {lesson.title}
                      </Link>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        lesson.mastery.status === "secure"
                          ? "bg-accent-soft text-accent-ink"
                          : lesson.mastery.status === "practicing"
                            ? "bg-warn-soft text-warn-ink"
                            : "bg-surface-3 text-muted"
                      }`}
                    >
                      {MASTERY_LABEL[lesson.mastery.status]}
                    </span>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <ProgressBar
                      value={lesson.mastery.score}
                      label={`امتیاز تسلط ${lesson.title}`}
                      size="sm"
                      tone={lesson.mastery.status === "secure" ? "accent" : "brand"}
                      className="flex-1"
                    />
                    <span className="text-xs font-bold tabular-nums text-ink-soft">
                      {formatFaNumber(lesson.mastery.score)}٪
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm font-bold text-ink">
              هنوز درسی در دوره‌های منتشرشده ثبت نشده است.
            </p>
          )}
        </div>
      </section>

      <section aria-labelledby="daily-habits" className="space-y-3">
        <SectionHeader
          id="daily-habits"
          title="عادت روزانه"
          meta={
            <>
              <XpAmount amount={daily.xpToday} /> از <XpAmount amount={daily.dailyCap} />{" "}
              امروز
            </>
          }
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="relative overflow-hidden rounded-3xl border border-warn/25 bg-surface p-5 shadow-card">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -end-8 -top-10 size-24 rounded-full bg-warn/15 blur-2xl"
            />
            <div className="relative flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-muted">استریک</p>
              <span
                className="grid size-9 place-items-center rounded-xl bg-warn-soft text-warn-ink ring-1 ring-inset ring-warn/20"
                aria-hidden="true"
              >
                <FlameIcon className="size-5" />
              </span>
            </div>
            <p className="relative mt-2 text-3xl font-bold text-ink">
              {formatFaNumber(daily.streak)} روز
            </p>
            <p className="relative mt-1 text-xs leading-5 text-muted">
              {daily.gracePending
                ? "دیروز نیامدی؛ کارت مرخصی استریک نگهت داشت. امروز یک کوییز بزن تا برگردی."
                : daily.activeToday
                  ? "امروز ثبت شد؛ فردا هم برگرد."
                  : daily.streak > 0
                    ? "با یک کوییز امروز، استریک را حفظ کن."
                    : "با اولین کوییز، استریک را شروع کن."}
            </p>
            <p className="relative mt-2 text-xs text-muted">
              بهترین رکورد: {formatFaNumber(daily.longestStreak)} روز
            </p>
            <div className="relative mt-1.5 flex items-center gap-1.5 text-xs text-muted">
              <SparklesIcon className="size-3.5 shrink-0 text-warn-ink" />
              کارت مرخصی استریک: {formatFaNumber(daily.graceCards)} از{" "}
              {formatFaNumber(daily.graceMax)}
              <InfoHint label="کارت مرخصی استریک چیست؟">
                هر ۷ روز پیوسته یک کارت مرخصی استریک می‌گیری؛ هر کارت یک روز غیبت را
                پوشش می‌دهد و حداکثر {formatFaNumber(daily.graceMax)} کارت نگه می‌داری.
              </InfoHint>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-3xl border border-accent/25 bg-surface p-5 shadow-card">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -end-8 -top-10 size-24 rounded-full bg-accent/15 blur-2xl"
            />
            <div className="relative flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-muted">هدف امروز</p>
              <span
                className="grid size-9 place-items-center rounded-xl bg-accent-soft text-accent-ink ring-1 ring-inset ring-accent/20"
                aria-hidden="true"
              >
                <TargetIcon className="size-5" />
              </span>
            </div>
            <p className="relative mt-2 text-2xl font-bold text-ink">
              {daily.goalReached ? (
                <span className="inline-flex items-center gap-1.5">
                  انجام شد
                  <CheckIcon className="size-5 text-accent" />
                </span>
              ) : (
                `${formatFaNumber(daily.answersToday)} از ${formatFaNumber(daily.goalAnswers)} پاسخ`
              )}
            </p>
            <ProgressBar
              value={goalPercent}
              label="پیشرفت هدف روزانه"
              size="sm"
              className="relative mt-2"
            />
            <p className="relative mt-1.5 text-xs leading-5 text-muted">
              {daily.goalReached
                ? daily.goalAwarded
                  ? (
                      <>
                        پاداش <XpAmount amount={20} /> پرداخت شد.
                      </>
                    )
                  : "هدف انجام شد؛ سقف XP امروز اجازهٔ پرداخت نداد."
                : "یک درس کامل کن یا ۵ پاسخ بده؛ درست یا غلط."}
            </p>
          </div>

          <div className="relative overflow-hidden rounded-3xl border border-brand/25 bg-surface p-5 shadow-card">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -end-8 -top-10 size-24 rounded-full bg-brand/15 blur-2xl"
            />
            <div className="relative flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-muted">XP امروز</p>
              <span
                className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/20"
                aria-hidden="true"
              >
                <BoltIcon className="size-5" />
              </span>
            </div>
            <p className="relative mt-2 text-2xl font-bold text-ink">
              <XpAmount amount={daily.xpToday} />
            </p>
            <ProgressBar
              value={dailyXpPercent}
              label="XP امروز نسبت به سقف روزانه"
              size="sm"
              className="relative mt-2"
            />
            <p className="relative mt-1.5 text-xs leading-5 text-muted">
              سقف روزانه <XpAmount amount={daily.dailyCap} />؛ فردا از صفر شروع
              می‌شود.
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="daily-quests" className="space-y-3">
        <SectionHeader
          id="daily-quests"
          title="کوئست‌های امروز"
          meta={`${formatFaNumber(completedQuests)} از ${formatFaNumber(quests.quests.length)} انجام شد`}
        />

        <ul className="grid gap-4 sm:grid-cols-3">
          {quests.quests.map((quest, index) => {
            const percent = Math.min(
              100,
              Math.round((quest.progress / Math.max(1, quest.target)) * 100),
            );
            const done = quest.status === "COMPLETED";

            return (
              <li
                key={quest.code}
                data-testid={`quest-${quest.code}`}
                data-status={done ? "completed" : "pending"}
                className={`group relative flex flex-col overflow-hidden rounded-3xl border p-5 shadow-card transition motion-safe:hover:-translate-y-0.5 ${
                  done
                    ? "border-accent/35 bg-gradient-to-br from-accent-soft/70 via-surface to-surface"
                    : "border-line bg-surface hover:border-brand/40"
                }`}
              >
                <div
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-1 ${
                    done
                      ? "bg-gradient-to-l from-accent to-brand"
                      : "bg-gradient-to-l from-brand/60 to-transparent"
                  }`}
                />
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`grid size-7 place-items-center rounded-lg text-[11px] font-bold ${
                        done
                          ? "bg-accent text-on-accent"
                          : "bg-surface-2 text-ink-soft"
                      }`}
                    >
                      {done ? <CheckIcon className="size-3.5" /> : formatFaNumber(index + 1)}
                    </span>
                    <p className="text-sm font-bold text-ink">{quest.title}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
                      done
                        ? "bg-accent text-on-accent"
                        : "bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/20"
                    }`}
                  >
                    {done ? (
                      quest.paidXp > 0 ? (
                        <XpAmount amount={quest.paidXp} signed />
                      ) : (
                        "انجام شد"
                      )
                    ) : (
                      <XpAmount amount={quest.rewardXp} />
                    )}
                  </span>
                </div>

                <p className="mt-3 flex-1 text-xs leading-6 text-muted">
                  {quest.description}
                  {quest.lessonTitle ? (
                    <span className="mt-1 block text-xs font-semibold text-brand-ink">
                      درس مرتبط: {quest.lessonTitle}
                    </span>
                  ) : null}
                </p>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>پیشرفت</span>
                    <span className="font-bold tabular-nums text-ink-soft">
                      {formatFaNumber(Math.min(quest.progress, quest.target))} از{" "}
                      {formatFaNumber(quest.target)}
                    </span>
                  </div>
                  <ProgressBar
                    value={percent}
                    label={`پیشرفت کوئست ${quest.title}`}
                    size="sm"
                    tone={done ? "accent" : "brand"}
                    className="mt-1.5"
                  />
                </div>
              </li>
            );
          })}
        </ul>

        <p className="text-xs leading-5 text-muted">
          کوئست‌ها هر روز از اشتباه‌های خودت ساخته می‌شوند؛ فقط تا پایان امروز
          قابل اتمام‌اند و XP‌شان یک‌بار پرداخت می‌شود.
        </p>
      </section>

      <section aria-labelledby="adaptive-path" className="space-y-3">
        <SectionHeader
          id="adaptive-path"
          title="مسیر تطبیقی"
          meta="پیشنهادها مشورتی‌اند؛ هیچ درسی قفل نمی‌شود"
        />

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-3xl border border-line bg-surface p-5 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-ink">موضوعات ضعیف</p>
              <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium text-muted">
                ۱۴ روز گذشته
              </span>
            </div>

            {adaptive.weakTopics.length > 0 ? (
              <>
                <ul className="mt-3 space-y-2">
                  {adaptive.weakTopics.slice(0, 3).map((topic) => (
                    <li
                      key={topic.lessonId}
                      data-testid="weak-topic"
                      className="flex items-center justify-between gap-2 rounded-2xl bg-surface-2 px-3 py-2.5 ring-1 ring-inset ring-line"
                    >
                      <Link
                        href={`/courses/${topic.courseSlug}/lessons/${topic.lessonSlug}`}
                        className="min-w-0 truncate text-sm font-bold text-ink transition hover:text-brand-ink"
                      >
                        {topic.title}
                      </Link>
                      <span className="shrink-0 rounded-full bg-warn-soft px-2 py-0.5 text-xs font-semibold tabular-nums text-warn-ink">
                        {formatFaNumber(Math.round(topic.accuracy * 100))}٪ از {formatFaNumber(topic.answers)} پاسخ
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs leading-5 text-muted">
                  {adaptive.weakTopics.length > 3
                    ? `${formatFaNumber(adaptive.weakTopics.length - 3)} موضوع دیگر هم ضعیف است.`
                    : "دقت زیر ۵۰٪ در پاسخ‌های اخیر این درس‌ها را نشان می‌دهد."}
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm leading-6 text-muted">
                هنوز موضوع ضعیفی ثبت نشده است؛ بعد از چند پاسخ اشتباه در یک درس،
                همین‌جا می‌بینیشان.
              </p>
            )}
          </div>

          <div className="rounded-3xl border border-line bg-surface p-5 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-ink">فعالیت ۷ روز</p>
              <span className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium text-muted">
                {formatFaNumber(adaptive.week.totals.activeDays)} روز فعال
              </span>
            </div>

            {adaptive.week.totals.answers > 0 ? (
              <>
                <div
                  role="img"
                  aria-label={`فعالیت هفت روز گذشته: ${formatFaNumber(adaptive.week.totals.answers)} پاسخ در ${formatFaNumber(adaptive.week.totals.activeDays)} روز`}
                  className="mt-4 flex items-end gap-1.5"
                >
                  {adaptive.week.days.map((day) => {
                    const percent = Math.round((day.answers / peakAnswers) * 100);
                    const height = Math.max(day.active ? 8 : 0, percent);
                    return (
                      <div
                        key={day.day.toISOString()}
                        className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
                      >
                        <div className="flex h-20 w-full items-end rounded-lg bg-surface-2 p-0.5">
                          <div
                            className="w-full rounded-md bg-gradient-to-t from-brand to-brand-strong transition-all"
                            style={{ height: `${height}%` }}
                            title={`${formatFaNumber(day.answers)} پاسخ`}
                          />
                        </div>
                        <span className="text-[11px] tabular-nums text-muted">
                          {dayLabel.format(day.day)}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-3 text-xs leading-5 text-muted">
                  {formatFaNumber(adaptive.week.totals.answers)} پاسخ در{" "}
                  {formatFaNumber(adaptive.week.totals.lessons)} کوییز؛{" "}
                  {formatFaNumber(adaptive.week.totals.correct)} تا درست.
                </p>
              </>
            ) : (
              <p className="mt-3 text-sm leading-6 text-muted">
                این هفته هنوز فعالیتی ثبت نشده است؛ با اولین کوییز امروز، اولین ستون
                پر می‌شود.
              </p>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="badges" className="space-y-3">
        <SectionHeader
          id="badges"
          title="نشان‌ها"
          action={
            <Link
              href="/achievements"
              className="inline-flex items-center gap-1 text-sm font-semibold text-brand-ink transition hover:text-brand"
            >
              همهٔ دستاوردها
              <span aria-hidden="true">←</span>
            </Link>
          }
        />

        <div className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-12 -top-16 size-40 rounded-full bg-warn/10 blur-2xl"
          />
          {earnedBadges.length > 0 ? (
            <div className="relative">
              <ul className="flex flex-wrap gap-2">
                {earnedBadges.slice(0, 4).map((badge) => (
                  <li
                    key={badge.code}
                    className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-l from-warn/15 via-surface-2 to-brand-soft px-3 py-1.5 text-xs font-bold text-ink ring-1 ring-inset ring-line"
                  >
                    <AwardIcon className="size-3.5 text-warn-ink" />
                    {badge.title}
                  </li>
                ))}
                {earnedBadges.length > 4 ? (
                  <li className="rounded-full bg-surface-2 px-3 py-1.5 text-xs font-semibold text-ink-soft">
                    +{formatFaNumber(earnedBadges.length - 4)} تای دیگر
                  </li>
                ) : null}
              </ul>
              <p className="mt-3 text-xs leading-5 text-muted">
                {formatFaNumber(earnedBadges.length)} از {formatFaNumber(badges.length)} نشان کسب شده؛ نشان‌ها XP نمی‌دهند و
                فقط ثبت پیشرفت واقعی‌ت‌اند.
              </p>
            </div>
          ) : (
            <div className="relative">
              <p className="text-sm font-bold text-ink">هنوز نشانی نگرفته‌ای.</p>
              <p className="mt-2 text-sm leading-6 text-muted">
                با اولین درس کامل‌شده اولین نشانت را می‌گیری؛ شرایط همهٔ نشان‌ها در صفحهٔ
                دستاوردها نوشته شده است.
              </p>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="my-courses" className="space-y-3">
        <SectionHeader
          id="my-courses"
          title="دوره‌های من"
          action={
            <Link
              href="/courses"
              className="inline-flex items-center gap-1 text-sm font-semibold text-brand-ink transition hover:text-brand"
            >
              همهٔ دوره‌ها
              <span aria-hidden="true">←</span>
            </Link>
          }
        />

        {data.courses.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line-strong bg-surface p-8 text-center">
            <p className="text-sm font-bold text-ink">هنوز در دوره‌ای ثبت‌نام نکرده‌ای.</p>
            <p className="mt-2 text-sm text-muted">
              از فهرست دوره‌ها یکی را انتخاب کن؛ با اولین کوییز، پیشرفتت اینجا ساخته می‌شود.
            </p>
            <Link
              href="/courses"
              className="mt-4 inline-block rounded-2xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
            >
              دیدن دوره‌ها
            </Link>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {data.courses.map((course) => {
              const percent =
                course.totalLessons === 0
                  ? 0
                  : Math.round((course.completedLessons / course.totalLessons) * 100);

              return (
                <li
                  key={course.slug}
                  className="group relative flex flex-col overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card transition motion-safe:hover:-translate-y-0.5 hover:border-brand/40"
                >
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-brand via-brand-strong to-accent"
                  />
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/20">
                        <BookIcon className="size-5" />
                      </span>
                      <h3 className="font-bold text-ink">{course.title}</h3>
                    </div>
                    <span className="shrink-0 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-ink-soft ring-1 ring-inset ring-line">
                      {formatFaNumber(course.completedLessons)} از {formatFaNumber(course.totalLessons)}
                    </span>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span>پیشرفت دوره</span>
                      <span className="font-bold tabular-nums text-ink-soft">{formatFaNumber(percent)}٪</span>
                    </div>
                    <ProgressBar
                      value={percent}
                      label={`پیشرفت ${course.title}`}
                      size="sm"
                      className="mt-1.5"
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
                    <Link
                      href={`/courses/${course.slug}`}
                      className="text-xs font-semibold text-brand-ink transition hover:text-brand"
                    >
                      جزئیات دوره
                    </Link>
                    {course.nextLesson ? (
                      <Link
                        href={`/courses/${course.slug}/lessons/${course.nextLesson.slug}`}
                        className="rounded-xl bg-ink px-3 py-1.5 text-xs font-bold text-canvas transition hover:opacity-85"
                      >
                        ادامه: {course.nextLesson.title}
                      </Link>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-xl bg-accent-soft px-3 py-1.5 text-xs font-bold text-accent-ink">
                        همهٔ درس‌ها را دیده‌ای
                        <CheckIcon className="size-3.5" />
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="recent-activity" className="space-y-3">
        <SectionHeader id="recent-activity" title="فعالیت اخیر" />

        {data.recentAttempts.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line-strong bg-surface p-8 text-center text-sm text-muted">
            هنوز کوییزی نداده‌ای. اولین درس را باز کن و بعد از خواندن، کوییز را کامل کن.
          </div>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
            {data.recentAttempts.map((attempt) => (
              <li
                key={attempt.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition hover:bg-surface-2/60"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={`size-2.5 shrink-0 rounded-full ${
                      attempt.score === attempt.maxScore ? "bg-accent" : "bg-brand"
                    }`}
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">
                      {attempt.lessonTitle}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {attempt.courseTitle} · {formatFaDate(attempt.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`rounded-full px-3 py-1 font-bold ${
                      attempt.score === attempt.maxScore
                        ? "bg-accent-soft text-accent-ink ring-1 ring-inset ring-accent/20"
                        : "bg-surface-2 text-ink-soft ring-1 ring-inset ring-line"
                    }`}
                  >
                    {formatFaNumber(attempt.score)} از {formatFaNumber(attempt.maxScore)}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 font-bold ${
                      attempt.xpEarned > 0
                        ? "bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/20"
                        : "bg-surface-2 text-muted"
                    }`}
                  >
                    {attempt.xpEarned > 0 ? (
                      <XpAmount amount={attempt.xpEarned} signed />
                    ) : (
                      "بدون XP"
                    )}
                  </span>
                  <Link
                    href={`/courses/${attempt.courseSlug}/lessons/${attempt.lessonSlug}`}
                    className="font-semibold text-brand-ink transition hover:text-brand"
                  >
                    مرور
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
