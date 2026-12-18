import Link from "next/link";
import { BrandMark } from "@/components/brand-mark";
import { XpAmount } from "@/components/xp-amount";
import { ThemeSwitcher } from "@/components/theme-switcher";
import {
  AwardIcon,
  BoltIcon,
  BookIcon,
  CheckIcon,
  LayersIcon,
  LockIcon,
  PawIcon,
  SparklesIcon,
  TargetIcon,
  TrophyIcon,
} from "@/components/icons";
import { getCurrentUser } from "@/server/auth/guards";

const features = [
  {
    icon: BookIcon,
    title: "درس‌های کوتاه",
    text: "هر درس یک مفهوم طراحی سیستم: مقیاس‌پذیری، تعادل بار، کش و صف. بدون پرگویی.",
  },
  {
    icon: BoltIcon,
    title: "XP و سطح واقعی",
    text: "بعد از هر کوییز، نمره و پاداش را می‌بینی. پیشرفت در دیتابیس ذخیره می‌شود، نه در حافظهٔ مرورگر.",
  },
  {
    icon: TargetIcon,
    title: "بازخورد دقیق",
    text: "پاسخ درست، توضیح مفهوم و قدم بعدی. نمره‌دهی سمت سرور و بدون تقلب.",
  },
];

const showcase = [
  {
    icon: BoltIcon,
    title: "XP و سطح",
    text: "هر پاسخ درست و هر درس کامل‌شده، سطح تو را بالا می‌برد.",
    tone: "bg-brand-soft text-brand-ink",
  },
  {
    icon: TrophyIcon,
    title: "لیدربورد دوستان",
    text: "رتبهٔ هفتگی‌ات را کنار دوست‌های تأییدشده ببین.",
    tone: "bg-warn-soft text-warn-ink",
  },
  {
    icon: AwardIcon,
    title: "کوئست و نشان",
    text: "کوئست‌های روزانه از اشتباه‌های خودت ساخته می‌شوند.",
    tone: "bg-accent-soft text-accent-ink",
  },
  {
    icon: PawIcon,
    title: "همراه کوچک",
    text: "پت پیکسلی‌ات با درس خواندن و کوییز زنده می‌ماند.",
    tone: "bg-brand-soft text-brand-ink",
  },
];

const steps = [
  { title: "یک دوره انتخاب کن", text: "از مبانی طراحی سیستم شروع کن؛ ده درس کوتاه و هدفمند." },
  { title: "بخوان و کوییز بده", text: "بعد از هر درس، چند سؤال کوتاه با بازخورد فوری." },
  { title: "پیشرفتت را ببین", text: "XP، سطح و درصد دوره در داشبورد ذخیره و به‌روز می‌شود." },
];

const previewLessons = [
  { title: "مقیاس‌پذیری", state: "done" as const },
  { title: "تعادل بار", state: "done" as const },
  { title: "کش و حافظهٔ نهان", state: "current" as const },
  { title: "صف پیام", state: "locked" as const },
];

function SiteBrand() {
  return (
    <Link href="/" aria-label="نارم — صفحهٔ اصلی" className="flex items-center gap-2.5">
      <span className="relative grid size-10 place-items-center rounded-2xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand shadow-sm">
        <BrandMark className="size-5" />
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -end-0.5 size-2.5 rounded-full bg-accent ring-2 ring-canvas"
        />
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-lg font-black tracking-tight text-ink">نارم</span>
        <span className="mt-1 hidden text-[10px] font-medium text-muted sm:block">
          یادگیری بازی‌وار طراحی سیستم
        </span>
      </span>
    </Link>
  );
}

