import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { ThemeSwitcher } from "@/components/theme-switcher";

/**
 * Public header shared by every Arena page. Arena is intentionally outside the
 * signed-in app shell: it works without an account and never touches XP or the
 * sidebar.
 */
export function ArenaHeader() {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 py-5">
      <Link
        href="/"
        aria-label="نارم — صفحهٔ اصلی"
        className="group flex min-w-0 items-center gap-2.5"
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand shadow-[0_12px_28px_-14px_color-mix(in_srgb,var(--primary)_90%,transparent)] ring-1 ring-inset ring-white/15 transition group-hover:-rotate-3">
          <BrandMark className="size-5" />
        </span>
        <span className="flex min-w-0 flex-col leading-none">
          <span className="text-lg font-bold text-ink">نارم</span>
          <span className="mt-1 truncate text-[10px] font-medium text-muted">
            آرنای طراحی سیستم
          </span>
        </span>
      </Link>

      <div className="flex items-center gap-2">
        <Link
          href="/arena"
          className="hidden min-h-11 items-center rounded-full border border-brand/25 bg-brand-soft px-3.5 py-2 text-xs font-bold text-brand-ink transition hover:border-brand/50 hover:bg-brand-soft/80 sm:inline-flex"
        >
          همهٔ سناریوها
        </Link>
        <ThemeSwitcher />
      </div>
    </header>
  );
}
