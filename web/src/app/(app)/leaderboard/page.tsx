import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { XpAmount } from "@/components/xp-amount";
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

export default async function LeaderboardPage() {
  const user = await requireUser("/leaderboard");
  const board = await getFriendLeaderboard(user.id, new Date(), user.timeZone);
  const viewerOutsideTop =
    board.viewer !== null && !board.top.some((entry) => entry.isViewer);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-widest text-brand">اجتماعی</p>
          <h1 className="mt-1 text-2xl font-bold text-ink">لیدربورد هفتگی</h1>
          <p className="mt-2 text-sm leading-7 text-muted">
            XP این هفته ({weekLabel(board.week.start, board.week.end, user.timeZone)}) بین دوستان
            تأییدشده. XP هفتهٔ قبل در این رتبه حساب نمی‌شود.
          </p>
        </div>
        <Link
          href="/friends"
          className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-ink-soft transition hover:bg-surface-2 hover:text-ink"
        >
          مدیریت دوستان
        </Link>
      </header>

      {board.onlySelf ? (
        <section
          data-testid="leaderboard-empty"
          className="rounded-2xl border border-dashed border-line-strong bg-surface p-8 text-center"
        >
          <p className="text-sm font-semibold text-ink">هنوز دوستی نداری.</p>
          <p className="mt-2 text-sm text-muted">
            با ایمیل دوستت را دعوت کن تا رتبهٔ هفتگی‌تان کنار هم نمایش داده شود.
          </p>
          <Link
            href="/friends"
            className="mt-4 inline-block rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-on-brand transition hover:bg-brand-strong"
          >
            افزودن دوست
          </Link>
        </section>
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="text-sm font-bold text-ink">رتبه‌بندی این هفته</h2>
          <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-muted">
            {board.total} نفر · {board.friendCount} دوست
          </span>
        </div>

        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-start text-[11px] text-muted">
              <th scope="col" className="px-3 py-2 text-start font-medium">
                رتبه
              </th>
              <th scope="col" className="px-3 py-2 text-start font-medium">
                کاربر
              </th>
              <th scope="col" className="px-3 py-2 text-start font-medium">
                سطح
              </th>
              <th scope="col" className="px-3 py-2 text-end font-medium">
                XP این هفته
              </th>
            </tr>
          </thead>
          <tbody>
            {board.top.map((entry) => (
              <tr
                key={entry.userId}
                data-testid={`leaderboard-row-${entry.userId}`}
                aria-current={entry.isViewer ? "true" : undefined}
                className={`border-b border-line last:border-0 ${
                  entry.isViewer ? "bg-brand-soft/60" : ""
                }`}
              >
                <td className="px-3 py-2.5 font-black tabular-nums text-ink-soft">
                  {entry.rank}
                </td>
                <td className="px-3 py-2.5">
                  <span className="flex items-center gap-2">
                    <Avatar name={entry.name} size="sm" />
                    <span className="truncate font-semibold text-ink">{entry.name}</span>
                    {entry.isViewer ? (
                      <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-on-brand">
                        تو
                      </span>
                    ) : null}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-xs text-muted">سطح {entry.level}</td>
                <td className="px-3 py-2.5 text-end font-bold tabular-nums text-accent-ink">
                  {entry.xp}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {viewerOutsideTop && board.viewer ? (
          <div className="flex items-center justify-between gap-2 border-t border-line bg-brand-soft/40 px-3 py-2.5">
            <span className="flex items-center gap-2 text-sm">
              <span className="w-6 text-center font-black tabular-nums text-ink-soft">
                {board.viewer.rank}
              </span>
              <Avatar name={board.viewer.name} size="sm" />
              <span className="font-semibold text-ink">{board.viewer.name}</span>
              <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold text-on-brand">
                تو
              </span>
            </span>
            <span
              data-testid="viewer-rank"
              className="text-sm font-bold tabular-nums text-accent-ink"
            >
              <XpAmount amount={board.viewer.xp} />
            </span>
          </div>
        ) : null}
      </section>

      <p className="text-xs leading-6 text-muted">
        رتبه‌ها از دفتر XP همین هفته محاسبه می‌شوند؛ XP هفتهٔ قبل پاک نمی‌شود، فقط
        در رتبهٔ این هفته نمی‌آید. مرز هفته دوشنبه ۰۰:۰۰ به وقت تهران است.
      </p>
    </div>
  );
}
