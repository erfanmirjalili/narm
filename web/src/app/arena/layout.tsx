import type { ReactNode } from "react";
import Link from "next/link";
import { ArenaHeader } from "@/components/arena/arena-header";

export default function ArenaLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 pb-10">
      <ArenaHeader />
      <main className="flex-1">{children}</main>
      <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-xs text-muted">
        <p>
          <span className="font-bold text-ink">آرنای نارم</span> · یک شبیه‌سازی
          تصمیم‌گیری، نه آزمون روان‌سنجی
        </p>
        <div className="flex items-center gap-4">
          <Link href="/arena" className="transition hover:text-ink">
            سناریوها
          </Link>
          <Link href="/" className="transition hover:text-ink">
            نارم
          </Link>
        </div>
      </footer>
    </div>
  );
}
