import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { CopyLinkButton } from "@/components/copy-link-button";
import { ProgressBar } from "@/components/progress-bar";
import { XpAmount } from "@/components/xp-amount";
import { CheckIcon, ShareIcon, TargetIcon, TrophyIcon, UserIcon, UsersIcon, XIcon } from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";
import { formatFaDate, formatFaNumber } from "@/domain/format";
import { FRIEND_INVITE_TTL_DAYS } from "@/domain/social/friend-invite";
import { STUDY_PACT_TARGET } from "@/domain/social/study-pact";
import { requireUser } from "@/server/auth/guards";
import { getActiveFriendInvite } from "@/server/services/friend-invites";
import { getFriendsOverview } from "@/server/services/friends";
import { getStudyPactOverview } from "@/server/services/study-pact";
import { displayName } from "@/server/db/friends";
import { requestBaseUrl } from "@/server/http/base-url";
import {
  acceptFriendAction,
  createFriendInviteAction,
  declineFriendAction,
  removeFriendAction,
  revokeFriendInviteAction,
  sendFriendRequestAction,
} from "@/server/actions/friends";
import {
  acceptStudyPactAction,
  setStudyPactAction,
} from "@/server/actions/study-pact";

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
  "pact-created": "عهد مطالعه ثبت شد؛ حالا دوستت باید تأییدش کند.",
  "pact-updated": "هدف عهد به‌روز شد و دوباره منتظر تأیید دوستت است.",
  "pact-unchanged": "همین هدف از قبل ثبت شده بود.",
  "pact-accepted": "عهد مطالعه پذیرفته شد.",
  "pact-already-accepted": "این عهد از قبل پذیرفته شده بود.",
  "invite-created": "لینک دعوت ساخته شد. آن را برای دوستت بفرست.",
  "invite-revoked": "لینک دعوت لغو شد.",
  "invite-accepted": "دعوت دوستی پذیرفته شد؛ حالا با هم دوست هستید.",
};

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

