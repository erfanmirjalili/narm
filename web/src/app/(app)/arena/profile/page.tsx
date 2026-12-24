import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ProgressBar } from "@/components/progress-bar";
import { SparklesIcon, TargetIcon, TrophyIcon } from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";
import {
  ARENA_PROFILE_CAVEAT,
  describeSavedArenaProfile,
} from "@/domain/arena/decision-profile";
import { ARENA_DIMENSION_LABELS } from "@/domain/arena/profile";
import { formatFaNumber } from "@/domain/format";
import { isFeatureEnabled } from "@/lib/features";
import { requireUser } from "@/server/auth/guards";
import { getSavedArenaProfile } from "@/server/services/arena-profile";

export const metadata: Metadata = {
  title: "پروفایل تصمیم‌گیری آرنا",
  robots: { index: false, follow: false },
};

export default async function ArenaProfilePage() {
  await connection();
  if (!isFeatureEnabled("arena")) notFound();

  const user = await requireUser("/arena/profile");
  const profile = await getSavedArenaProfile(user.id);

  return (
    <div className="space-y-6" data-testid="arena-profile-page">
      <PageHeader
        eyebrow="آرنای نارم"
        icon={TrophyIcon}
        title="پروفایل تصمیم‌گیری آرنا"
        description={`${ARENA_PROFILE_CAVEAT} نتیجه‌های سناریوهای یادگیرنده هنگام پایان بازی خودکار ذخیره می‌شوند و نتیجه‌های سناریوهای عمومی را می‌توانی در صفحهٔ نتیجه به‌صورت اختیاری با دکمهٔ ذخیره نگه داری.`}
        actions={
          <>
            <Link
              href="/arena"
              className="inline-flex items-center gap-1.5 rounded-2xl bg-brand px-4 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
            >
              رفتن به آرنا
              <span aria-hidden="true">←</span>
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
            >
              بازگشت به پیشرفت من
            </Link>
          </>
        }
      />

      {!profile ? (
        <section className="rounded-3xl border border-dashed border-line-strong bg-surface p-8 text-center shadow-card">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-surface-2 text-muted">
            <SparklesIcon className="size-5" />
          </span>
          <h2 className="mt-3 text-base font-bold text-ink">
            هنوز نتیجه‌ای ذخیره نکرده‌ای.
          </h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-7 text-muted">
            نتیجهٔ سناریوهای یادگیرنده بعد از تکمیل درس‌های پیش‌نیاز هنگام بازی
            خودکار اینجا ذخیره می‌شود. نتیجهٔ سناریوهای عمومی را هم می‌توانی در
            صفحهٔ نتیجه با دکمهٔ «ذخیره در حساب من» به‌صورت اختیاری نگه داری؛
            بعد اینجا خلاصهٔ سبک تصمیم‌گیری‌ات را می‌بینی.
          </p>
          <Link
            href="/arena"
            className="mt-5 inline-flex min-h-11 items-center rounded-2xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
          >
            انتخاب یک سناریو
          </Link>
        </section>
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-3xl border border-line bg-surface p-5 shadow-card">
              <p className="text-xs font-semibold text-muted">
                نتیجهٔ ذخیره‌شده
              </p>
              <p className="mt-2 text-2xl font-bold text-ink">
                {formatFaNumber(profile.total)}
              </p>
            </div>
            <div className="rounded-3xl border border-brand/25 bg-surface p-5 shadow-card">
              <p className="text-xs font-semibold text-muted">
                میانگین امتیاز
              </p>
              <p className="mt-2 text-2xl font-bold text-brand-ink">
                {formatFaNumber(profile.averageScore)}
              </p>
            </div>
            <div className="rounded-3xl border border-accent/25 bg-surface p-5 shadow-card">
              <p className="text-xs font-semibold text-muted">بهترین امتیاز</p>
              <p className="mt-2 text-2xl font-bold text-accent-ink">
                {formatFaNumber(profile.bestScore)}
              </p>
            </div>
            <div className="rounded-3xl border border-warn/25 bg-surface p-5 shadow-card">
              <p className="text-xs font-semibold text-muted">سبک غالب</p>
              <p className="mt-2 text-base font-bold leading-7 text-ink">
                {profile.dominantProfileTitle}
              </p>
              <p className="mt-1 text-[11px] text-muted">
                در {formatFaNumber(profile.dominantProfileCount)} نتیجه
              </p>
            </div>
          </section>

          <p
            data-testid="arena-profile-summary"
            className="rounded-2xl border border-dashed border-line-strong bg-surface-2/45 px-4 py-3 text-xs font-semibold leading-6 text-ink-soft"
          >
            {describeSavedArenaProfile(profile)}
          </p>

          <div className="grid gap-4 lg:grid-cols-2">
            <section
              aria-labelledby="arena-profile-styles"
              className="rounded-3xl border border-line bg-surface p-5 shadow-card sm:p-6"
            >
              <SectionHeader
                id="arena-profile-styles"
                icon={SparklesIcon}
                title="سبک‌های تصمیم‌گیری"
                meta="فقط از نتیجه‌های ذخیره‌شده"
              />
              <ul className="mt-4 space-y-3">
                {profile.profileCounts.map((entry) => (
                  <li key={entry.key}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-ink">{entry.title}</span>
                      <span className="font-semibold tabular-nums text-muted">
                        {formatFaNumber(entry.count)} نتیجه ·{" "}
                        {formatFaNumber(entry.percent)}٪
                      </span>
                    </div>
                    <ProgressBar
                      value={entry.percent}
                      label={`سهم ${entry.title}`}
                      size="sm"
                      tone={entry.key === profile.dominantProfileKey ? "brand" : "accent"}
                    />
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[11px] leading-6 text-muted">
                این سبک‌ها فقط بازتاب تصمیم‌های همین سناریوهای شبیه‌سازی‌شده‌اند؛
                آزمون روان‌سنجی یا ارزیابی شغلی نیستند.
              </p>
            </section>

            <section
              aria-labelledby="arena-profile-dimensions"
              className="rounded-3xl border border-line bg-surface p-5 shadow-card sm:p-6"
            >
              <SectionHeader
                id="arena-profile-dimensions"
                icon={TargetIcon}
                title="میانگین ابعاد تصمیم"
                meta="از ۰ تا ۱۰۰ در نتیجه‌های ذخیره‌شده"
              />
              <ul className="mt-4 space-y-3">
                {profile.dimensionAverages.map((entry) => (
                  <li key={entry.key}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-ink">
                        {ARENA_DIMENSION_LABELS[entry.key]}
                      </span>
                      <span className="font-bold tabular-nums text-ink-soft">
                        {formatFaNumber(entry.value)}
                      </span>
                    </div>
                    <ProgressBar
                      value={entry.value}
                      label={`میانگین ${ARENA_DIMENSION_LABELS[entry.key]}`}
                      size="sm"
                    />
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <section
              aria-labelledby="arena-profile-scenarios"
              className="rounded-3xl border border-line bg-surface p-5 shadow-card sm:p-6"
            >
              <SectionHeader
                id="arena-profile-scenarios"
                title="سناریوهای ذخیره‌شده"
              />
              <ul className="mt-4 flex flex-wrap gap-2">
                {profile.scenarios.map((scenario) => (
                  <li
                    key={scenario.slug}
                    className="rounded-full border border-line bg-surface-2/50 px-3 py-1.5 text-xs font-semibold text-ink-soft"
                  >
                    {scenario.title} · {formatFaNumber(scenario.count)} نتیجه
                  </li>
                ))}
              </ul>
            </section>

            {profile.latest ? (
              <section
                aria-labelledby="arena-profile-latest"
                className="rounded-3xl border border-line bg-surface p-5 shadow-card sm:p-6"
              >
                <SectionHeader
                  id="arena-profile-latest"
                  title="آخرین نتیجهٔ ذخیره‌شده"
                />
                <p className="mt-3 text-sm font-bold text-ink">
                  {profile.latest.scenarioTitle}
                </p>
                <p className="mt-1 text-xs leading-6 text-muted">
                  امتیاز {formatFaNumber(profile.latest.score)} از ۱۰۰ · سبک{" "}
                  {profile.latest.profileTitle}
                </p>
                <Link
                  href={`/arena/result/${profile.latest.scenarioSlug}/${profile.latest.code}`}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-brand-ink transition hover:text-brand"
                >
                  دیدن نتیجه
                  <span aria-hidden="true">←</span>
                </Link>
              </section>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
