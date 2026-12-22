import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { ThemeSwitcher } from "@/components/theme-switcher";

/**
 * Minimal public shell for static trust/help pages (help, privacy, contact).
 * It is intentionally separate from the authenticated app shell and the auth
 * layout so these pages stay reachable before sign-in.
 */
export function PublicPageShell({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-16">
      <header className="flex items-center justify-between gap-3 py-5">
        <Link href="/" aria-label="نارم — صفحهٔ اصلی" className="flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-2xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand ring-1 ring-inset ring-white/15">
            <BrandMark className="size-5" />
          </span>
          <span className="text-lg font-bold text-ink">نارم</span>
        </Link>
        <div className="flex items-center gap-2">
          <ThemeSwitcher />
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-full border border-line bg-surface px-4 py-2 text-xs font-semibold text-ink-soft transition hover:border-line-strong hover:text-ink"
          >
            صفحهٔ اصلی
          </Link>
        </div>
      </header>

      <main className="rounded-[2rem] border border-line bg-surface p-6 shadow-card sm:p-8">
        <p className="eyebrow inline-flex items-center rounded-full border border-brand/25 bg-brand-soft px-3 py-1 text-[11px] font-bold text-brand-ink">
          {eyebrow}
        </p>
        <h1 className="mt-3 text-2xl font-bold leading-[1.5] text-ink sm:text-3xl">
          {title}
        </h1>
        <div className="mt-5 space-y-6 text-sm leading-8 text-ink-soft">{children}</div>
      </main>

      <footer className="mt-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-line pt-6 text-xs text-muted">
        <Link href="/help" className="transition hover:text-ink">
          راهنما
        </Link>
        <Link href="/privacy" className="transition hover:text-ink">
          حریم خصوصی
        </Link>
        <Link href="/contact" className="transition hover:text-ink">
          تماس با ما
        </Link>
        <Link href="/arena" className="transition hover:text-ink">
          آرنای نارم
        </Link>
      </footer>
    </div>
  );
}
