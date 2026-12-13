import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { XpAmount } from "@/components/xp-amount";
import { requireUser } from "@/server/auth/guards";
import { getFriendsOverview } from "@/server/services/friends";
import { displayName } from "@/server/db/friends";
import {
  acceptFriendAction,
  declineFriendAction,
  removeFriendAction,
  sendFriendRequestAction,
} from "@/server/actions/friends";

export const metadata: Metadata = { title: "دوستان" };

type FriendsPageProps = {
  searchParams: Promise<{ ok?: string; error?: string }>;
};

const OK_MESSAGES: Record<string, string> = {
  sent: "درخواست دوستی فرستاده شد.",
  "already-pending": "این درخواست از قبل در انتظار پاسخ است.",
  "already-friends": "شما از قبل دوست هستید.",
  accepted: "درخواست دوستی پذیرفته شد.",
  declined: "درخواست دوستی رد شد.",
  removed: "دوستی حذف شد.",
};

export default async function FriendsPage({ searchParams }: FriendsPageProps) {
  const user = await requireUser("/friends");
  const { ok, error } = await searchParams;
  const { friends, incoming, outgoing } = await getFriendsOverview(user.id);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-widest text-brand">اجتماعی</p>
          <h1 className="mt-1 text-2xl font-bold text-ink">دوستان</h1>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">
            دوست اضافه کن، درخواست‌ها را بپذیر و رتبهٔ هفتگی‌تان را ببین. لیدربورد فقط
            دوستان تأییدشده و خودت را نشان می‌دهد.
          </p>
        </div>
        <Link
          href="/leaderboard"
          className="rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-on-brand transition hover:bg-brand-strong"
        >
          لیدربورد هفتگی
        </Link>
      </header>

      {ok && OK_MESSAGES[ok] ? (
        <p role="status" className="rounded-xl bg-accent-soft px-4 py-3 text-sm text-accent-ink">
          {OK_MESSAGES[ok]}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger-ink">
          {error}
        </p>
      ) : null}

      <section className="rounded-2xl border border-line bg-surface p-5 shadow-card">
        <h2 className="text-lg font-bold text-ink">افزودن دوست</h2>
        <p className="mt-1 text-xs text-muted">
          ایمیل حساب دوستت را دقیق وارد کن. فهرست کاربران قابل مرور نیست.
        </p>
        <form action={sendFriendRequestAction} className="mt-4 flex flex-wrap items-center gap-2">
          <input
            name="email"
            type="email"
            required
            maxLength={200}
            dir="ltr"
            placeholder="friend@example.com"
            aria-label="ایمیل دوست"
            className="min-w-56 flex-1 rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
          <button
            type="submit"
            className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand transition hover:bg-brand-strong"
          >
            ارسال درخواست
          </button>
        </form>
      </section>

      {incoming.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-ink">
            درخواست‌های دریافتی
            <span className="ms-2 rounded-full bg-warn-soft px-2 py-0.5 text-[11px] font-semibold text-warn-ink">
              {incoming.length}
            </span>
          </h2>
          <ul className="space-y-2">
            {incoming.map((request) => (
              <li
                key={request.id}
                data-testid={`incoming-${request.id}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card"
              >
                <div className="flex items-center gap-3">
                  <Avatar name={displayName(request.other)} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {displayName(request.other)}
                    </p>
                    <p className="truncate text-[11px] text-muted" dir="ltr">
                      {request.other.email}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <form action={acceptFriendAction}>
                    <input type="hidden" name="friendshipId" value={request.id} />
                    <button
                      type="submit"
                      data-testid={`accept-${request.id}`}
                      className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition hover:opacity-90"
                    >
                      پذیرش
                    </button>
                  </form>
                  <form action={declineFriendAction}>
                    <input type="hidden" name="friendshipId" value={request.id} />
                    <button
                      type="submit"
                      className="rounded-xl border border-line px-3.5 py-2 text-sm font-semibold text-muted transition hover:bg-danger-soft hover:text-danger-ink"
                    >
                      رد
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-ink">
          دوستان من
          <span className="ms-2 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold text-muted">
            {friends.length}
          </span>
        </h2>

        {friends.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line-strong bg-surface p-6 text-sm text-muted">
            هنوز دوستی نداری. با ایمیل دعوت کن تا لیدربورد هفتگی‌تان فعال شود.
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {friends.map((friend) => (
              <li
                key={friend.id}
                data-testid={`friend-${friend.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={displayName(friend.other)} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {displayName(friend.other)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      سطح {friend.other.level} ·{" "}
                      <XpAmount amount={friend.other.xp} />
                    </p>
                  </div>
                </div>
                <form action={removeFriendAction}>
                  <input type="hidden" name="friendshipId" value={friend.id} />
                  <button
                    type="submit"
                    className="rounded-lg border border-line px-3 py-1.5 text-xs text-muted transition hover:bg-danger-soft hover:text-danger-ink"
                  >
                    حذف
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      {outgoing.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-ink">درخواست‌های ارسالی</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {outgoing.map((request) => (
              <li
                key={request.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
              >
                <span className="font-semibold text-ink-soft">
                  {displayName(request.other)}
                </span>
                <span className="text-xs text-muted" dir="ltr">
                  {request.other.email}
                </span>
                <span className="rounded-full bg-warn-soft px-2 py-0.5 text-[11px] font-semibold text-warn-ink">
                  در انتظار پاسخ
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
