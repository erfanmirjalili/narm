import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ComponentType, ReactNode } from "react";
import { requireUser } from "@/server/auth/guards";
import { getDashboardData } from "@/server/db/dashboard";
import { getDailyStatus } from "@/server/db/daily";
import { getPlacementSummary } from "@/server/db/placement";
import { getReviewSummary } from "@/server/db/review";
import { getBadgeLibrary } from "@/server/db/badges";
import { getQuestBoard } from "@/server/db/quests";
import { getAdaptiveSummary } from "@/server/db/adaptive";
import { pickNextStep } from "@/domain/gamification/adaptive";
import { xpForLevel, xpIntoLevel, xpToNextLevel } from "@/domain/gamification/rules";
import { ProgressBar } from "@/components/progress-bar";
import { XpAmount } from "@/components/xp-amount";
import {
  BoltIcon,
  BookIcon,
  LayersIcon,
  TargetIcon,
} from "@/components/icons";

export const metadata: Metadata = {
  title: "پیشرفت من",
};

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium" }).format(date);
}

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
}: {
  label: string;
  value: string;
  hint?: ReactNode;
  icon: ComponentType<{ className?: string }>;
}) {
  return (
    <div className="group rounded-2xl border border-line bg-surface p-5 shadow-card transition motion-safe:hover:-translate-y-0.5 hover:border-line-strong hover:shadow-pop">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted">{label}</p>
        <span className="grid size-8 place-items-center rounded-lg bg-surface-2 text-ink-soft transition group-hover:bg-brand-soft group-hover:text-brand-ink">
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-2 text-2xl font-black text-ink">{value}</p>
      {hint ? <p className="mt-1 text-[11px] leading-5 text-muted">{hint}</p> : null}
    </div>
  );
}

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");

  // Admins do not have a learner progress view; their home is moderation.
  if (user.role === "ADMIN") redirect("/admin/moderation");

  const [data, daily, placement, review, badges, quests, adaptive] =
    await Promise.all([
      getDashboardData(user.id),
      getDailyStatus(user.id, new Date(), user.timeZone),
      getPlacementSummary(user.id),
      getReviewSummary(user.id),
      getBadgeLibrary(user.id),
      getQuestBoard(user.id, new Date(), user.timeZone),
      getAdaptiveSummary(user.id, new Date(), user.timeZone),
    ]);
  const earnedBadges = badges.filter((badge) => badge.earnedAt !== null);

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
  const dayLabel = new Intl.DateTimeFormat("fa-IR", { day: "numeric" });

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

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-widest text-brand">پیشرفت من</p>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl">
          {user.name ?? "یادگیرنده"}، اینجا مسیرت را می‌بینی
        </h1>
        <p className="max-w-2xl text-sm leading-7 text-muted">
          از اینجا می‌بینی کجای مسیری، امروز چه کاری بیشتر کمکت می‌کند و با هر
          کوییز چه چیزی به دست آورده‌ای.
        </p>
      </header>

      <section
        aria-labelledby="next-step-title"
        data-testid="next-step"
        data-kind={nextStep.kind}
        className="rounded-3xl border border-brand/30 bg-gradient-to-bl from-brand-soft via-surface to-surface p-5 shadow-card sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold tracking-widest text-brand-ink">
              قدم بعدی
            </p>
            <h2
              id="next-step-title"
              className="mt-1 text-lg font-bold text-ink sm:text-xl"
            >
              {nextStep.title}
            </h2>
            <p className="mt-1 max-w-2xl text-sm leading-7 text-muted">
              {nextStep.description}
            </p>
            {nextStep.kind === "quest" && activeQuest ? (
              <div className="mt-3 max-w-sm">
                <ProgressBar
                  value={Math.min(
                    100,
                    Math.round(
                      (activeQuest.progress / Math.max(1, activeQuest.target)) * 100,
                    ),
                  )}
                  label={`پیشرفت کوئست ${activeQuest.title}`}
                  size="sm"
                />
              </div>
            ) : null}
          </div>
          <Link
            href={nextStep.href}
            className="shrink-0 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand-strong"
          >
            همین حالا شروع کن ←
          </Link>
        </div>
      </section>

      {user.role === "TEACHER" ? (
        <section
          aria-labelledby="teacher-tools"
          className="rounded-3xl border border-brand/30 bg-gradient-to-bl from-brand-soft via-surface to-surface p-5 shadow-card sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-widest text-brand-ink">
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
                className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-on-brand transition hover:bg-brand-strong"
              >
                + دورهٔ جدید
              </Link>
              <Link
                href="/teacher/courses"
                className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink-soft transition hover:border-line-strong hover:text-ink"
              >
                مدیریت دوره‌ها
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-[1.15fr_2fr]">
        <div className="relative overflow-hidden rounded-3xl bg-inverse-bg p-6 text-inverse-text shadow-2xl ring-1 ring-inverse-border">
          <div className="pointer-events-none absolute -end-16 -top-20 size-52 rounded-full bg-inverse-glow-primary blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -start-16 size-52 rounded-full bg-inverse-glow-success blur-3xl" />

          <div className="relative flex items-center gap-5">
            <div
              className="grid size-24 shrink-0 place-items-center rounded-full"
              style={{
                background: `conic-gradient(color-mix(in srgb, var(--brand) 65%, white) ${levelProgress * 3.6}deg, var(--inverse-highlight) 0deg)`,
              }}
              role="img"
              aria-label={`${levelProgress}% پیشرفت تا سطح ${user.level + 1}`}
            >
              <div className="grid size-[84px] place-items-center rounded-full bg-inverse-bg">
                <span className="text-[10px] text-inverse-muted">سطح</span>
                <span className="text-3xl font-black leading-none">{user.level}</span>
              </div>
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium text-inverse-muted">XP کل</p>
              <p className="mt-1 text-2xl font-black leading-none text-inverse-text">
                <XpAmount amount={user.xp} />
              </p>
              <p className="mt-1.5 text-[11px] leading-5 text-inverse-muted">
                {levelProgress}% تا سطح {user.level + 1}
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
                label={`پیشرفت تا سطح ${user.level + 1}`}
                tone="inverse"
                size="md"
                className="mt-2"
              />
            </div>
          </div>

          <div className="relative mt-5 grid grid-cols-2 gap-3 border-t border-inverse-border pt-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="grid size-9 shrink-0 place-items-center rounded-lg bg-inverse-surface-strong text-base"
                aria-hidden="true"
              >
                🔥
              </span>
              <div className="min-w-0">
                <p className="text-[10px] text-inverse-muted">استریک</p>
                <p className="truncate text-sm font-bold text-inverse-text">
                  {daily.streak} روز
                </p>
              </div>
            </div>
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="grid size-9 shrink-0 place-items-center rounded-lg bg-inverse-surface-strong text-base"
                aria-hidden="true"
              >
                🎯
              </span>
              <div className="min-w-0">
                <p className="text-[10px] text-inverse-muted">هدف امروز</p>
                <p className="truncate text-sm font-bold text-inverse-text">
                  {daily.goalReached
                    ? "انجام شد ✓"
                    : `${daily.answersToday} از ${daily.goalAnswers}`}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <StatCard
            label="درس کامل‌شده"
            value={String(data.stats.completedLessons)}
            hint="درس‌های یکتایی که حداقل یک بار کامل کرده‌ای"
            icon={BookIcon}
          />
          <StatCard
            label="تلاش در کوییز"
            value={String(data.stats.totalAttempts)}
            hint="شامل تمرین‌های تکراری و بهبود نمره"
            icon={LayersIcon}
          />
          <StatCard
            label="دقت پاسخ‌ها"
            value={`${data.stats.accuracy}%`}
            hint={`${data.stats.correctAnswers} درست از ${data.stats.totalAnswers} پاسخ`}
            icon={TargetIcon}
          />
          <StatCard
            label="XP کل"
            value={String(user.xp)}
            hint={
              <>
                تا <XpAmount amount={remaining} />
              </>
            }
            icon={BoltIcon}
          />
        </div>
      </section>

      <section aria-labelledby="path-tools" className="space-y-3">
        <h2 id="path-tools" className="text-lg font-bold text-ink">
          ابزارهای مسیر
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-ink">تعیین سطح اختیاری</p>
                <p className="mt-1 text-sm leading-6 text-muted">
                  {placement.status === "COMPLETED" && placement.recommendedLesson
                    ? `درس پیشنهادی تو: ${placement.recommendedLesson.title}`
                    : placement.status === "IN_PROGRESS"
                      ? "آزمون تعیین سطح نیمه‌کاره مانده است؛ از همان‌جا ادامه بده."
                      : `${placement.totalQuestions} سؤال کوتاه برای پیدا کردن نقطهٔ شروع. هیچ درسی قفل نمی‌شود.`}
                </p>
              </div>
              <Link
                href="/placement"
                className="shrink-0 rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-canvas transition hover:opacity-85"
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
                className="mt-3 inline-block text-sm font-medium text-brand-ink transition hover:text-brand"
              >
                شروع از درس پیشنهادی ←
              </Link>
            ) : null}
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-ink">مرور اشتباه‌ها</p>
                <p className="mt-1 text-sm leading-6 text-muted">
                  {review.eligibleCount >= review.minQuestions
                    ? `${review.eligibleCount} سؤال از اشتباه‌های ${review.windowDays} روز گذشته آمادهٔ مرور است.`
                    : `با ${review.minQuestions} اشتباه در ${review.windowDays} روز گذشته، مرور فعال می‌شود.`}
                </p>
              </div>
              {review.eligibleCount >= review.minQuestions ? (
                <Link
                  href="/review"
                  className="shrink-0 rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-canvas transition hover:opacity-85"
                >
                  شروع مرور
                </Link>
              ) : (
                <span className="shrink-0 rounded-xl border border-line px-4 py-2 text-sm font-semibold text-muted">
                  در انتظار
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="daily-habits" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="daily-habits" className="text-lg font-bold text-ink">
            عادت روزانه
          </h2>
          <span className="text-xs text-muted">
            <XpAmount amount={daily.xpToday} /> از{" "}
            <XpAmount amount={daily.dailyCap} /> امروز
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted">استریک</p>
              <span className="text-xl" aria-hidden="true">
                🔥
              </span>
            </div>
            <p className="mt-2 text-2xl font-black text-ink">{daily.streak} روز</p>
            <p className="mt-1 text-[11px] leading-5 text-muted">
              {daily.activeToday
                ? "امروز ثبت شد؛ فردا هم برگرد."
                : daily.streak > 0
                  ? "با یک کوییز امروز، استریک را حفظ کن."
                  : "با اولین کوییز، استریک را شروع کن."}
            </p>
            <p className="mt-1 text-[11px] text-muted">
              بهترین رکورد: {daily.longestStreak} روز
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted">هدف امروز</p>
              <span className="text-xl" aria-hidden="true">
                🎯
              </span>
            </div>
            <p className="mt-2 text-2xl font-black text-ink">
              {daily.goalReached
                ? "انجام شد ✓"
                : `${daily.answersToday} از ${daily.goalAnswers} پاسخ`}
            </p>
            <ProgressBar
              value={goalPercent}
              label="پیشرفت هدف روزانه"
              size="sm"
              className="mt-2"
            />
            <p className="mt-1.5 text-[11px] leading-5 text-muted">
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

          <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted">XP امروز</p>
              <span className="text-xl" aria-hidden="true">
                ⚡
              </span>
            </div>
            <p className="mt-2 text-2xl font-black text-ink">{daily.xpToday}</p>
            <ProgressBar
              value={dailyXpPercent}
              label="XP امروز نسبت به سقف روزانه"
              size="sm"
              className="mt-2"
            />
            <p className="mt-1.5 text-[11px] leading-5 text-muted">
              سقف روزانه <XpAmount amount={daily.dailyCap} />؛ فردا از صفر شروع
              می‌شود.
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="daily-quests" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="daily-quests" className="text-lg font-bold text-ink">
            کوئست‌های امروز
          </h2>
          <span className="text-xs text-muted">
            {quests.quests.filter((quest) => quest.status === "COMPLETED").length} از{" "}
            {quests.quests.length} انجام شد
          </span>
        </div>

        <ul className="grid gap-4 sm:grid-cols-3">
          {quests.quests.map((quest) => {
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
                className="flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-card"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold text-ink">{quest.title}</p>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      done
                        ? "bg-accent-soft text-accent-ink"
                        : "bg-brand-soft text-brand-ink"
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

                <p className="mt-2 flex-1 text-xs leading-6 text-muted">
                  {quest.description}
                  {quest.lessonTitle ? (
                    <span className="block text-[11px] text-brand-ink">
                      درس مرتبط: {quest.lessonTitle}
                    </span>
                  ) : null}
                </p>

                <div className="mt-3">
                  <div className="flex items-center justify-between text-[11px] text-muted">
                    <span>پیشرفت</span>
                    <span className="font-semibold tabular-nums text-ink-soft">
                      {Math.min(quest.progress, quest.target)} از {quest.target}
                    </span>
                  </div>
                  <ProgressBar
                    value={percent}
                    label={`پیشرفت کوئست ${quest.title}`}
                    size="sm"
                    className="mt-1"
                  />
                </div>
              </li>
            );
          })}
        </ul>

        <p className="text-[11px] leading-5 text-muted">
          کوئست‌ها هر روز از اشتباه‌های خودت ساخته می‌شوند؛ فقط تا پایان امروز
          قابل اتمام‌اند و XP‌شان یک‌بار پرداخت می‌شود.
        </p>
      </section>

      <section aria-labelledby="adaptive-path" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="adaptive-path" className="text-lg font-bold text-ink">
            مسیر تطبیقی
          </h2>
          <span className="text-xs text-muted">
            پیشنهادها مشورتی‌اند؛ هیچ درسی قفل نمی‌شود
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-ink">موضوعات ضعیف</p>
              <span className="text-[11px] text-muted">۱۴ روز گذشته</span>
            </div>

            {adaptive.weakTopics.length > 0 ? (
              <>
                <ul className="mt-3 space-y-2">
                  {adaptive.weakTopics.slice(0, 3).map((topic) => (
                    <li
                      key={topic.lessonId}
                      data-testid="weak-topic"
                      className="flex items-center justify-between gap-2 rounded-xl bg-surface-2 px-3 py-2"
                    >
                      <Link
                        href={`/courses/${topic.courseSlug}/lessons/${topic.lessonSlug}`}
                        className="min-w-0 truncate text-sm font-semibold text-ink transition hover:text-brand-ink"
                      >
                        {topic.title}
                      </Link>
                      <span className="shrink-0 text-[11px] tabular-nums text-muted">
                        {Math.round(topic.accuracy * 100)}٪ از {topic.answers} پاسخ
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[11px] leading-5 text-muted">
                  {adaptive.weakTopics.length > 3
                    ? `${adaptive.weakTopics.length - 3} موضوع دیگر هم ضعیف است.`
                    : "دقت زیر ۵۰٪ در پاسخ‌های اخیر این درس‌ها را نشان می‌دهد."}
                </p>
              </>
            ) : (
              <p className="mt-3 text-xs leading-6 text-muted">
                هنوز موضوع ضعیفی ثبت نشده است؛ بعد از چند پاسخ اشتباه در یک درس،
                همین‌جا می‌بینیشان.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-ink">فعالیت ۷ روز</p>
              <span className="text-[11px] text-muted">
                {adaptive.week.totals.activeDays} روز فعال
              </span>
            </div>

            {adaptive.week.totals.answers > 0 ? (
              <>
                <div
                  role="img"
                  aria-label={`فعالیت هفت روز گذشته: ${adaptive.week.totals.answers} پاسخ در ${adaptive.week.totals.activeDays} روز`}
                  className="mt-3 flex items-end gap-1.5"
                >
                  {adaptive.week.days.map((day) => {
                    const percent = Math.round((day.answers / peakAnswers) * 100);
                    const height = Math.max(day.active ? 8 : 0, percent);
                    return (
                      <div
                        key={day.day.toISOString()}
                        className="flex min-w-0 flex-1 flex-col items-center gap-1"
                      >
                        <div className="flex h-16 w-full items-end rounded-md bg-surface-2">
                          <div
                            className="w-full rounded-md bg-brand"
                            style={{ height: `${height}%` }}
                            title={`${day.answers} پاسخ`}
                          />
                        </div>
                        <span className="text-[9px] tabular-nums text-muted">
                          {dayLabel.format(day.day)}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-3 text-[11px] leading-5 text-muted">
                  {adaptive.week.totals.answers} پاسخ در {adaptive.week.totals.lessons}{" "}
                  کوییز؛ {adaptive.week.totals.correct} تا درست.
                </p>
              </>
            ) : (
              <p className="mt-3 text-xs leading-6 text-muted">
                این هفته هنوز فعالیتی ثبت نشده است؛ با اولین کوییز امروز، اولین ستون
                پر می‌شود.
              </p>
            )}
          </div>
        </div>
      </section>

      <section aria-labelledby="badges" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="badges" className="text-lg font-bold text-ink">
            نشان‌ها
          </h2>
          <Link
            href="/achievements"
            className="text-sm font-medium text-brand-ink transition hover:text-brand"
          >
            همهٔ دستاوردها ←
          </Link>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-5 shadow-card">
          {earnedBadges.length > 0 ? (
            <>
              <ul className="flex flex-wrap gap-2">
                {earnedBadges.slice(0, 4).map((badge) => (
                  <li
                    key={badge.code}
                    className="rounded-full bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand-ink"
                  >
                    {badge.title}
                  </li>
                ))}
                {earnedBadges.length > 4 ? (
                  <li className="rounded-full bg-surface-2 px-3 py-1.5 text-xs font-semibold text-ink-soft">
                    +{earnedBadges.length - 4} تای دیگر
                  </li>
                ) : null}
              </ul>
              <p className="mt-3 text-[11px] leading-5 text-muted">
                {earnedBadges.length} از {badges.length} نشان کسب شده؛ نشان‌ها XP نمی‌دهند و
                فقط ثبت پیشرفت واقعی‌ت‌اند.
              </p>
            </>
          ) : (
            <>
              <p className="text-sm font-semibold text-ink">هنوز نشانی نگرفته‌ای.</p>
              <p className="mt-2 text-sm leading-6 text-muted">
                با اولین درس کامل‌شده اولین نشانت را می‌گیری؛ شرایط همهٔ نشان‌ها در صفحهٔ
                دستاوردها نوشته شده است.
              </p>
            </>
          )}
        </div>
      </section>

      <section aria-labelledby="my-courses" className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="my-courses" className="text-lg font-bold text-ink">
            دوره‌های من
          </h2>
          <Link
            href="/courses"
            className="text-sm font-medium text-brand-ink transition hover:text-brand"
          >
            همهٔ دوره‌ها ←
          </Link>
        </div>

        {data.courses.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line-strong bg-surface p-8 text-center">
            <p className="text-sm font-semibold text-ink">هنوز در دوره‌ای ثبت‌نام نکرده‌ای.</p>
            <p className="mt-2 text-sm text-muted">
              از فهرست دوره‌ها یکی را انتخاب کن؛ با اولین کوییز، پیشرفتت اینجا ساخته می‌شود.
            </p>
            <Link
              href="/courses"
              className="mt-4 inline-block rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand-strong"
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
                  className="flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-card"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-bold text-ink">{course.title}</h3>
                    <span className="shrink-0 rounded-full bg-surface-2 px-3 py-1 text-xs text-ink-soft">
                      {course.completedLessons} از {course.totalLessons}
                    </span>
                  </div>

                  <div className="mt-3">
                    <div className="flex items-center justify-between text-[11px] text-muted">
                      <span>پیشرفت دوره</span>
                      <span className="font-semibold tabular-nums text-ink-soft">{percent}%</span>
                    </div>
                    <ProgressBar
                      value={percent}
                      label={`پیشرفت ${course.title}`}
                      size="sm"
                      className="mt-1"
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
                    <Link
                      href={`/courses/${course.slug}`}
                      className="font-medium text-brand-ink transition hover:text-brand"
                    >
                      جزئیات دوره
                    </Link>
                    {course.nextLesson ? (
                      <Link
                        href={`/courses/${course.slug}/lessons/${course.nextLesson.slug}`}
                        className="rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-canvas transition hover:opacity-85"
                      >
                        ادامه: {course.nextLesson.title}
                      </Link>
                    ) : (
                      <span className="rounded-lg bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent-ink">
                        همهٔ درس‌ها را دیده‌ای ✓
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
        <h2 id="recent-activity" className="text-lg font-bold text-ink">
          فعالیت اخیر
        </h2>

        {data.recentAttempts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line-strong bg-surface p-8 text-center text-sm text-muted">
            هنوز کوییزی نداده‌ای. اولین درس را باز کن و بعد از خواندن، کوییز را کامل کن.
          </div>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
            {data.recentAttempts.map((attempt) => (
              <li
                key={attempt.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition hover:bg-surface-2"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {attempt.lessonTitle}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {attempt.courseTitle} · {formatDate(attempt.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`rounded-full px-3 py-1 font-semibold ${
                      attempt.score === attempt.maxScore
                        ? "bg-accent-soft text-accent-ink"
                        : "bg-surface-2 text-ink-soft"
                    }`}
                  >
                    {attempt.score} از {attempt.maxScore}
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 font-semibold ${
                      attempt.xpEarned > 0
                        ? "bg-brand-soft text-brand-ink"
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
                    className="font-medium text-brand-ink transition hover:text-brand"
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
