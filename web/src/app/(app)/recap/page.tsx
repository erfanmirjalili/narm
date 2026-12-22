import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader, SectionHeader } from "@/components/ui";
import { WeeklyRecapActions } from "@/components/weekly-recap-actions";
import { WeeklyPlanCard, type WeeklyPlanMessage } from "@/components/weekly-plan-card";
import {
  ChartIcon,
  FlameIcon,
  SparklesIcon,
  TargetIcon,
} from "@/components/icons";
import { ProgressBar } from "@/components/progress-bar";
import { XpAmount } from "@/components/xp-amount";
import { formatFaNumber } from "@/domain/format";
import { DAILY_REWARDS } from "@/domain/gamification/daily";
import { buildWeeklyRecapText } from "@/domain/gamification/weekly-recap";
import { requireUser } from "@/server/auth/guards";
import { getWeeklyRecap } from "@/server/services/weekly-recap";
import { getWeeklyPlan } from "@/server/services/weekly-plan";

export const metadata: Metadata = {
  title: "کارت هفته",
};

const weekday = new Intl.DateTimeFormat("fa-IR", {
  weekday: "narrow",
  timeZone: "UTC",
});

type RecapPageProps = {
  searchParams: Promise<{ ok?: string; error?: string }>;
};

export default async function WeeklyRecapPage({ searchParams }: RecapPageProps) {
  const user = await requireUser("/recap");
  const now = new Date();
  const [{ ok, error }, recap, plan] = await Promise.all([
    searchParams,
    getWeeklyRecap(user.id),
    getWeeklyPlan(user.id, now, user.timeZone),
  ]);
  if (!recap) redirect("/dashboard");
  const planMessage: WeeklyPlanMessage = error
    ? { kind: "error", text: error }
    : ok === "plan"
      ? {
          kind: "ok",
          text:
            plan.view.status === "reached"
              ? "هدف این هفته ثبت شد؛ به آن رسیده‌ای."
              : "هدف این هفته ثبت شد. هر وقت خواستی می‌توانی عوضش کنی.",
        }
      : null;

  const peak = Math.max(1, ...recap.week.days.map((day) => day.answers));
  const summaryText = buildWeeklyRecapText({
    name: recap.name,
    activeDays: recap.week.totals.activeDays,
    answers: recap.week.totals.answers,
    lessons: recap.week.totals.lessons,
    accuracy: recap.accuracy,
    xpEarned: recap.xpEarned,
    streak: recap.streak,
    focusLesson: recap.focusLesson,
  });

  return (
    <div data-testid="weekly-recap" className="space-y-6">
      <PageHeader
        eyebrow="مرور هفته"
        icon={ChartIcon}
        title="کارت هفتهٔ تو"
        description="خلاصهٔ این هفته‌ات را ببین و اگر خواستی به‌صورت تصویر ذخیره یا به اشتراک بگذار. این کارت کاملاً اختیاری است و چیزی خودکار منتشر نمی‌شود."
        actions={
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-ink-soft transition hover:border-line-strong hover:bg-surface-2 hover:text-ink"
          >
            بازگشت به داشبورد
          </Link>
        }
      />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-3xl border border-line bg-surface p-4 shadow-card sm:p-5">
          <p className="text-xs font-semibold text-muted">روزهای فعال</p>
          <p className="mt-2 text-2xl font-bold text-ink">
            {formatFaNumber(recap.week.totals.activeDays)} از ۷
          </p>
          <p className="mt-1 text-xs text-muted">روز بدون فعالیت صفر حساب می‌شود.</p>
        </div>
        <div className="rounded-3xl border border-line bg-surface p-4 shadow-card sm:p-5">
          <p className="text-xs font-semibold text-muted">پاسخ‌ها</p>
          <p className="mt-2 text-2xl font-bold text-ink">
            {formatFaNumber(recap.week.totals.answers)}
          </p>
          <p className="mt-1 text-xs text-muted">
            دقت {formatFaNumber(recap.accuracy)}٪ این هفته
          </p>
        </div>
        <div className="rounded-3xl border border-line bg-surface p-4 shadow-card sm:p-5">
          <p className="text-xs font-semibold text-muted">کوییزها</p>
          <p className="mt-2 text-2xl font-bold text-ink">
            {formatFaNumber(recap.week.totals.lessons)}
          </p>
          <p className="mt-1 text-xs text-muted">درس‌های کامل‌شده در این هفته</p>
        </div>
        <div className="rounded-3xl border border-line bg-surface p-4 shadow-card sm:p-5">
          <p className="text-xs font-semibold text-muted">XP این هفته</p>
          <p className="mt-2 text-2xl font-bold text-ink">
            <XpAmount amount={recap.xpEarned} />
          </p>
          <p className="mt-1 text-xs text-muted">
            سطح {formatFaNumber(recap.level)}
          </p>
        </div>
      </section>

      <WeeklyPlanCard plan={plan} returnTo="/recap" message={planMessage} />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <section className="rounded-3xl border border-line bg-surface p-5 shadow-card">
          <SectionHeader id="recap-week" title="ریتم این هفته" />
          <div
            role="img"
            aria-label={`فعالیت هفتگی: ${formatFaNumber(recap.week.totals.activeDays)} روز فعال و ${formatFaNumber(recap.week.totals.answers)} پاسخ`}
            className="mt-4 flex items-end gap-2"
          >
            {recap.week.days.map((day) => {
              const height = day.active
                ? Math.max(10, Math.round((day.answers / peak) * 100))
                : 4;
              return (
                <div
                  key={day.day.toISOString()}
                  className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
                  title={`${formatFaNumber(day.answers)} پاسخ`}
                >
                  <div className="flex h-28 w-full items-end rounded-xl bg-surface-2 p-1 ring-1 ring-inset ring-line-soft">
                    <span
                      className={`w-full rounded-lg ${
                        day.active
                          ? "bg-gradient-to-t from-brand to-brand-strong"
                          : "bg-line-strong/40"
                      }`}
                      style={{ height: `${height}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-muted">
                    {weekday.format(day.day)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-warn/25 bg-warn-soft/45 p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold text-warn-ink">
                <FlameIcon className="size-3.5" />
                استریک فعلی
              </p>
              <p className="mt-1.5 text-lg font-bold text-ink">
                {formatFaNumber(recap.streak)} روز پیاپی
              </p>
              <p className="mt-1 text-xs leading-5 text-muted">
                کارت مرخصی استریک: {formatFaNumber(recap.graceCards)} از{" "}
                {formatFaNumber(DAILY_REWARDS.graceMax)}
              </p>
            </div>
            <div className="rounded-2xl border border-brand/25 bg-brand-soft/45 p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold text-brand-ink">
                <TargetIcon className="size-3.5" />
                تمرکز بعدی
              </p>
              <p className="mt-1.5 text-sm font-bold leading-6 text-ink">
                {recap.focusLesson ?? "هنوز موضوع ضعیفی ثبت نشده است"}
              </p>
              <Link
                href="/dashboard#adaptive-path"
                className="mt-1 inline-block text-xs font-semibold text-brand-ink hover:underline"
              >
                دیدن مسیر تطبیقی ←
              </Link>
            </div>
          </div>

          {recap.week.totals.answers > 0 ? (
            <div className="mt-4">
              <ProgressBar
                value={(recap.week.totals.activeDays / 7) * 100}
                label="درصد روزهای فعال هفته"
                size="sm"
              />
              <p className="mt-1.5 text-xs text-muted">
                {formatFaNumber(recap.week.totals.activeDays)} روز از ۷ روز این هفته
                فعالیت داشتی.
              </p>
            </div>
          ) : (
            <p className="mt-4 rounded-2xl border border-dashed border-line-strong bg-surface-2/40 px-4 py-3 text-xs leading-6 text-muted">
              این هفته هنوز فعالیتی ثبت نشده است؛ با اولین کوییز امروز، کارت هفته
              هم پرمی‌شود.
            </p>
          )}
        </section>

        <aside className="rounded-3xl border border-line bg-surface p-5 shadow-card">
          <SectionHeader id="recap-card" title="کارت قابل اشتراک" />
          <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-surface-2">
            <Image
              src="/recap/card?format=square"
              width={1080}
              height={1080}
              unoptimized
              alt={`کارت هفتهٔ ${recap.name ?? "یادگیرنده"}`}
              className="h-auto w-full"
            />
          </div>
          <div className="mt-4">
            <WeeklyRecapActions summaryText={summaryText} />
          </div>
          <p className="mt-4 flex items-start gap-1.5 text-xs leading-5 text-muted">
            <SparklesIcon className="mt-0.5 size-3.5 shrink-0 text-brand" />
            این کارت به XP، استریک یا رقابت اضافه نمی‌کند؛ فقط تصویری از هفتهٔ خودت
            است.
          </p>
        </aside>
      </div>
    </div>
  );
}
