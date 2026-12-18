import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { XpAmount } from "@/components/xp-amount";
import { CheckIcon, TrophyIcon, UserIcon, UsersIcon, XIcon } from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";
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

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

export default async function FriendsPage({ searchParams }: FriendsPageProps) {
  const user = await requireUser("/friends");
  const { ok, error } = await searchParams;
  const { friends, incoming, outgoing } = await getFriendsOverview(user.id);

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="اجتماعی"
        icon={UsersIcon}
        title="دوستان"
        description="دوست اضافه کن، درخواست‌ها را بپذیر و رتبهٔ هفتگی‌تان را ببین. لیدربورد فقط دوستان تأییدشده و خودت را نشان می‌دهد."
        actions={
          <Link
            href="/leaderboard"
            className="inline-flex items-center gap-2 rounded-2xl bg-brand px-4 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
          >
            <TrophyIcon className="size-4" />
            لیدربورد هفتگی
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

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold text-muted">دوستان تأییدشده</p>
            <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/25">
              <UsersIcon className="size-4" />
            </span>
          </div>
          <p className="mt-2 text-2xl font-black tabular-nums text-ink">{fa(friends.length)}</p>
          <p className="mt-1 text-[11px] text-muted">در لیدربورد هفتگی کنار تو هستند</p>
        </div>
        <div className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold text-muted">درخواست‌های دریافتی</p>
            <span className="grid size-9 place-items-center rounded-xl bg-warn-soft text-warn-ink ring-1 ring-inset ring-warn/25">
              <span aria-hidden="true" className="text-base leading-none">📥</span>
            </span>
          </div>
          <p className="mt-2 text-2xl font-black tabular-nums text-ink">{fa(incoming.length)}</p>
          <p className="mt-1 text-[11px] text-muted">
            {incoming.length > 0 ? "منتظر پاسخ تو هستند" : "درخواست جدیدی نداری"}
          </p>
        </div>
        <div className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold text-muted">درخواست‌های ارسالی</p>
            <span className="grid size-9 place-items-center rounded-xl bg-accent-soft text-accent-ink ring-1 ring-inset ring-accent/25">
              <span aria-hidden="true" className="text-base leading-none">📤</span>
            </span>
          </div>
          <p className="mt-2 text-2xl font-black tabular-nums text-ink">{fa(outgoing.length)}</p>
          <p className="mt-1 text-[11px] text-muted">درخواست‌هایی که فرستاده‌ای</p>
        </div>
      </section>

      <section className="relative overflow-hidden rounded-[2rem] border border-brand/25 bg-gradient-to-bl from-brand-soft/70 via-surface to-surface p-5 shadow-card sm:p-6">
        <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0 opacity-20" />
        <div className="relative flex items-start gap-3.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand text-on-brand shadow-sm">
            <UserIcon className="size-5" />
          </span>
          <div>
            <h2 className="text-lg font-black text-ink">افزودن دوست</h2>
            <p className="mt-1 text-xs leading-6 text-muted">
              ایمیل حساب دوستت را دقیق وارد کن. فهرست کاربران قابل مرور نیست.
            </p>
          </div>
        </div>
        <form action={sendFriendRequestAction} className="relative mt-4 flex flex-wrap items-center gap-2.5">
          <input
            name="email"
            type="email"
            required
            maxLength={200}
            dir="ltr"
            placeholder="friend@example.com"
            aria-label="ایمیل دوست"
            className="min-w-56 flex-1 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink shadow-sm outline-none transition placeholder:text-muted focus:border-brand focus:ring-4 focus:ring-brand/15"
          />
          <button
            type="submit"
            className="rounded-2xl bg-brand px-5 py-3 text-sm font-black text-on-brand shadow-sm transition hover:bg-brand-strong"
          >
            ارسال درخواست
          </button>
        </form>
      </section>

      {incoming.length > 0 ? (
        <section aria-labelledby="incoming-title" className="space-y-3">
          <SectionHeader
            id="incoming-title"
            title="درخواست‌های دریافتی"
            meta={
              <span className="inline-flex items-center gap-1.5 rounded-full bg-warn-soft px-2.5 py-1 text-[11px] font-bold text-warn-ink ring-1 ring-inset ring-warn/25">
                {fa(incoming.length)} در انتظار
              </span>
            }
          />
          <ul className="space-y-3">
            {incoming.map((request) => (
              <li
                key={request.id}
                data-testid={`incoming-${request.id}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-warn/30 bg-surface p-4 shadow-card transition hover:border-warn/50 sm:p-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="relative">
                    <Avatar name={displayName(request.other)} />
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-0.5 -end-0.5 size-3 rounded-full bg-warn ring-2 ring-surface"
                    />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-ink">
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
                      className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-on-accent shadow-sm transition hover:brightness-105"
                    >
                      <CheckIcon className="size-4" />
                      پذیرش
                    </button>
                  </form>
                  <form action={declineFriendAction}>
                    <input type="hidden" name="friendshipId" value={request.id} />
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-muted transition hover:border-danger/40 hover:bg-danger-soft hover:text-danger-ink"
                    >
                      <XIcon className="size-3.5" />
                      رد
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="friends-list-title" className="space-y-3">
        <SectionHeader
          id="friends-list-title"
          title="دوستان من"
          meta={
            <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-bold text-muted ring-1 ring-inset ring-line">
              {fa(friends.length)} نفر
            </span>
          }
        />

        {friends.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line-strong bg-surface p-8 text-center shadow-card">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-surface-2 text-muted">
              <UsersIcon className="size-5" />
            </span>
            <p className="mt-3 text-sm font-bold text-ink">هنوز دوستی نداری.</p>
            <p className="mt-1.5 text-sm text-muted">
              با ایمیل دعوت کن تا لیدربورد هفتگی‌تان فعال شود.
            </p>
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {friends.map((friend) => (
              <li
                key={friend.id}
                data-testid={`friend-${friend.id}`}
                className="group relative flex items-center justify-between gap-3 overflow-hidden rounded-3xl border border-line bg-surface p-4 shadow-card transition hover:border-brand/35 hover:shadow-pop"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-y-0 start-0 w-1 bg-gradient-to-b from-brand to-accent opacity-70"
                />
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={displayName(friend.other)} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-black text-ink">
                      {displayName(friend.other)}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                      <span className="rounded-full bg-brand-soft px-2 py-0.5 font-bold text-brand-ink">
                        سطح {fa(friend.other.level)}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 font-semibold text-ink-soft">
                        <XpAmount amount={friend.other.xp} />
                      </span>
                    </p>
                  </div>
                </div>
                <form action={removeFriendAction}>
                  <input type="hidden" name="friendshipId" value={friend.id} />
                  <button
                    type="submit"
                    className="rounded-xl border border-line bg-surface px-3 py-2 text-xs font-semibold text-muted transition hover:border-danger/40 hover:bg-danger-soft hover:text-danger-ink"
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
        <section aria-labelledby="outgoing-title" className="space-y-3">
          <SectionHeader id="outgoing-title" title="درخواست‌های ارسالی" />
          <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
            {outgoing.map((request) => (
              <li
                key={request.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 text-sm transition hover:bg-surface-2/50"
              >
                <span className="flex items-center gap-2.5 font-bold text-ink-soft">
                  <Avatar name={displayName(request.other)} size="sm" />
                  {displayName(request.other)}
                </span>
                <span className="text-xs text-muted" dir="ltr">
                  {request.other.email}
                </span>
                <span className="rounded-full bg-warn-soft px-2.5 py-1 text-[11px] font-bold text-warn-ink ring-1 ring-inset ring-warn/25">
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
