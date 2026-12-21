import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { ArchitectureMotif, SparkGlyph } from "@/components/architecture-motif";
import { CheckIcon, SparklesIcon } from "@/components/icons";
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
    <main className="mx-auto grid min-h-screen w-full max-w-6xl grid-rows-[auto_1fr] px-4 py-5">
      <header className="flex items-center justify-between gap-3">
        <Link
          href="/"
          aria-label="نارم — صفحهٔ اصلی"
          className="group flex items-center gap-2.5"
        >
          <span className="relative grid size-10 place-items-center rounded-2xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand shadow-[0_12px_28px_-14px_color-mix(in_srgb,var(--primary)_90%,transparent)] ring-1 ring-inset ring-white/15 transition motion-safe:group-hover:-rotate-3">
            <BrandMark className="size-5" />
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 -end-0.5 size-2.5 rounded-full bg-accent ring-2 ring-canvas"
            />
          </span>
          <span className="text-lg font-bold text-ink">نارم</span>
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

      <div className="grid items-center gap-8 py-8 lg:grid-cols-[1fr_0.95fr] lg:gap-12">
        <section className="relative isolate order-2 overflow-hidden rounded-[2rem] border border-line bg-surface p-6 shadow-lift sm:p-8 lg:order-1">
          <div
            aria-hidden="true"
            className="console-topline pointer-events-none absolute inset-x-0 top-0 h-px"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-16 -top-20 size-52 rounded-full bg-brand/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="dot-grid pointer-events-none absolute inset-x-0 top-0 h-32 opacity-25 [mask-image:linear-gradient(to_bottom,black,transparent)]"
          />
          <ArchitectureMotif
            variant="network"
            className="pointer-events-none absolute -end-12 -top-8 hidden h-48 w-auto text-brand/10 sm:block"
          />
          <div className="relative">
            <span className="eyebrow inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand-soft px-3 py-1 text-[11px] font-bold text-brand-ink">
              <SparklesIcon className="size-3.5" />
              حساب نارم
            </span>
            <h1 className="mt-3 text-2xl font-bold text-ink sm:text-3xl">{title}</h1>
            <p className="mt-2 text-sm leading-7 text-muted">{subtitle}</p>
            <div className="mt-7">{children}</div>
          </div>
        </section>

        <aside className="relative isolate order-1 hidden overflow-hidden rounded-[2rem] bg-inverse-bg p-8 text-inverse-text shadow-2xl ring-1 ring-inverse-border lg:order-2 lg:block">
          <div
            aria-hidden="true"
            className="arcade-grid pointer-events-none absolute inset-0 opacity-50"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-16 -top-20 size-60 rounded-full bg-inverse-glow-primary blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -start-16 size-60 rounded-full bg-inverse-glow-success blur-3xl"
          />
          <ArchitectureMotif
            variant="flow"
            className="pointer-events-none absolute -end-14 -bottom-12 h-[85%] w-auto text-inverse-brand/15"
          />
          <div
            aria-hidden="true"
            className="console-topline pointer-events-none absolute inset-x-0 top-0 h-px opacity-70"
          />

          <div className="relative flex h-full flex-col justify-between gap-8">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="eyebrow inline-flex items-center gap-1.5 text-[11px] font-bold text-inverse-brand">
                  <SparkGlyph className="size-3" />
                  نارم · یادگیری بازی‌وار
                </p>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-inverse-surface-strong px-2.5 py-1 text-[10px] font-bold text-inverse-success ring-1 ring-inset ring-inverse-border">
                  <span className="size-1.5 rounded-full bg-inverse-success" />
                  XP واقعی
                </span>
              </div>
              <h2 className="mt-4 text-3xl font-bold leading-snug">
                طراحی سیستم را
                <span className="text-inverse-success"> مثل یک بازی </span>
                یاد بگیر.
              </h2>
              <p className="mt-4 text-sm leading-8 text-inverse-muted">
                درس‌های کوتاه، کوییز، XP و سطح؛ استریک روزانه، کوئست، نشان و یک همراه
                پیکسلی که با تو رشد می‌کند.
              </p>
            </div>

            <div className="relative overflow-hidden rounded-2xl bg-inverse-surface p-4 ring-1 ring-inset ring-inverse-border">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold">کوییز مرحله ۲ از ۵</p>
                <span className="rounded-full bg-inverse-brand/20 px-2 py-0.5 text-[10px] font-bold text-inverse-brand">
                  +۱۰ XP
                </span>
              </div>
              <div className="mt-3 flex items-center gap-2">
                {[0, 1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    aria-hidden="true"
                    className={`h-2 flex-1 rounded-full ${
 step < 2
 ? "bg-gradient-to-l from-inverse-brand-strong to-inverse-success"
 : step === 2
 ? "bg-inverse-brand/70"
 : "bg-inverse-surface-strong"
 }`}
                  />
                ))}
              </div>
              <p className="mt-3 text-[11px] text-inverse-muted">
                هر پاسخ درست، یک قدم به سطح بعدی نزدیک‌ترت می‌کند.
              </p>
              <p className="mt-1 text-[10px] font-semibold text-inverse-brand/80">
                نمونه‌ای نمایشی از تجربهٔ کوییز در نارم
              </p>
            </div>

            <ul className="relative space-y-3 text-sm text-inverse-text-soft">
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
