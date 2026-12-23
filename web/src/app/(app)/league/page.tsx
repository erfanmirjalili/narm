import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { XpAmount } from "@/components/xp-amount";
import {
  BoltIcon,
  CheckIcon,
  CrownIcon,
  FlameIcon,
  TrophyIcon,
  UsersIcon,
} from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";
import { formatFaWeekRange } from "@/domain/format";
import { APP_TIME_ZONE } from "@/domain/local-day";
import {
  LEAGUE_TIERS,
  leagueTierInfo,
  type LeagueTier,
} from "@/domain/social/league";
import { joinLeagueAction, leaveLeagueAction } from "@/server/actions/leagues";
import { requireUser } from "@/server/auth/guards";
import { getLeagueOverview } from "@/server/services/leagues";

export const metadata: Metadata = { title: "لیگ‌های هفتگی" };

type LeaguePageProps = {
  searchParams: Promise<{ ok?: string; error?: string }>;
};

const OK_MESSAGES: Record<string, string> = {
  joined:
    "به لیگ این هفته پیوستی. با اولین کوییز، XP هفتگی‌ات در جدول گروه به‌روز می‌شود.",
  left: "از لیگ این هفته خارج شدی. هر وقت خواستی می‌توانی دوباره بپیوندی.",
};

const tierStyles: Record<
  LeagueTier,
  { card: string; badge: string; medal: string; hint: string }
> = {
  BRONZE: {
    card: "border-accent/30 from-accent-soft via-surface to-surface",
    badge: "bg-accent-soft text-accent-ink ring-accent/25",
    medal: "🥉",
    hint: "برای شروع و تثبیت پایه‌ها",
  },
  SILVER: {
    card: "border-line-strong from-surface-3 via-surface to-surface",
    badge: "bg-surface-2 text-ink-soft ring-line-strong",
    medal: "🥈",
    hint: "برای یادگیرندگان با تجربه‌تر",
  },
  GOLD: {
    card: "border-warn/30 from-warn-soft via-surface to-surface",
    badge: "bg-warn-soft text-warn-ink ring-warn/25",
    medal: "🥇",
    hint: "برای سطح‌های بالا و رقابت جدی",
  },
};

const medals: Record<number, { box: string; label: string }> = {
  1: {
    box: "bg-gradient-to-br from-warn via-warn to-brand text-on-warning",
    label: "🥇",
  },
  2: {
    box: "bg-gradient-to-br from-inverse-text via-line-strong to-muted text-on-brand",
    label: "🥈",
  },
  3: {
    box: "bg-gradient-to-br from-brand-strong via-brand to-brand-ink text-on-brand",
    label: "🥉",
  },
};

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

