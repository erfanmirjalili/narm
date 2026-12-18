import type { Metadata } from "next";
import { requireUser } from "@/server/auth/guards";
import { getBadgeLibrary, getBadgeSummary } from "@/server/db/badges";
import { BadgeCard } from "@/components/badge-card";
import { ProgressBar } from "@/components/progress-bar";
import { AwardIcon, SparklesIcon } from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "دستاوردها",
};

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

export default async function AchievementsPage() {
  const user = await requireUser("/achievements");
  const [badges, summary] = await Promise.all([
    getBadgeLibrary(user.id),
    getBadgeSummary(user.id),
  ]);
  const percent =
    summary.totalCount === 0
      ? 0
      : Math.round((summary.earnedCount / summary.totalCount) * 100);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="دستاوردها"
        icon={AwardIcon}
        title="نشان‌های تو"
        description="نشان‌ها XP یا پاداش دیگری نمی‌دهند؛ فقط ثابت‌کنندهٔ صادق‌اند از اینکه واقعاً چه کرده‌ای. اول از همه یک درس را تمام کن تا اولین نشانت را بگیری."
      />

      <section
        aria-label="خلاصهٔ دستاوردها"
        className="relative overflow-hidden rounded-[2rem] bg-inverse-bg p-6 text-inverse-text shadow-2xl ring-1 ring-inverse-border sm:p-7"
      >
        <div aria-hidden="true" className="arcade-grid pointer-events-none absolute inset-0 opacity-40" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-inverse-glow-primary blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -start-16 size-56 rounded-full bg-inverse-glow-success blur-3xl"
        />

        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-warn via-accent to-brand text-on-brand shadow-[0_16px_40px_-16px_color-mix(in_srgb,var(--warning)_75%,transparent)]">
              <AwardIcon className="size-8" />
            </span>
            <div>
              <p className="text-[11px] font-bold tracking-widest text-inverse-brand">
                گنجینهٔ نشان‌ها
              </p>
              <p className="mt-1 inline-flex items-center gap-2 rounded-full bg-inverse-surface px-3.5 py-1.5 text-sm font-black ring-1 ring-inset ring-inverse-border">
                <SparklesIcon className="size-4 text-inverse-success" />
                {summary.earnedCount} از {summary.totalCount} نشان
              </p>
              <p className="mt-2 text-xs leading-6 text-inverse-muted">
                {summary.lockedCount > 0
                  ? `${fa(summary.lockedCount)} نشان دیگر منتظر توست.`
                  : "همهٔ نشان‌ها را گرفته‌ای؛ آفرین!"}
              </p>
            </div>
          </div>

          <div className="w-full max-w-xs rounded-2xl bg-inverse-surface p-4 ring-1 ring-inset ring-inverse-border">
            <div className="flex items-center justify-between text-[11px] font-bold">
              <span className="text-inverse-muted">پیشرفت گنجینه</span>
              <span className="text-inverse-success">{fa(percent)}٪</span>
            </div>
            <ProgressBar
              value={percent}
              label="درصد نشان‌های کسب‌شده"
              tone="inverse"
              size="md"
              className="mt-2.5"
            />
            <p className="mt-2 text-[11px] text-inverse-muted">
              {summary.earnedCount > 0
                ? "هر نشان یک خاطرهٔ واقعی از مسیر توست."
                : "با کامل کردن اولین درس، اولین مهر مسیرت ثبت می‌شود."}
            </p>
          </div>
        </div>
      </section>

      <section aria-labelledby="badge-library-title" className="space-y-4">
        <SectionHeader
          id="badge-library-title"
          title="کتابخانهٔ نشان‌ها"
          meta={
            summary.lockedCount > 0
              ? `${fa(summary.lockedCount)} نشان قفل · شرایط هر کدام را بخوان`
              : "همه باز شده‌اند"
          }
        />

        {badges.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line-strong bg-surface p-10 text-center shadow-card">
            <p className="text-sm font-bold text-ink">هنوز نشانی تعریف نشده است.</p>
            <p className="mt-2 text-sm text-muted">
              وقتی نشان‌ها به دیتابیس اضافه شوند، همین‌جا نمایش داده می‌شوند.
            </p>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {badges.map((badge) => (
              <BadgeCard key={badge.code} badge={badge} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
