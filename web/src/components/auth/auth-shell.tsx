import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { ThemeSwitcher } from "@/components/theme-switcher";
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
        <Link
          href="/"
          aria-label="نارم — صفحهٔ اصلی"
          className="flex items-center gap-2.5"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand shadow-sm">
            <BrandMark className="size-5" />
          </span>
          <span className="text-lg font-black tracking-tight text-ink">نارم</span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="hidden rounded-full px-3 py-1.5 text-sm text-muted transition hover:bg-surface-2 hover:text-ink sm:block"
          >
            صفحهٔ اصلی
          </Link>
          <ThemeSwitcher />
        </div>
      </header>

      <div className="grid items-center gap-10 py-8 lg:grid-cols-2">
        <section className="order-2 rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-8 lg:order-1">
          <h1 className="text-2xl font-bold text-ink">{title}</h1>
          <p className="mt-2 text-sm leading-7 text-muted">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </section>

        <aside className="relative order-1 hidden overflow-hidden rounded-3xl bg-inverse-bg p-8 text-inverse-text shadow-2xl ring-1 ring-inverse-border lg:order-2 lg:block">
          <div className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-inverse-glow-primary blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -start-16 size-56 rounded-full bg-inverse-glow-success blur-3xl" />

          <div className="relative flex h-full flex-col justify-between gap-8">
            <div>
              <p className="text-xs font-semibold tracking-widest text-inverse-brand">
                نارم · یادگیری بازی‌وار
              </p>
              <h2 className="mt-4 text-3xl font-black leading-snug">
                طراحی سیستم را
                <span className="text-inverse-success"> مثل یک بازی </span>
                یاد بگیر.
              </h2>
              <p className="mt-4 text-sm leading-8 text-inverse-text-soft">
                درس‌های کوتاه، کوییز، XP و سطح؛ و در اسپرینت‌های بعد مربی هوشمند،
                کوئست روزانه و یک همراه کوچک که با تو رشد می‌کند.
              </p>
            </div>

            <ul className="space-y-3 text-sm text-inverse-text-soft">
              {[
                "پیشرفت واقعی، ذخیره‌شده در دیتابیس",
                "نمره‌دهی سمت سرور، بدون تقلب",
                "محتوای طراحی سیستم، از مقیاس‌پذیری تا صف",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-inverse-success-soft text-inverse-success">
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