export default async function LeaguePage({ searchParams }: LeaguePageProps) {
  const user = await requireUser("/league");
  const { ok, error } = await searchParams;
  const overview = await getLeagueOverview(user.id);
  const weekLabel = formatFaWeekRange(
    overview.week.start,
    overview.week.end,
    APP_TIME_ZONE,
  );
  const { member, board } = overview;
  const currentTierInfo = leagueTierInfo(overview.tier);
  const memberTierInfo = member ? leagueTierInfo(member.tier) : null;
  const viewer = board?.viewer ?? null;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="رقابت"
        icon={TrophyIcon}
        title="لیگ‌های هفتگی"
        description="هر هفته با یادگیرندگان هم‌سطحت در گروه‌های حداکثر ۲۰ نفره بر اساس XP همان هفته رقابت کن. ورود اختیاری است و فقط اعضای گروهت نام نمایشی و XP هفتگی‌ات را می‌بینند."
        actions={
          <Link
            href="/leaderboard"
            className="inline-flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
          >
            <UsersIcon className="size-4" />
            لیدربورد دوستان
          </Link>
        }
      />

      {ok && OK_MESSAGES[ok] ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-2xl bg-accent-soft px-4 py-3 text-sm font-semibold text-accent-ink ring-1 ring-inset ring-accent/25"
        >
          <CheckIcon className="size-4 shrink-0" />
          {OK_MESSAGES[ok]}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger-ink ring-1 ring-inset ring-danger/25"
        >
          {error}
        </p>
      ) : null}

      <section aria-label="سطح‌های لیگ" className="grid gap-4 sm:grid-cols-3">
        {LEAGUE_TIERS.map((tier) => {
          const style = tierStyles[tier.key];
          const isCurrent = tier.key === overview.tier;
          return (
            <div
              key={tier.key}
              data-testid={`league-tier-${tier.key}`}
              className={`relative overflow-hidden rounded-3xl border bg-gradient-to-bl p-5 shadow-card ${style.card} ${
                isCurrent ? "ring-2 ring-brand/35" : ""
              }`}
            >
              <div className="relative flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-ink">{tier.label}</p>
                <span
                  aria-hidden="true"
                  className={`grid size-10 place-items-center rounded-xl text-lg ring-1 ring-inset ${style.badge}`}
                >
                  {style.medal}
                </span>
              </div>
              <p className="relative mt-2 text-xs font-bold text-ink-soft">
                {tier.rangeLabel}
              </p>
              <p className="relative mt-1 text-[11px] leading-5 text-muted">
                {style.hint}
              </p>
              {isCurrent ? (
                <span className="relative mt-3 inline-flex rounded-full bg-brand px-2.5 py-0.5 text-[10px] font-bold text-on-brand">
                  سطح فعلی تو
                </span>
              ) : null}
            </div>
          );
        })}
      </section>

      {!member || !board || !memberTierInfo ? (
        <section
          data-testid="league-join-card"
          className="overflow-hidden rounded-[2rem] border border-brand/25 bg-surface shadow-card"
        >
          <div className="relative overflow-hidden bg-gradient-to-l from-brand-soft via-surface-2 to-surface p-6 sm:px-7">
            <div
              aria-hidden="true"
              className="dot-grid pointer-events-none absolute inset-0 opacity-25"
            />
            <div className="relative flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-brand/25 bg-surface/80 px-3 py-1 text-[11px] font-bold text-brand-ink">
                  <FlameIcon className="size-3.5" />
                  هفتهٔ {weekLabel}
                </span>
                <h2 className="mt-3 text-xl font-bold text-ink">
                  {currentTierInfo.label} این هفته منتظر توست
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">
                  سطح فعلی‌ات {fa(user.level)} است؛ با ورود، عضو یک گروه از{" "}
                  {currentTierInfo.label} ({currentTierInfo.rangeLabel}) می‌شوی.
                  اگر میان هفته سطحت بالا برود، تا شنبهٔ بعد در همین گروه می‌مانی.
                </p>
              </div>
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand shadow-sm">
                <CrownIcon className="size-6" />
              </span>
            </div>
          </div>

          <div className="grid gap-6 p-6 sm:px-7 lg:grid-cols-[1fr_auto] lg:items-end">
            <ul className="space-y-3 text-sm leading-6 text-ink-soft">
              <li className="flex items-start gap-2.5">
                <span className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink">
                  <CheckIcon className="size-3" />
                </span>
                فقط اعضای گروه هم‌سطح تو نام نمایشی، سطح و XP همین هفته‌ات را
                می‌بینند.
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink">
                  <CheckIcon className="size-3" />
                </span>
                گروه‌ها حداکثر ۲۰ نفره‌اند و ورود هر هفته اختیاری و وابسته به خودت
                است.
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink">
                  <CheckIcon className="size-3" />
                </span>
                با اولین کوییز این هفته، XP هفتگی‌ات خودکار در جدول گروه حساب
                می‌شود؛ هفتهٔ جدید شنبه ۰۰:۰۰ به وقت تهران شروع می‌شود.
              </li>
              <li className="flex items-start gap-2.5">
                <span className="mt-1 grid size-5 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink">
                  <CheckIcon className="size-3" />
                </span>
                هر زمان خارج شوی از جدول گروه حذف می‌شوی؛ ورود و خروج هیچ اثری
                روی XP، استریک یا دسترسی‌ات ندارد.
              </li>
            </ul>

            <form action={joinLeagueAction} className="lg:justify-self-end">
              <button
                data-testid="league-join-button"
                type="submit"
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand px-6 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong sm:w-auto"
              >
                <TrophyIcon className="size-4" />
                ورود به لیگ این هفته
              </button>
              <p className="mt-2 text-center text-[11px] text-muted lg:text-start">
                اختیاری و قابل خروج در هر زمان
              </p>
            </form>
          </div>
        </section>
      ) : (
        <section data-testid="league-member-view" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="relative overflow-hidden rounded-3xl border border-brand/30 bg-gradient-to-bl from-brand-soft via-surface to-surface p-5 shadow-card">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold text-muted">گروه تو</p>
                <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/25">
                  <CrownIcon className="size-4" />
                </span>
              </div>
              <p className="mt-2 truncate text-lg font-bold text-ink">
                {memberTierInfo.label}
              </p>
              <p className="mt-1 text-xs text-muted">
                گروه {fa(member.groupNumber)} · {fa(member.memberCount)} از{" "}
                {fa(overview.groupCapacity)} عضو
              </p>
            </div>

            <div className="relative overflow-hidden rounded-3xl border border-warn/30 bg-gradient-to-bl from-warn-soft via-surface to-surface p-5 shadow-card">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold text-muted">رتبهٔ تو در گروه</p>
                <span className="grid size-9 place-items-center rounded-xl bg-warn-soft text-warn-ink ring-1 ring-inset ring-warn/25">
                  <TrophyIcon className="size-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-ink">
                {viewer ? `#${fa(viewer.rank)}` : "—"}
              </p>
              <p className="mt-1 text-xs text-muted">
                از بین {fa(board.total)} نفر در این گروه
              </p>
            </div>

            <div className="relative overflow-hidden rounded-3xl border border-accent/30 bg-gradient-to-bl from-accent-soft via-surface to-surface p-5 shadow-card">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold text-muted">XP تو این هفته</p>
                <span className="grid size-9 place-items-center rounded-xl bg-accent-soft text-accent-ink ring-1 ring-inset ring-accent/25">
                  <BoltIcon className="size-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-bold tabular-nums text-accent-ink">
                <XpAmount amount={viewer?.xp ?? 0} />
              </p>
              <p className="mt-1 text-xs text-muted">
                فقط XP همین هفتهٔ لیگ حساب می‌شود
              </p>
            </div>
          </div>

          {member.tier !== overview.tier ? (
            <p className="rounded-2xl border border-line bg-surface/60 px-4 py-3 text-xs leading-6 text-muted">
              سطحت از زمان ورود تغییر کرده؛ تا پایان همین هفته در{" "}
              {memberTierInfo.label} می‌مانی و از هفتهٔ بعد در سطح جدید وارد لیگ
              می‌شوی.
            </p>
          ) : null}

          <section aria-labelledby="league-board-title" className="space-y-3">
            <SectionHeader
              id="league-board-title"
              title="جدول گروه"
              meta={`${fa(board.total)} عضو · ${weekLabel}`}
            />

            <div className="overflow-hidden rounded-[2rem] border border-line bg-surface shadow-card">
              <div className="relative overflow-hidden bg-gradient-to-l from-brand-soft via-surface-2 to-surface p-5 sm:px-6">
                <div
                  aria-hidden="true"
                  className="dot-grid pointer-events-none absolute inset-0 opacity-25"
                />
                <div className="relative flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand shadow-sm">
                      <FlameIcon className="size-5" />
                    </span>
                    <div>
                      <p className="text-sm font-bold text-ink">
                        {memberTierInfo.label} · گروه {fa(member.groupNumber)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted">{weekLabel}</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/80 px-3 py-1 text-[11px] font-bold text-ink-soft">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
                    به‌روزرسانی با هر کوییز
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead>
                    <tr className="border-y border-line bg-surface-2/50 text-[11px] text-muted">
                      <th scope="col" className="px-5 py-3 text-start font-bold">
                        رتبه
                      </th>
                      <th scope="col" className="px-3 py-3 text-start font-bold">
                        کاربر
                      </th>
                      <th scope="col" className="px-3 py-3 text-start font-bold">
                        سطح
                      </th>
                      <th scope="col" className="px-5 py-3 text-end font-bold">
                        XP این هفته
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {board.top.map((entry) => {
                      const medal = entry.xp > 0 ? medals[entry.rank] : undefined;

                      return (
                        <tr
                          key={entry.userId}
                          data-testid={`league-row-${entry.userId}`}
                          aria-current={entry.isViewer ? "true" : undefined}
                          className={`border-b border-line transition last:border-0 ${
                            entry.isViewer
                              ? "bg-brand-soft/70 shadow-[inset_4px_0_0_var(--primary)]"
                              : "hover:bg-surface-2/50"
                          }`}
                        >
                          <td className="px-5 py-3.5">
                            <span
                              className={`inline-grid size-9 place-items-center rounded-xl text-xs font-bold ${
                                medal
                                  ? medal.box
                                  : "bg-surface-2 text-ink-soft ring-1 ring-inset ring-line"
                              }`}
                            >
                              {medal ? medal.label : fa(entry.rank)}
                            </span>
                          </td>
                          <td className="px-3 py-3.5">
                            <span className="flex items-center gap-2.5">
                              <Avatar name={entry.name} size="sm" />
                              <span className="truncate font-bold text-ink">
                                {entry.name}
                              </span>
                              {entry.isViewer ? (
                                <span className="rounded-full bg-brand px-2.5 py-0.5 text-[10px] font-bold text-on-brand">
                                  تو
                                </span>
                              ) : null}
                              {entry.rank <= 3 && entry.xp > 0 ? (
                                <span className="hidden rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-bold text-ink-soft ring-1 ring-inset ring-line sm:inline">
                                  {entry.rank === 1
                                    ? "قهرمان گروه"
                                    : entry.rank === 2
                                      ? "نایب‌قهرمان"
                                      : "سوم"}
                                </span>
                              ) : null}
                            </span>
                          </td>
                          <td className="px-3 py-3.5">
                            <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-bold text-ink-soft ring-1 ring-inset ring-line">
                              سطح {fa(entry.level)}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-end">
                            <span className="inline-flex items-center gap-1 font-bold tabular-nums text-accent-ink">
                              <BoltIcon className="size-3.5" />
                              <XpAmount amount={entry.xp} />
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {board.total === 1 ? (
            <p className="rounded-2xl border border-dashed border-line-strong bg-surface/60 px-4 py-3 text-xs leading-6 text-muted">
              هنوز کسی در گروهت نیست. با اولین کوییز، جدول شکل می‌گیرد و هرچه
              یادگیرندگان بیشتری وارد شوند رقابت جدی‌تر می‌شود؛ می‌توانی از صفحهٔ{" "}
              <Link
                href="/friends"
                className="font-bold text-brand-ink underline decoration-brand/30 underline-offset-4 hover:decoration-brand"
              >
                دوستان
              </Link>{" "}
              لینک دعوت بفرستی.
            </p>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface/60 px-4 py-3">
            <p className="max-w-2xl text-xs leading-6 text-muted">
              رتبه‌ها از دفتر XP همین هفتهٔ لیگ (شنبه تا جمعه به وقت تهران) ساخته
              می‌شوند تا همهٔ اعضای گروه بازهٔ یکسانی داشته باشند. خروج فقط
              عضویتت را از گروه حذف می‌کند و XP، استریک یا دسترسی‌ات دست‌نخورده
              می‌ماند.
            </p>
            <form action={leaveLeagueAction}>
              <button
                data-testid="league-leave-button"
                type="submit"
                className="inline-flex min-h-10 items-center gap-2 rounded-2xl border border-danger/30 bg-danger-soft px-4 py-2 text-xs font-bold text-danger-ink transition hover:border-danger/50"
              >
                خروج از لیگ
              </button>
            </form>
          </div>
        </section>
      )}

      <p className="rounded-2xl border border-line bg-surface/60 px-4 py-3 text-xs leading-6 text-muted">
        لیگ‌های هفتگی یک رقابت اختیاری‌اند: ورود یا خروج، XP و استریک را تغییر
        نمی‌دهد و XP هفته‌های قبل در رتبهٔ این هفته حساب نمی‌شود.
      </p>
    </div>
  );
}
