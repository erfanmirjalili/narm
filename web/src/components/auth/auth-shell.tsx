import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { CheckIcon } from "@/components/icons";
import type { ReactNode } from "react";

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto grid min-h-screen w-full max-w-5xl grid-rows-[auto_1fr] px-4 py-5">
      <header className="flex items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-fuchsia-500 text-sm font-black text-white shadow-sm">
            ن
          </span>
          <span className="flex flex-col leading-none">
            <span className="text-lg font-black tracking-tight text-ink">نارم</span>
            <span className="mt-1 hidden text-[10px] font-medium text-muted sm:block">
              یادگیری بازی‌وار طراحی سیستم
            </span>
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="hidden rounded-full px-3 py-1.5 text-sm text-muted transition hover:bg-surface-2 hover:text-ink sm:block"
          >
            صفحهٔ اصلی
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <div className="grid items-center gap-10 py-8 lg:grid-cols-2">
        <section className="order-2 rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-8 lg:order-1">
          <h1 className="text-2xl font-bold text-ink">{title}</h1>
          <p className="mt-2 text-sm leading-7 text-muted">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </section>

        <aside className="relative order-1 hidden overflow-hidden rounded-3xl bg-slate-950 p-8 text-slate-100 shadow-2xl ring-1 ring-white/10 lg:order-2 lg:block">
          <div className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-indigo-500/40 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -start-16 size-56 rounded-full bg-emerald-400/20 blur-3xl" />

          <div className="relative flex h-full flex-col justify-between gap-8">
            <div>
              <p className="text-xs font-semibold tracking-widest text-indigo-300">
                پروژهٔ ۵ · تحلیل و طراحی سیستم
              </p>
              <h2 className="mt-4 text-3xl font-black leading-snug">
                طراحی سیستم را
                <span className="text-emerald-300"> مثل یک بازی </span>
                یاد بگیر.
              </h2>
              <p className="mt-4 text-sm leading-8 text-slate-300">
                درس‌های کوتاه، کوییز، XP و سطح؛ و در اسپرینت‌های بعد مربی هوشمند،
                کوئست روزانه و یک همراه کوچک که با تو رشد می‌کند.
              </p>
            </div>

            <ul className="space-y-3 text-sm text-slate-300">
              {[
                "پیشرفت واقعی، ذخیره‌شده در دیتابیس",
                "نمره‌دهی سمت سرور، بدون تقلب",
                "محتوای طراحی سیستم، از مقیاس‌پذیری تا صف",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-400/20 text-emerald-300">
                    <CheckIcon className="size-3" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </main>
  );
}
