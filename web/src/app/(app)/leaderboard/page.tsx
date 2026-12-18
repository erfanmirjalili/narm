import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { XpAmount } from "@/components/xp-amount";
import { BoltIcon, CrownIcon, FlameIcon, TrophyIcon, UsersIcon } from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";
import { requireUser } from "@/server/auth/guards";
import { getFriendLeaderboard } from "@/server/services/friends";

export const metadata: Metadata = { title: "لیدربورد هفتگی" };

const dateFormatterCache = new Map<string, Intl.DateTimeFormat>();

function dateFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = dateFormatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("fa-IR", {
      timeZone,
      day: "numeric",
      month: "long",
    });
    dateFormatterCache.set(timeZone, formatter);
  }
  return formatter;
}

function weekLabel(start: Date, end: Date, timeZone: string): string {
  const formatter = dateFormatter(timeZone);
  const lastMoment = new Date(end.getTime() - 1);
  return `${formatter.format(start)} تا ${formatter.format(lastMoment)}`;
}

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

const medals: Record<number, { ring: string; badge: string; label: string }> = {
  1: {
    ring: "bg-gradient-to-br from-warn via-warn to-brand text-on-warning",
    badge: "bg-warn-soft text-warn-ink ring-warn/30",
    label: "🥇",
  },
  2: {
    ring: "bg-gradient-to-br from-inverse-text via-line-strong to-muted text-on-brand",
    badge: "bg-surface-2 text-ink-soft ring-line-strong",
    label: "🥈",
  },
  3: {
    ring: "bg-gradient-to-br from-brand-strong via-brand to-brand-ink text-on-brand",
    badge: "bg-brand-soft text-brand-ink ring-brand/25",
    label: "🥉",
  },
};

