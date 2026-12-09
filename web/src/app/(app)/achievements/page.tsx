import type { Metadata } from "next";
import { requireUser } from "@/server/auth/guards";
import { getBadgeLibrary, getBadgeSummary } from "@/server/db/badges";
import { BadgeCard } from "@/components/badge-card";
import { AwardIcon } from "@/components/icons";

export const metadata: Metadata = {
  title: "دستاوردها",
};

export default async function AchievementsPage() {
  const user = await requireUser("/achievements");
  const [badges, summary] = await Promise.all([
    getBadgeLibrary(user.id),
    getBadgeSummary(user.id),
  ]);

  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs font-semibold tracking-widest text-brand">دستاوردها</p>
        <h1 className="text-2xl font-bold text-ink sm:text-3xl">نشان‌های تو</h1>
        <p className="max-w-2xl text-sm leading-7 text-muted">
          نشان‌ها XP یا پاداش دیگری نمی‌دهند؛ فقط ثابت‌کنندهٔ صادق‌اند از اینکه واقعاً چه
          کرده‌ای. اول از همه یک درس را تمام کن تا اولین نشانت را بگیری.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-brand-soft px-4 py-2 text-sm font-semibold text-brand-ink">
          <AwardIcon className="size-4" />
          {summary.earnedCount} از {summary.totalCount} نشان
        </span>
        <span className="text-xs text-muted">
          {summary.lockedCount > 0
            ? `${summary.lockedCount} نشان دیگر منتظر توست.`
            : "همهٔ نشان‌ها را گرفته‌ای؛ آفرین!"}
        </span>
      </div>

      {badges.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line-strong bg-surface p-8 text-center">
          <p className="text-sm font-semibold text-ink">هنوز نشانی تعریف نشده است.</p>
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
    </div>
  );
}