export default async function Home() {
  const user = await getCurrentUser();

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16">
      <header className="flex items-center justify-between gap-3 py-5">
        <SiteBrand />

        <div className="flex items-center gap-2">
          <ThemeSwitcher />
          {user ? (
            <Link
              href="/courses"
              className="rounded-full bg-brand px-4 py-2 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
            >
              ادامهٔ یادگیری
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink-soft transition hover:border-line-strong hover:text-ink sm:block"
              >
                ورود
              </Link>
              <Link
                href="/register"
                className="rounded-full bg-brand px-4 py-2 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
              >
                شروع کن
              </Link>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden rounded-[2.5rem] border border-line bg-surface p-6 shadow-card sm:p-10 lg:p-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-24 -top-28 size-80 rounded-full bg-brand/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-36 -start-24 size-80 rounded-full bg-accent/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 dot-grid opacity-40 [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_65%)]"
          />

          <div className="relative grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-brand/25 bg-brand-soft px-3.5 py-1.5 text-xs font-bold text-brand-ink">
                  <SparklesIcon className="size-3.5" />
                  یادگیری بازی‌وار طراحی سیستم
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-[11px] font-semibold text-muted">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
                  آمادهٔ شروع
                </span>
              </div>

              <h1 className="mt-5 text-3xl font-black leading-[1.4] text-ink sm:text-5xl sm:leading-[1.3]">
                طراحی سیستم را
                <span className="text-gradient-brand mt-1 block">مثل یک بازی یاد بگیر</span>
              </h1>

              <p className="mt-5 max-w-xl text-sm leading-8 text-ink-soft sm:text-base">
                درس کوتاه بخوان، کوییز بده و XP بگیر. استریک روزانه، کوئست، نشان و
                یک همراه پیکسلی منتظرت‌اند تا هر بار از همان‌جا که بودی ادامه بدهی.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                {user ? (
                  <>
                    <Link
                      href="/courses"
                      className="rounded-2xl bg-brand px-6 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
                    >
                      ادامهٔ یادگیری
                    </Link>
                    <Link
                      href="/dashboard"
                      className="rounded-2xl border border-line bg-surface px-6 py-3 text-sm font-semibold text-ink-soft transition hover:border-line-strong hover:bg-surface-2 hover:text-ink"
                    >
                      پیشرفت من
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href="/register"
                      className="rounded-2xl bg-brand px-6 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
                    >
                      شروع رایگان
                    </Link>
                    <Link
                      href="/login"
                      className="rounded-2xl border border-line bg-surface px-6 py-3 text-sm font-semibold text-ink-soft transition hover:border-line-strong hover:bg-surface-2 hover:text-ink"
                    >
                      حساب دارم
                    </Link>
                  </>
                )}
              </div>

              <ul className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
                <li className="inline-flex items-center gap-1.5">
                  <CheckIcon className="size-3.5 text-accent" />
                  ۱۰ درس کوتاه
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <CheckIcon className="size-3.5 text-accent" />
                  بازخورد هر سؤال
                </li>
                <li className="inline-flex items-center gap-1.5">
                  <CheckIcon className="size-3.5 text-accent" />
                  ذخیرهٔ واقعی پیشرفت
                </li>
              </ul>

              <dl className="mt-8 grid max-w-lg grid-cols-3 overflow-hidden rounded-2xl border border-line bg-surface-2/60 text-center">
                <div className="px-3 py-3">
                  <dt className="text-[10px] font-medium text-muted">درس‌ها</dt>
                  <dd className="mt-0.5 text-lg font-black text-ink">۱۰</dd>
                </div>
                <div className="border-s border-line px-3 py-3">
                  <dt className="text-[10px] font-medium text-muted">نشان‌ها</dt>
                  <dd className="mt-0.5 text-lg font-black text-ink">۸</dd>
                </div>
                <div className="border-s border-line px-3 py-3">
                  <dt className="text-[10px] font-medium text-muted">تم‌ها</dt>
                  <dd className="mt-0.5 text-lg font-black text-ink">۴</dd>
                </div>
              </dl>
            </div>

            <div aria-hidden="true" className="relative mx-auto w-full max-w-md">
              <div className="rounded-[2rem] bg-inverse-bg p-5 text-inverse-text shadow-2xl ring-1 ring-inverse-border sm:p-6">
                <div className="arcade-grid pointer-events-none absolute inset-0 rounded-[2rem] opacity-50" />
                <div className="relative">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="grid size-8 place-items-center rounded-xl bg-inverse-brand/20 text-inverse-brand ring-1 ring-inset ring-inverse-border">
                        <BrandMark className="size-4" />
                      </span>
                      <p className="text-sm font-bold">مسیر یادگیری تو</p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-inverse-success-soft px-2.5 py-1 text-[10px] font-bold text-inverse-success">
                      <span className="size-1.5 rounded-full bg-inverse-success" />
                      فعال
                    </span>
                  </div>

                  <div className="mt-5 flex items-center gap-4">
                    <div className="relative grid size-20 shrink-0 place-items-center">
                      <svg viewBox="0 0 80 80" className="size-20 -rotate-90">
                        <circle
                          cx="40"
                          cy="40"
                          r="34"
                          fill="none"
                          stroke="rgb(255 255 255 / 0.1)"
                          strokeWidth="7"
                        />
                        <circle
                          cx="40"
                          cy="40"
                          r="34"
                          fill="none"
                          stroke="var(--inverse-success)"
                          strokeWidth="7"
                          strokeLinecap="round"
                          strokeDasharray="213.6"
                          strokeDashoffset="71"
                        />
                      </svg>
                      <div className="absolute inset-0 grid place-items-center">
                        <span className="text-[9px] text-inverse-muted">سطح</span>
                        <span className="-mt-3 text-2xl font-black leading-none">۳</span>
                      </div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] text-inverse-muted">XP کل</p>
                      <p className="mt-0.5 text-xl font-black leading-none">
                        <XpAmount amount={120} />
                      </p>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-inverse-surface-strong">
                        <div className="h-full w-[66%] rounded-full bg-gradient-to-l from-inverse-brand-strong via-inverse-brand to-inverse-success" />
                      </div>
                      <p className="mt-1.5 text-[11px] text-inverse-muted">
                        تا <XpAmount amount={40} /> مانده
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 rounded-2xl bg-inverse-surface p-3 ring-1 ring-inset ring-inverse-border">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-semibold text-inverse-muted">
                        درس بعدی · ۳ از ۱۰
                      </p>
                      <span className="rounded-full bg-inverse-surface-strong px-2 py-0.5 text-[10px] font-bold text-inverse-text">
                        کوییز مرحله‌ای
                      </span>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-inverse-brand/20 text-inverse-brand">
                        <BookIcon className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold">کش و حافظهٔ نهان</p>
                        <p className="text-[11px] text-inverse-muted">
                          تا <XpAmount amount={30} /> پاداش
                        </p>
                      </div>
                      <span className="rounded-xl bg-accent px-3 py-1.5 text-[11px] font-black text-on-accent">
                        شروع
                      </span>
                    </div>
                  </div>

                  <ul className="mt-4 space-y-2">
                    {previewLessons.map((lesson) => (
                      <li
                        key={lesson.title}
                        className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs ${
                          lesson.state === "current"
                            ? "bg-inverse-surface-strong font-bold text-inverse-text ring-1 ring-inset ring-inverse-border"
                            : "bg-inverse-surface text-inverse-text-soft"
                        }`}
                      >
                        <span
                          className={`grid size-5 shrink-0 place-items-center rounded-full text-[10px] ${
                            lesson.state === "done"
                              ? "bg-inverse-success-soft text-inverse-success"
                              : lesson.state === "current"
                                ? "bg-inverse-brand text-inverse-bg"
                                : "bg-inverse-surface-strong text-inverse-muted"
                          }`}
                        >
                          {lesson.state === "done" ? (
                            <CheckIcon className="size-3" />
                          ) : lesson.state === "locked" ? (
                            <LockIcon className="size-2.5" />
                          ) : (
                            "•"
                          )}
                        </span>
                        <span
                          className={
                            lesson.state === "done"
                              ? "text-inverse-muted line-through"
                              : undefined
                          }
                        >
                          {lesson.title}
                        </span>
                        {lesson.state === "current" ? (
                          <span className="ms-auto inline-flex items-center gap-1 text-[10px] font-bold text-inverse-brand">
                            <span className="size-1.5 animate-pulse rounded-full bg-inverse-brand" />
                            ادامه
                          </span>
                        ) : null}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 grid grid-cols-2 gap-2 border-t border-inverse-border pt-4 text-xs">
                    <div className="flex items-center gap-2 rounded-xl bg-inverse-surface px-3 py-2">
                      <span className="text-base leading-none">🔥</span>
                      <div>
                        <p className="text-[9px] text-inverse-muted">روزهای پیوسته</p>
                        <p className="font-bold">۴ روز</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 rounded-xl bg-inverse-surface px-3 py-2">
                      <span className="text-base leading-none">🎯</span>
                      <div>
                        <p className="text-[9px] text-inverse-muted">هدف امروز</p>
                        <p className="font-bold">۳ از ۵</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="float-soft absolute -start-2 top-12 hidden items-center gap-2.5 rounded-2xl border border-line bg-surface px-3.5 py-2.5 shadow-pop sm:flex">
                <span className="grid size-8 place-items-center rounded-xl bg-accent-soft text-accent-ink">
                  <CheckIcon className="size-4" />
                </span>
                <div>
                  <p className="text-[10px] font-medium text-muted">پاداش کوییز</p>
                  <p className="text-sm font-black text-accent-ink">
                    <XpAmount amount={10} signed />
                  </p>
                </div>
              </div>

              <div className="float-soft absolute -bottom-5 -end-2 hidden items-center gap-2.5 rounded-2xl border border-line bg-surface px-3.5 py-2.5 shadow-pop [animation-delay:1.2s] sm:flex">
                <span className="grid size-8 place-items-center rounded-xl bg-warn-soft text-warn-ink">
                  <TrophyIcon className="size-4" />
                </span>
                <div>
                  <p className="text-[10px] font-medium text-muted">کوئست روزانه</p>
                  <p className="text-sm font-black text-ink">۳ از ۵ پاسخ</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="features" className="mt-14">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold tracking-widest text-brand">چرا نارم؟</p>
              <h2 id="features" className="mt-1 text-xl font-black text-ink sm:text-2xl">
                یادگیری کوتاه، پاداش واقعی
              </h2>
              <p className="mt-2 text-sm text-muted">
                همان اصول طراحی سیستم که در کلاس می‌خوانی، در قالب تمرین کوتاه.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {features.map((feature, index) => (
              <article
                key={feature.title}
                style={{ animationDelay: `${index * 60}ms` }}
                className="rise-in group relative overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-card transition motion-safe:hover:-translate-y-1 hover:border-brand/40 hover:shadow-pop"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -end-8 -top-10 size-28 rounded-full bg-brand/10 blur-2xl transition group-hover:bg-brand/20"
                />
                <div className="relative flex items-center justify-between">
                  <span className="grid size-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-soft to-surface-2 text-brand-ink ring-1 ring-inset ring-brand/20">
                    <feature.icon className="size-5" />
                  </span>
                  <span className="text-2xl font-black text-line-strong/70">
                    ۰{index + 1}
                  </span>
                </div>
                <h3 className="relative mt-4 text-base font-black text-ink">{feature.title}</h3>
                <p className="relative mt-2 text-sm leading-7 text-muted">{feature.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section
          aria-labelledby="showcase"
          className="mt-14 grid gap-4 rounded-[2rem] border border-line bg-surface-2/60 p-6 sm:grid-cols-2 sm:p-8 lg:grid-cols-4"
        >
          <div className="sm:col-span-2 lg:col-span-4">
            <p className="text-[11px] font-bold tracking-widest text-brand">حلقهٔ انگیزه</p>
            <h2 id="showcase" className="mt-1 text-xl font-black text-ink sm:text-2xl">
              از XP تا همراه کوچک
            </h2>
          </div>
          {showcase.map((item) => (
            <article
              key={item.title}
              className="rounded-2xl border border-line bg-surface p-5 shadow-card transition motion-safe:hover:-translate-y-0.5"
            >
              <span className={`grid size-10 place-items-center rounded-xl ${item.tone}`}>
                <item.icon className="size-5" />
              </span>
              <h3 className="mt-3 text-sm font-black text-ink">{item.title}</h3>
              <p className="mt-1.5 text-xs leading-6 text-muted">{item.text}</p>
            </article>
          ))}
        </section>

        <section
          aria-labelledby="how"
          className="relative mt-14 overflow-hidden rounded-[2rem] bg-inverse-bg p-6 text-inverse-text shadow-2xl ring-1 ring-inverse-border sm:p-8"
        >
          <div
            aria-hidden="true"
            className="arcade-grid pointer-events-none absolute inset-0 opacity-50"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-20 -top-24 size-64 rounded-full bg-inverse-glow-primary blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -start-16 size-64 rounded-full bg-inverse-glow-success blur-3xl"
          />

          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold tracking-widest text-inverse-brand">
                نقشهٔ راه
              </p>
              <h2 id="how" className="mt-1 flex items-center gap-2 text-xl font-black sm:text-2xl">
                <LayersIcon className="size-5 text-inverse-success" />
                در سه قدم شروع کن
              </h2>
            </div>
            <Link
              href={user ? "/courses" : "/register"}
              className="rounded-2xl bg-accent px-5 py-2.5 text-sm font-bold text-on-accent transition hover:opacity-90"
            >
              {user ? "رفتن به دوره‌ها" : "ساختن حساب رایگان"}
            </Link>
          </div>

          <ol className="relative mt-7 grid gap-4 sm:grid-cols-3">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className="relative rounded-2xl bg-inverse-surface p-5 ring-1 ring-inset ring-inverse-border"
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-xl bg-inverse-brand text-sm font-black text-inverse-bg">
                    {index + 1}
                  </span>
                  <span
                    aria-hidden="true"
                    className="h-px flex-1 bg-gradient-to-l from-inverse-border to-transparent"
                  />
                </div>
                <h3 className="mt-4 text-sm font-black">{step.title}</h3>
                <p className="mt-1.5 text-xs leading-6 text-inverse-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>
      </main>

      <footer className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6 text-xs text-muted">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-on-brand">
            <BrandMark className="size-4" />
          </span>
          <span>
            <strong className="text-ink">نارم</strong> · یادگیری بازی‌وار طراحی سیستم
          </span>
        </div>
        <div className="flex items-center gap-4">
          <Link href="/login" className="transition hover:text-ink">
            ورود
          </Link>
          <Link href="/register" className="transition hover:text-ink">
            ثبت‌نام
          </Link>
        </div>
      </footer>
    </div>
  );
}
