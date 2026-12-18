import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { auth } from "@/auth";
import { BrandMark } from "@/components/brand-mark";
import { PET_SPECIES_META, PET_STAGE_META } from "@/domain/pet";
import {
  buildShareCardText,
  isShareToken,
  sharePercent,
} from "@/domain/share/result-share";
import { revokeShareAction } from "@/server/actions/result-share";
import { getResultShare } from "@/server/services/result-share";

type SharePageProps = { params: Promise<{ token: string }> };

/** Absolute origin, so Telegram and WhatsApp can fetch the preview image. */
async function requestBaseUrl(): Promise<string> {
  // A configured origin is the only value that is safe to put into canonical
  // and Open Graph URLs; request headers are spoofable behind a proxy.
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");

  const requestHeaders = await headers();
  const host =
    requestHeaders.get("x-forwarded-host") ??
    requestHeaders.get("host") ??
    "localhost:3000";
  const forwardedProto = requestHeaders.get("x-forwarded-proto");
  const proto =
    forwardedProto ??
    (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function generateMetadata({
  params,
}: SharePageProps): Promise<Metadata> {
  const { token } = await params;
  const share = await getResultShare(token);

  if (!share) {
    return {
      title: "نتیجه پیدا نشد | نارم",
      robots: { index: false, follow: false },
    };
  }

  const petLabel =
    share.petSpecies && share.petStage
      ? `${PET_SPECIES_META[share.petSpecies].label} · ${PET_STAGE_META[share.petStage].label}`
      : null;
  const text = buildShareCardText({
    courseTitle: share.courseTitle,
    lessonTitle: share.lessonTitle,
    score: share.score,
    maxScore: share.maxScore,
    studentName: share.studentName,
    streak: share.streak,
    level: share.level,
    petLabel,
  });

  const base = await requestBaseUrl();
  const title = `${share.lessonTitle} | نارم`;
  const image = {
    url: `${base}/r/${share.token}/card?format=og`,
    width: 1200,
    height: 630,
    alt: text.description,
    type: "image/png",
  };

  return {
    title,
    description: text.description,
    robots: { index: false, follow: false },
    alternates: { canonical: `${base}/r/${share.token}` },
    openGraph: {
      title,
      description: text.description,
      url: `${base}/r/${share.token}`,
      siteName: "نارم",
      locale: "fa_IR",
      type: "website",
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: text.description,
      images: [image],
    },
  };
}

export default async function ShareResultPage({ params }: SharePageProps) {
  const { token } = await params;
  if (!isShareToken(token)) notFound();

  const share = await getResultShare(token);
  if (!share) notFound();

  const session = await auth();
  const isOwner = session?.user?.id === share.ownerId;

  const petLabel =
    share.petSpecies && share.petStage
      ? `${PET_SPECIES_META[share.petSpecies].label} · ${PET_STAGE_META[share.petStage].label}`
      : null;
  const percent = sharePercent(share.score, share.maxScore);
  const text = buildShareCardText({
    courseTitle: share.courseTitle,
    lessonTitle: share.lessonTitle,
    score: share.score,
    maxScore: share.maxScore,
    studentName: share.studentName,
    streak: share.streak,
    level: share.level,
    petLabel,
  });
  const expiry = new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
  }).format(share.expiresAt);

  return (
    <main className="relative mx-auto flex w-full max-w-2xl flex-col px-4 py-6 sm:py-10">
      <header className="flex items-center justify-between gap-3">
        <Link href="/" className="group flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-2xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand shadow-[0_12px_28px_-12px_color-mix(in_srgb,var(--primary)_85%,transparent)] transition group-hover:-rotate-3">
            <BrandMark className="size-6" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-lg font-black tracking-tight text-ink">نارم</span>
            <span className="mt-1 hidden text-[10px] font-medium text-muted sm:block">
              یادگیری بازی‌وار طراحی سیستم
            </span>
          </span>
        </Link>
        <span className="rounded-full border border-line bg-surface/80 px-3 py-1.5 text-[11px] font-semibold text-muted shadow-sm backdrop-blur">
          نتیجهٔ یک دانشجو
        </span>
      </header>

      <section className="relative mt-5 overflow-hidden rounded-[2rem] border border-inverse-border bg-inverse-bg p-6 text-inverse-text shadow-pop sm:p-9">
        <div
          aria-hidden="true"
          className="arcade-grid pointer-events-none absolute inset-0 opacity-40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -start-24 -top-28 size-72 rounded-full bg-inverse-glow-primary blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -end-24 size-72 rounded-full bg-inverse-glow-success blur-3xl"
        />

        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-inverse-brand-strong to-inverse-brand text-on-brand shadow-sm">
                <BrandMark className="size-6" />
              </span>
              <div>
                <p className="text-lg font-black leading-none">نارم</p>
                <p className="mt-1.5 text-[11px] text-inverse-brand">
                  یادگیری بازی‌وار طراحی سیستم
                </p>
              </div>
            </div>
            <span className="rounded-full border border-inverse-border bg-inverse-surface-strong px-3 py-1.5 text-[11px] font-bold text-inverse-brand-strong">
              نتیجهٔ کوییز
            </span>
          </div>

          <div className="mt-7 flex flex-wrap items-end justify-between gap-5">
            <div className="min-w-0 max-w-md">
              <p className="text-xs font-semibold text-inverse-brand">
                {share.courseTitle}
              </p>
              <h1 className="mt-1.5 text-2xl font-black leading-snug text-inverse-text sm:text-3xl">
                {share.lessonTitle}
              </h1>
              {share.studentName ? (
                <p className="mt-2 text-sm text-inverse-brand">
                  {share.studentName}
                </p>
              ) : null}
            </div>

            <div className="flex items-end gap-2.5">
              <span className="text-6xl font-black leading-none tracking-tight sm:text-7xl">
                {share.score}
              </span>
              <span className="mb-2 text-lg font-bold text-inverse-brand">
                از {share.maxScore}
              </span>
            </div>
          </div>

          <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-inverse-surface-strong">
            <div
              className="h-full rounded-full bg-gradient-to-l from-inverse-success to-inverse-brand-strong"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="mt-2 text-sm font-semibold text-inverse-text-soft">
            {percent}٪ پاسخ درست
          </p>

          <dl className="mt-6 grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-2xl border border-inverse-border bg-inverse-surface px-2 py-3.5 backdrop-blur">
              <dt className="text-[11px] font-semibold text-inverse-brand">
                روز پیاپی
              </dt>
              <dd className="mt-1.5 text-xl font-black">{share.streak}</dd>
            </div>
            <div className="rounded-2xl border border-inverse-border bg-inverse-surface px-2 py-3.5 backdrop-blur">
              <dt className="text-[11px] font-semibold text-inverse-brand">سطح</dt>
              <dd className="mt-1.5 text-xl font-black">{share.level}</dd>
            </div>
            <div className="rounded-2xl border border-inverse-border bg-inverse-surface px-2 py-3.5 backdrop-blur">
              <dt className="text-[11px] font-semibold text-inverse-brand">پت</dt>
              <dd className="mt-1.5 text-sm font-bold leading-6">
                {petLabel ?? "فعال نشده"}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        <a
          href={`/r/${share.token}/card?format=story&download=1`}
          download
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-brand px-4 py-3 text-sm font-black text-on-brand shadow-[0_16px_34px_-18px_color-mix(in_srgb,var(--primary)_90%,transparent)] transition hover:-translate-y-0.5 hover:bg-brand-strong"
        >
          <span aria-hidden="true">↓</span>
          دانلود تصویر استوری
        </a>
        <a
          href={`/r/${share.token}/card?format=square&download=1`}
          download
          className="inline-flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-bold text-ink-soft shadow-sm transition hover:-translate-y-0.5 hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
        >
          <span aria-hidden="true">↓</span>
          دانلود تصویر مربع
        </a>
      </div>

      <p className="mt-3 rounded-2xl border border-dashed border-line-strong bg-surface-2/50 px-4 py-3 text-center text-xs leading-6 text-muted">
        این صفحه عمومی است؛ هر کسی با این لینک آن را می‌بیند. لینک تا {expiry} فعال
        است و تصویر برای استوری اینستاگرام و پیام‌رسان‌ها آماده است.
      </p>

      {isOwner ? (
        <form action={revokeShareAction} className="mt-2 text-center">
          <input type="hidden" name="token" value={share.token} />
          <button
            type="submit"
            className="rounded-xl px-3 py-2 text-xs font-bold text-danger-ink underline-offset-4 transition hover:bg-danger-soft hover:underline"
          >
            لغو این لینک عمومی
          </button>
        </form>
      ) : null}

      <section className="relative mt-6 overflow-hidden rounded-[2rem] border border-line bg-surface p-5 text-center shadow-card">
        <div
          aria-hidden="true"
          className="dot-grid pointer-events-none absolute inset-0 opacity-25"
        />
        <p className="relative text-sm text-ink-soft">{text.whoLine}</p>
        <p className="relative mt-2 text-lg font-black text-ink">
          {text.scoreLine} · {text.stats.join(" · ")}
        </p>
        <Link
          href="/"
          className="relative mt-4 inline-flex items-center gap-2 rounded-2xl bg-brand px-6 py-3 text-sm font-black text-on-brand shadow-sm transition hover:bg-brand-strong"
        >
          {text.cta}
          <span aria-hidden="true">←</span>
        </Link>
      </section>

      <footer className="mt-8 border-t border-line pt-5 text-center text-xs text-muted">
        نارم · یادگیری بازی‌وار طراحی سیستم
      </footer>
    </main>
  );
}
