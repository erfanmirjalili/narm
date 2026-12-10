import Link from "next/link";
import { AccountMenu } from "@/components/account-menu";
import { MainNav } from "@/components/main-nav";
import { ThemeToggle } from "@/components/theme-toggle";
import { XpBar } from "@/components/xp-bar";
import type { CurrentUser } from "@/server/auth/guards";

export function SiteHeader({ user }: { user: CurrentUser }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:py-3">
        <Link href="/courses" className="group flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-sm font-black text-on-brand shadow-sm transition motion-safe:group-hover:scale-105">
            ن
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-lg font-black tracking-tight text-ink">نارم</span>
            <span className="mt-1 hidden text-[10px] font-medium text-muted lg:block">
              یادگیری بازی‌وار طراحی سیستم
            </span>
          </span>
        </Link>

        <MainNav role={user.role} />

        <div className="ms-auto flex items-center gap-1.5">
          {user.streak > 0 ? (
            <span
              title={`${user.streak} روز پیاپی`}
              className="hidden items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-[11px] font-bold text-warn-ink sm:inline-flex"
            >
              <span aria-hidden="true">🔥</span>
              {user.streak}
            </span>
          ) : null}
          <div className="hidden lg:block">
            <XpBar xp={user.xp} level={user.level} />
          </div>
          <ThemeToggle />
          <AccountMenu user={user} />
        </div>
      </div>
    </header>
  );
}
