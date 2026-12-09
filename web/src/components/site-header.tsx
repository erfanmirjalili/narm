import Link from "next/link";
import { XpBar } from "@/components/xp-bar";
import { logoutAction } from "@/server/actions/auth";
import type { CurrentUser } from "@/server/auth/guards";

export function SiteHeader({ user }: { user: CurrentUser }) {
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 py-3">
        <Link href="/courses" className="text-lg font-black tracking-tight text-slate-900">
          نارم
          <span className="ms-2 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-600">
            یادگیری بازی‌وار
          </span>
        </Link>

        <nav className="flex items-center gap-1 text-sm">
          <Link
            href="/courses"
            className="rounded-lg px-3 py-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            دوره‌ها
          </Link>
          <Link
            href="/dashboard"
            className="rounded-lg px-3 py-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            پیشرفت من
          </Link>
        </nav>

        <div className="ms-auto flex flex-wrap items-center justify-end gap-3">
          <XpBar xp={user.xp} level={user.level} />
          <div className="min-w-0 text-end">
            <p className="truncate text-sm font-semibold text-slate-800">
              {user.name ?? "یادگیرنده"}
            </p>
            <p className="truncate text-[11px] text-slate-500" dir="ltr">
              {user.email}
            </p>
          </div>
          <form action={logoutAction}>
            <button
              type="submit"
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:border-slate-300 hover:bg-slate-50"
            >
              خروج
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}
