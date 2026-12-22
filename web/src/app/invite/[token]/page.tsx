import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { CheckIcon, UsersIcon } from "@/components/icons";
import { PublicPageShell } from "@/components/public-shell";
import { formatFaDate, formatFaNumber } from "@/domain/format";
import { isFriendInviteToken } from "@/domain/social/friend-invite";
import { buildFriendshipPair } from "@/domain/social/friendship";
import { acceptFriendInviteAction } from "@/server/actions/friends";
import { getCurrentUser } from "@/server/auth/guards";
import { getFriendshipByPairKey } from "@/server/db/friends";
import { getFriendInvite } from "@/server/services/friend-invites";

type InvitePageProps = { params: Promise<{ token: string }> };

const primaryLinkClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong";
const secondaryLinkClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-5 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink";

export async function generateMetadata({
  params,
}: InvitePageProps): Promise<Metadata> {
  const { token } = await params;
  const invite = isFriendInviteToken(token)
    ? await getFriendInvite(token)
    : null;

  if (!invite) {
    return {
      title: "دعوت دوستی | نارم",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: `دعوت دوستی از ${invite.inviter.name} | نارم`,
    description: `${invite.inviter.name} تو را به نارم دعوت کرده است. با پذیرفتن دعوت، دوست می‌شوید و لیدربورد هفتگی‌تان فعال می‌شود.`,
    robots: { index: false, follow: false },
  };
}

export default async function FriendInvitePage({ params }: InvitePageProps) {
  const { token } = await params;
  if (!isFriendInviteToken(token)) notFound();

  const invite = await getFriendInvite(token);
  if (!invite) {
    return (
      <PublicPageShell eyebrow="دعوت دوستی" title="این لینک دعوت معتبر نیست">
        <p>
          این لینک منقضی شده، لغو شده یا وجود ندارد. از دوستت بخواه لینک تازه‌ای
          بسازد یا ایمیلت را در صفحهٔ دوستان وارد کند.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/" className={primaryLinkClass}>
            بازگشت به صفحهٔ اصلی
          </Link>
          <Link href="/friends" className={secondaryLinkClass}>
            <UsersIcon className="size-4" />
            صفحهٔ دوستان
          </Link>
        </div>
      </PublicPageShell>
    );
  }

  const viewer = await getCurrentUser();
  let relationship: "guest" | "self" | "friends" | "pending" | "ready" =
    "guest";

  if (viewer) {
    if (viewer.id === invite.inviter.id) {
      relationship = "self";
    } else {
      const pair = buildFriendshipPair(viewer.id, invite.inviter.id);
      const row = pair ? await getFriendshipByPairKey(pair.pairKey) : null;
      if (row?.status === "ACCEPTED") relationship = "friends";
      else if (row?.status === "PENDING") relationship = "pending";
      else relationship = "ready";
    }
  }

  const invitePath = `/invite/${token}`;
  const loginHref = `/login?next=${encodeURIComponent(invitePath)}`;
  const registerHref = `/register?next=${encodeURIComponent(invitePath)}`;

  return (
    <PublicPageShell
      eyebrow="دعوت دوستی"
      title={`${invite.inviter.name} تو را به نارم دعوت کرده`}
    >
      <div className="flex items-center gap-3.5 rounded-2xl border border-brand/20 bg-brand-soft/40 p-4">
        <Avatar name={invite.inviter.name} />
        <div className="min-w-0">
          <p className="truncate text-base font-bold text-ink">
            {invite.inviter.name}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
            <span className="rounded-full bg-surface px-2 py-0.5 font-bold text-brand-ink ring-1 ring-inset ring-brand/25">
              سطح {formatFaNumber(invite.inviter.level)}
            </span>
            <span>در نارم منتظر توست</span>
          </p>
        </div>
      </div>

      {relationship === "guest" ? (
        <div className="space-y-4">
          <p>
            با ورود یا ساخت حساب، مستقیم با {invite.inviter.name} دوست می‌شوی و
            لیدربورد هفتگی‌تان فعال می‌شود. اگر حساب نداری، ساخت آن چند ثانیه
            وقت می‌گیرد.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Link href={loginHref} className={primaryLinkClass}>
              ورود و پذیرفتن دعوت
            </Link>
            <Link href={registerHref} className={secondaryLinkClass}>
              ساخت حساب جدید
            </Link>
          </div>
        </div>
      ) : null}

      {relationship === "self" ? (
        <div className="space-y-4">
          <p>
            این لینک دعوت خودت است. آن را برای دوستت بفرست تا با باز کردن آن و
            پذیرفتن دعوت، مستقیم با تو دوست شود.
          </p>
          <Link href="/friends" className={primaryLinkClass}>
            <UsersIcon className="size-4" />
            مدیریت دوستان و لینک دعوت
          </Link>
        </div>
      ) : null}

      {relationship === "friends" ? (
        <div className="space-y-4">
          <p className="flex items-center gap-2 rounded-2xl bg-accent-soft px-4 py-3 text-sm font-semibold text-accent-ink ring-1 ring-inset ring-accent/25">
            <CheckIcon className="size-4 shrink-0" />
            شما از قبل با هم دوست هستید.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/leaderboard" className={primaryLinkClass}>
              دیدن لیدربورد هفتگی
            </Link>
            <Link href="/friends" className={secondaryLinkClass}>
              صفحهٔ دوستان
            </Link>
          </div>
        </div>
      ) : null}

      {relationship === "ready" || relationship === "pending" ? (
        <div className="space-y-4">
          <p>
            با پذیرفتن این دعوت، تو و {invite.inviter.name} مستقیم دوست
            می‌شوید و می‌توانید در لیدربورد هفتگی کنار هم رقابت کنید.
          </p>
          {relationship === "pending" ? (
            <p className="rounded-2xl border border-dashed border-line-strong bg-surface-2/50 px-4 py-3 text-xs leading-6 text-muted">
              از قبل یک درخواست دوستی بین شما در انتظار پاسخ است؛ با پذیرفتن این
              دعوت نهایی می‌شود.
            </p>
          ) : null}
          <form action={acceptFriendInviteAction}>
            <input type="hidden" name="token" value={token} />
            <button
              type="submit"
              data-testid="accept-invite-button"
              className={primaryLinkClass}
            >
              <CheckIcon className="size-4" />
              پذیرفتن دعوت و دوستی
            </button>
          </form>
        </div>
      ) : null}

      <p className="rounded-2xl border border-dashed border-line-strong bg-surface-2/50 px-4 py-3 text-xs leading-6 text-muted">
        این لینک دعوت تا {formatFaDate(invite.expiresAt)} فعال است و هر زمان
        می‌تواند توسط سازنده‌اش لغو شود.
      </p>
    </PublicPageShell>
  );
}