export default async function FriendsPage({ searchParams }: FriendsPageProps) {
  const user = await requireUser("/friends");
  const { ok, error } = await searchParams;
  const [{ friends, incoming, outgoing }, pactOverview, activeInvite, baseUrl] =
    await Promise.all([
      getFriendsOverview(user.id),
      getStudyPactOverview(user.id),
      getActiveFriendInvite(user.id),
      requestBaseUrl(),
    ]);
  const inviteUrl = activeInvite
    ? `${baseUrl}/invite/${activeInvite.token}`
    : null;

  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow="اجتماعی"
        icon={UsersIcon}
        title="دوستان"
        description="دوست اضافه کن، درخواست‌ها را بپذیر و رتبهٔ هفتگی‌تان را ببین. لیدربورد فقط دوستان تأییدشده و خودت را نشان می‌دهد."
        actions={
          <>
            <Link
              href="/leaderboard"
              className="inline-flex items-center gap-2 rounded-2xl bg-brand px-4 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
            >
              <TrophyIcon className="size-4" />
              لیدربورد هفتگی
            </Link>
            <Link
              href="/arena/compare"
              className="inline-flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
            >
              مقایسهٔ نتیجهٔ آرنا
            </Link>
          </>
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
          <p className="mt-2 text-2xl font-bold tabular-nums text-ink">{fa(friends.length)}</p>
          <p className="mt-1 text-[11px] text-muted">در لیدربورد هفتگی کنار تو هستند</p>
        </div>
        <div className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold text-muted">درخواست‌های دریافتی</p>
            <span className="grid size-9 place-items-center rounded-xl bg-warn-soft text-warn-ink ring-1 ring-inset ring-warn/25">
              <span aria-hidden="true" className="text-base leading-none">📥</span>
            </span>
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-ink">{fa(incoming.length)}</p>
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
          <p className="mt-2 text-2xl font-bold tabular-nums text-ink">{fa(outgoing.length)}</p>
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
            <h2 className="text-lg font-bold text-ink">افزودن دوست</h2>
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
            className="rounded-2xl bg-brand px-5 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
          >
            ارسال درخواست
          </button>
        </form>
      </section>

      <section
        aria-labelledby="invite-link-title"
        data-testid="friend-invite-section"
        className="space-y-3"
      >
        <SectionHeader
          id="invite-link-title"
          icon={ShareIcon}
          title="لینک دعوت دوستان"
          meta={
            activeInvite
              ? `فعال تا ${formatFaDate(activeInvite.expiresAt)}`
              : "لینک اختصاصی و قابل‌لغو"
          }
        />
        <p className="text-xs leading-6 text-muted">
          لینک بساز و برای دوستت بفرست. او با باز کردن لینک و پذیرفتن دعوت،
          مستقیم با تو دوست می‌شود و لیدربورد هفتگی‌تان فعال می‌شود؛ بدون
          نیاز به وارد کردن ایمیل.
        </p>

        {inviteUrl && activeInvite ? (
          <div className="space-y-3 rounded-3xl border border-brand/25 bg-surface p-4 shadow-card sm:p-5">
            <label
              htmlFor="invite-link"
              className="block text-xs font-bold text-ink-soft"
            >
              لینک دعوت تو
            </label>
            <input
              id="invite-link"
              data-testid="invite-link"
              type="text"
              readOnly
              value={inviteUrl}
              dir="ltr"
              className="w-full rounded-2xl border border-line bg-surface-2/50 px-4 py-3 text-xs text-ink outline-none selection:bg-brand/20 focus:border-brand focus:ring-4 focus:ring-brand/15"
            />
            <div className="flex flex-wrap items-center gap-2">
              <CopyLinkButton value={inviteUrl} />
              <form action={createFriendInviteAction}>
                <button
                  type="submit"
                  data-testid="regenerate-invite-link"
                  className="inline-flex min-h-11 items-center rounded-2xl border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-ink-soft transition hover:border-line-strong hover:bg-surface-2 hover:text-ink"
                >
                  ساخت لینک جدید
                </button>
              </form>
              <form action={revokeFriendInviteAction}>
                <button
                  type="submit"
                  data-testid="revoke-invite-link"
                  className="inline-flex min-h-11 items-center rounded-2xl border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-muted transition hover:border-danger/40 hover:bg-danger-soft hover:text-danger-ink"
                >
                  لغو لینک
                </button>
              </form>
            </div>
            <p className="text-[11px] leading-6 text-muted">
              با «ساخت لینک جدید» یا «لغو لینک»، لینک‌هایی که قبلاً فرستاده‌ای از
              کار می‌افتند. این لینک تا {formatFaDate(activeInvite.expiresAt)}{" "}
              معتبر است و می‌توانی آن را برای چند دوست بفرستی.
            </p>
          </div>
        ) : (
          <form
            action={createFriendInviteAction}
            className="rounded-3xl border border-dashed border-line-strong bg-surface p-4 shadow-card sm:p-5"
          >
            <button
              type="submit"
              data-testid="create-invite-link"
              className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
            >
              <ShareIcon className="size-4" />
              ساخت لینک دعوت
            </button>
            <p className="mt-2 text-[11px] leading-6 text-muted">
              لینک به‌صورت خودکار بعد از {formatFaNumber(FRIEND_INVITE_TTL_DAYS)}{" "}
              روز منقضی می‌شود و هر زمان می‌توانی لغوش کنی.
            </p>
          </form>
        )}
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
                    <p className="truncate text-sm font-bold text-ink">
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
                    <p className="truncate text-sm font-bold text-ink">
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

      <section
        aria-labelledby="study-pact-title"
        data-testid="study-pact-section"
        className="space-y-3"
      >
        <SectionHeader
          id="study-pact-title"
          icon={TargetIcon}
          title="عهد مطالعهٔ هفته"
          meta="اختیاری · بدون اثر روی XP، استریک یا دسترسی"
        />
        <p className="text-xs leading-6 text-muted">
          با هر دوست تأییدشده می‌توانی برای این هفته عهد ببندی که هر کدام چند
          درس را کامل کنید (از {fa(STUDY_PACT_TARGET.min)} تا{" "}
          {fa(STUDY_PACT_TARGET.max)} درس). پیشرفت از درس‌های کامل‌شدهٔ همین هفته
          حساب می‌شود و اگر نرسیدید هیچ چیزی کم یا قفل نمی‌شود.
        </p>

        {pactOverview.entries.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line-strong bg-surface p-6 text-center text-sm text-muted">
            وقتی دوست تأییدشده داشته باشی، می‌توانی اینجا با او عهد مطالعه ببندی.
          </div>
        ) : (
          <ul className="grid gap-3 md:grid-cols-2">
            {pactOverview.entries.map((entry) => {
              const pact = entry.pact;
              const accepted = Boolean(pact?.accepted);
              return (
                <li
                  key={entry.friend.id}
                  data-testid={`study-pact-${entry.friend.id}`}
                  data-pact-status={
                    !pact ? "none" : accepted ? "accepted" : "pending"
                  }
                  className="rounded-3xl border border-line bg-surface p-4 shadow-card sm:p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={entry.friend.name} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-ink">
                          {entry.friend.name}
                        </p>
                        <p className="text-[11px] text-muted">
                          {!pact
                            ? "هنوز عهدی برای این هفته ندارید."
                            : accepted
                              ? `عهد فعال: هر کدام ${fa(pact.targetLessons)} درس`
                              : `پیشنهاد ${fa(pact.targetLessons)} درس برای این هفته`}
                        </p>
                      </div>
                    </div>
                    {pact ? (
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${
                          accepted
                            ? "bg-accent-soft text-accent-ink ring-accent/25"
                            : "bg-warn-soft text-warn-ink ring-warn/25"
                        }`}
                      >
                        {accepted
                          ? "فعال"
                          : entry.canAccept
                            ? "منتظر پاسخ تو"
                            : "منتظر تأیید دوستت"}
                      </span>
                    ) : null}
                  </div>

                  {!pact ? (
                    <form
                      action={setStudyPactAction}
                      className="mt-4 flex flex-wrap items-end gap-2"
                    >
                      <input
                        type="hidden"
                        name="friendId"
                        value={entry.friend.id}
                      />
                      <label className="flex flex-col gap-1 text-[11px] font-semibold text-muted">
                        تعداد درس هر نفر
                        <input
                          type="number"
                          name="target"
                          required
                          min={STUDY_PACT_TARGET.min}
                          max={STUDY_PACT_TARGET.max}
                          step={1}
                          defaultValue={STUDY_PACT_TARGET.defaultTarget}
                          inputMode="numeric"
                          aria-label={`هدف عهد مطالعه با ${entry.friend.name}`}
                          className="w-24 rounded-xl border border-line bg-surface-2/50 px-3 py-2 text-sm font-bold text-ink outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                        />
                      </label>
                      <button
                        type="submit"
                        data-testid={`study-pact-set-${entry.friend.id}`}
                        className="inline-flex min-h-10 items-center rounded-xl bg-brand px-4 py-2 text-xs font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
                      >
                        بستن عهد هفته
                      </button>
                    </form>
                  ) : null}

                  {pact && !accepted && entry.canAccept ? (
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <form action={acceptStudyPactAction}>
                        <input type="hidden" name="pactId" value={pact.id} />
                        <button
                          type="submit"
                          data-testid={`study-pact-accept-${pact.id}`}
                          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-on-accent shadow-sm transition hover:brightness-105"
                        >
                          <CheckIcon className="size-3.5" />
                          پذیرفتن عهد
                        </button>
                      </form>
                      <form
                        action={setStudyPactAction}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          type="hidden"
                          name="friendId"
                          value={entry.friend.id}
                        />
                        <input
                          type="number"
                          name="target"
                          required
                          min={STUDY_PACT_TARGET.min}
                          max={STUDY_PACT_TARGET.max}
                          step={1}
                          defaultValue={pact.targetLessons}
                          aria-label={`تغییر هدف عهد با ${entry.friend.name}`}
                          className="w-20 rounded-xl border border-line bg-surface-2/50 px-2.5 py-2 text-xs font-bold text-ink outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                        />
                        <button
                          type="submit"
                          className="inline-flex min-h-10 items-center rounded-xl border border-line bg-surface px-3 py-2 text-[11px] font-bold text-ink-soft transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
                        >
                          تغییر هدف
                        </button>
                      </form>
                    </div>
                  ) : null}

                  {pact && !accepted && !entry.canAccept ? (
                    <p className="mt-3 rounded-2xl border border-dashed border-line-strong bg-surface-2/45 px-3.5 py-2.5 text-xs leading-6 text-muted">
                      پیشنهاد تو ثبت شد؛ وقتی دوستت آن را بپذیرد، پیشرفت هر دو
                      همین‌جا نشان داده می‌شود.
                    </p>
                  ) : null}

                  {pact && accepted && entry.mine && entry.theirs ? (
                    <div className="mt-4 space-y-3">
                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-xs">
                          <span className="font-bold text-ink">پیشرفت تو</span>
                          <span className="font-semibold tabular-nums text-muted">
                            {entry.mine.label}
                          </span>
                        </div>
                        <ProgressBar
                          value={entry.mine.percent}
                          label={`پیشرفت تو در عهد با ${entry.friend.name}`}
                          size="sm"
                          tone={entry.mine.reached ? "accent" : "brand"}
                        />
                      </div>
                      <div>
                        <div className="mb-1.5 flex items-center justify-between text-xs">
                          <span className="font-bold text-ink">
                            پیشرفت {entry.friend.name}
                          </span>
                          <span className="font-semibold tabular-nums text-muted">
                            {entry.theirs.label}
                          </span>
                        </div>
                        <ProgressBar
                          value={entry.theirs.percent}
                          label={`پیشرفت ${entry.friend.name} در عهد مطالعه`}
                          size="sm"
                          tone={entry.theirs.reached ? "accent" : "brand"}
                        />
                      </div>
                    </div>
                  ) : null}

                  {pact ? (
                    <details className="mt-3 rounded-2xl border border-line bg-surface-2/35 px-3.5 py-2.5">
                      <summary className="cursor-pointer text-[11px] font-semibold text-muted">
                        تغییر هدف این هفته
                      </summary>
                      <form
                        action={setStudyPactAction}
                        className="mt-2.5 flex flex-wrap items-center gap-2"
                      >
                        <input
                          type="hidden"
                          name="friendId"
                          value={entry.friend.id}
                        />
                        <input
                          type="number"
                          name="target"
                          required
                          min={STUDY_PACT_TARGET.min}
                          max={STUDY_PACT_TARGET.max}
                          step={1}
                          defaultValue={pact.targetLessons}
                          aria-label={`هدف جدید عهد با ${entry.friend.name}`}
                          className="w-20 rounded-xl border border-line bg-surface px-2.5 py-2 text-xs font-bold text-ink outline-none focus:border-brand focus:ring-4 focus:ring-brand/15"
                        />
                        <button
                          type="submit"
                          className="inline-flex min-h-9 items-center rounded-xl border border-line bg-surface px-3 py-1.5 text-[11px] font-bold text-ink-soft transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
                        >
                          ثبت هدف جدید
                        </button>
                        <span className="text-[11px] text-muted">
                          هدف جدید دوباره باید توسط دوستت تأیید شود.
                        </span>
                      </form>
                    </details>
                  ) : null}
                </li>
              );
            })}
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