export default async function LeaderboardPage() {
  const user = await requireUser("/leaderboard");
  const board = await getFriendLeaderboard(user.id, new Date(), user.timeZone);
  const viewerOutsideTop =
    board.viewer !== null && !board.top.some((entry) => entry.isViewer);
  const leader = board.top[0] ?? null;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="اجتماعی"
        icon={TrophyIcon}
        title="لیدربورد هفتگی"
        description={
          <>
            XP این هفته ({weekLabel(board.week.start, board.week.end, user.timeZone)}) بین
            دوستان تأییدشده. XP هفتهٔ قبل در این رتبه حساب نمی‌شود.
          </>
        }
        actions={
          <Link
            href="/friends"
            className="inline-flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
          >
            <UsersIcon className="size-4" />
            مدیریت دوستان
          </Link>
        }
      />

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="relative overflow-hidden rounded-3xl border border-warn/30 bg-gradient-to-bl from-warn-soft via-surface to-surface p-5 shadow-card">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-8 -top-10 size-28 rounded-full bg-warn/15 blur-2xl"
          />
          <div className="relative flex items-center justify-between">
            <p className="text-[11px] font-bold text-muted">صدر جدول این هفته</p>
            <span className="grid size-9 place-items-center rounded-xl bg-warn-soft text-warn-ink ring-1 ring-inset ring-warn/25">
              <CrownIcon className="size-4" />
            </span>
          </div>
          <p className="relative mt-2 truncate text-lg font-black text-ink">
            {leader ? leader.name : "هنوز رتبه‌ای نیست"}
          </p>
          <p className="relative mt-1 text-xs text-muted">
            {leader ? (
              <>
                رتبهٔ ۱ · <XpAmount amount={leader.xp} /> این هفته
              </>
            ) : (
              "با افزودن دوست، رقابت شروع می‌شود"
            )}
          </p>
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-brand/30 bg-gradient-to-bl from-brand-soft via-surface to-surface p-5 shadow-card">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-8 -top-10 size-28 rounded-full bg-brand/15 blur-2xl"
          />
          <div className="relative flex items-center justify-between">
            <p className="text-[11px] font-bold text-muted">رتبهٔ تو</p>
            <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/25">
              <TrophyIcon className="size-4" />
            </span>
          </div>
          <p className="relative mt-2 text-2xl font-black tabular-nums text-ink">
            {board.viewer ? `#${fa(board.viewer.rank)}` : "—"}
          </p>
          <p className="relative mt-1 text-xs text-muted">
            {board.viewer
              ? `از بین ${fa(board.total)} نفر`
              : "برای دیدن رتبه، یک کوییز بده"}
          </p>
        </div>

        <div className="relative overflow-hidden rounded-3xl border border-accent/30 bg-gradient-to-bl from-accent-soft via-surface to-surface p-5 shadow-card">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-8 -top-10 size-28 rounded-full bg-accent/15 blur-2xl"
          />
          <div className="relative flex items-center justify-between">
            <p className="text-[11px] font-bold text-muted">XP تو این هفته</p>
            <span className="grid size-9 place-items-center rounded-xl bg-accent-soft text-accent-ink ring-1 ring-inset ring-accent/25">
              <BoltIcon className="size-4" />
            </span>
          </div>
          <p className="relative mt-2 text-2xl font-black tabular-nums text-accent-ink">
            <XpAmount amount={board.viewer?.xp ?? 0} />
          </p>
          <p className="relative mt-1 text-xs text-muted">
            هفتهٔ جدید از دوشنبه ۰۰:۰۰ شروع می‌شود
          </p>
        </div>
      </section>

      {board.onlySelf ? (
        <section
          data-testid="leaderboard-empty"
          className="relative overflow-hidden rounded-3xl border border-dashed border-line-strong bg-surface p-8 text-center shadow-card"
        >
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand-ink">
            <UsersIcon className="size-6" />
          </span>
          <p className="mt-4 text-sm font-bold text-ink">هنوز دوستی نداری.</p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted">
            با ایمیل دوستت را دعوت کن تا رتبهٔ هفتگی‌تان کنار هم نمایش داده شود.
          </p>
          <Link
            href="/friends"
            className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
          >
            افزودن دوست
            <span aria-hidden="true">←</span>
          </Link>
        </section>
      ) : null}

      <section aria-labelledby="weekly-board-title" className="space-y-3">
        <SectionHeader
          id="weekly-board-title"
          title="رتبه‌بندی این هفته"
          meta={`${fa(board.total)} نفر · ${fa(board.friendCount)} دوست`}
        />

        <div className="overflow-hidden rounded-[2rem] border border-line bg-surface shadow-card">
          <div className="relative overflow-hidden bg-gradient-to-l from-brand-soft via-surface-2 to-surface p-5 sm:px-6">
            <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0 opacity-25" />
            <div className="relative flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand shadow-sm">
                  <FlameIcon className="size-5" />
                </span>
                <div>
                  <p className="text-sm font-black text-ink">جدول زندهٔ دوستان</p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {weekLabel(board.week.start, board.week.end, user.timeZone)}
                  </p>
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
                <tr className="border-y border-line bg-surface-2/50 text-start text-[11px] text-muted">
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
                  const medal = medals[entry.rank];

                  return (
                    <tr
                      key={entry.userId}
                      data-testid={`leaderboard-row-${entry.userId}`}
                      aria-current={entry.isViewer ? "true" : undefined}
                      className={`border-b border-line transition last:border-0 ${
                        entry.isViewer
                          ? "bg-brand-soft/70 shadow-[inset_4px_0_0_var(--primary)]"
                          : "hover:bg-surface-2/50"
                      }`}
                    >
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-grid size-9 place-items-center rounded-xl text-xs font-black ${
                            medal
                              ? medal.ring
                              : "bg-surface-2 text-ink-soft ring-1 ring-inset ring-line"
                          }`}
                        >
                          {medal ? medal.label : fa(entry.rank)}
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        <span className="flex items-center gap-2.5">
                          <Avatar name={entry.name} size="sm" />
                          <span className="truncate font-bold text-ink">{entry.name}</span>
                          {entry.isViewer ? (
                            <span className="rounded-full bg-brand px-2.5 py-0.5 text-[10px] font-black text-on-brand">
                              تو
                            </span>
                          ) : null}
                          {entry.rank <= 3 ? (
                            <span
                              className={`hidden rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ring-inset sm:inline ${
                                medal?.badge ?? ""
                              }`}
                            >
                              {entry.rank === 1 ? "قهرمان هفته" : entry.rank === 2 ? "نایب‌قهرمان" : "سوم"}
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
                        <span className="inline-flex items-center gap-1 font-black tabular-nums text-accent-ink">
                          <BoltIcon className="size-3.5" />
                          {entry.xp}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {viewerOutsideTop && board.viewer ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-brand/25 bg-brand-soft/60 px-5 py-4">
              <span className="flex items-center gap-2.5 text-sm">
                <span className="inline-grid size-9 place-items-center rounded-xl bg-surface text-xs font-black tabular-nums text-ink-soft ring-1 ring-inset ring-line">
                  {fa(board.viewer.rank)}
                </span>
                <Avatar name={board.viewer.name} size="sm" />
                <span className="font-bold text-ink">{board.viewer.name}</span>
                <span className="rounded-full bg-brand px-2.5 py-0.5 text-[10px] font-black text-on-brand">
                  تو
                </span>
              </span>
              <span
                data-testid="viewer-rank"
                className="text-sm font-black tabular-nums text-accent-ink"
              >
                <XpAmount amount={board.viewer.xp} />
              </span>
            </div>
          ) : null}
        </div>
      </section>

      <p className="rounded-2xl border border-line bg-surface/60 px-4 py-3 text-xs leading-6 text-muted">
        رتبه‌ها از دفتر XP همین هفته محاسبه می‌شوند؛ XP هفتهٔ قبل پاک نمی‌شود، فقط
        در رتبهٔ این هفته نمی‌آید. مرز هفته دوشنبه ۰۰:۰۰ به وقت تهران است.
      </p>
    </div>
  );
}
