import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { requireUser } from "@/server/auth/guards";

export const metadata: Metadata = {
  title: {
    default: "نارم",
    template: "%s | نارم",
  },
};

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:end-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-indigo-700 focus:shadow"
      >
        پرش به محتوای اصلی
      </a>
      <SiteHeader user={user} />
      <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {children}
      </main>
      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-400">
        نارم · پروژهٔ ۵ تحلیل و طراحی سیستم‌ها · دانشگاه شیراز
      </footer>
    </div>
  );
}
