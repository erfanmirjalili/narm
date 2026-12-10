import Link from "next/link";
import { XpBar } from "@/components/xp-bar";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  BoltIcon,
  BookIcon,
  CheckIcon,
  LayersIcon,
  SparklesIcon,
  TargetIcon,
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

const steps = [
  { title: "یک دوره انتخاب کن", text: "از مبانی طراحی سیستم شروع کن؛ ده درس کوتاه و هدفمند." },
  { title: "بخوان و کوییز بده", text: "بعد از هر درس، چند سؤال کوتاه با بازخورد فوری." },
  { title: "پیشرفتت را ببین", text: "XP، سطح و درصد دوره در داشبورد ذخیره و به‌روز می‌شود." },
];

function BrandMark() {
  return (
    <Link href="/" className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-brand via-brand-strong to-brand-ink text-sm font-black text-on-brand shadow-sm">
        ن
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
        <BrandMark />

        <div className="flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <Link
              href="/courses"
              className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-on-brand transition hover:bg-brand-strong"
            >
              ادامهٔ یادگیری
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="hidden rounded-full border border-line px-4 py-2 text-sm font-semibold text-ink-soft transition hover:bg-surface-2 hover:text-ink sm:block"
              >
                ورود
              </Link>
              <Link
                href="/register"
                className="rounded-full bg-brand px-4 py-2 text-sm font-semibold text-on-brand transition hover:bg-brand-strong"
              >
                شروع کن
              </Link>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-6 shadow-card sm:p-10 lg:p-12">
          <div className="pointer-events-none absolute -end-24 -top-28 size-72 rounded-full bg-brand/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 -start-20 size-72 rounded-full bg-accent/15 blur-3xl" />

          <div className="relative grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2 px-3.5 py-1 text-xs font-medium text-ink-soft">
                <SparklesIcon className="size-3.5 text-brand" />
                اسپرینت ۲ · آمادهٔ دمو
              </span>

              <h1 className="mt-5 text-3xl font-black leading-[1.35] text-ink sm:text-5xl sm:leading-[1.25]">
                طراحی سیستم را
                <span className="block bg-gradient-to-l from-brand via-brand-strong to-brand-ink bg-clip-text text-transparent">
                  مثل یک بازی یاد بگیر
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-sm leading-8 text-ink-soft sm:text-base">
                درس کوتاه بخوان، کوییز بده و XP بگیر. پیشرفتت در دیتابیس ذخیره
                می‌شود تا هر بار از همان‌جا که بودی ادامه بدهی. مربی هوشمند و
                همراه کوچک در اسپرینت‌های بعد اضافه می‌شوند.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                {user ? (
                  <>
                    <Link
                      href="/courses"
                      className="rounded-xl bg-brand px-6 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
                    >
                      ادامهٔ یادگیری
                    </Link>
                    <Link
                      href="/dashboard"
                      className="rounded-xl border border-line px-6 py-3 text-sm font-semibold text-ink-soft transition hover:bg-surface-2 hover:text-ink"
                    >
                      پیشرفت من
                    </Link>
                  </>
                ) : (
                  <>
                    <Link
                      href="/register"
                      className="rounded-xl bg-brand px-6 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
                    >
                      شروع رایگان
                    </Link>
                    <Link
                      href="/login"
                      className="rounded-xl border border-line px-6 py-3 text-sm font-semibold text-ink-soft transition hover:bg-surface-2 hover:text-ink"
                    >
                      حساب دارم
                    </Link>
                  </>
                )}
              </div>

              <ul className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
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
            </div>

            <div aria-hidden className="mx-auto w-full max-w-sm">
              <div className="rounded-3xl bg-slate-950 p-5 text-slate-100 shadow-2xl ring-1 ring-white/10">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold">مسیر یادگیری تو</p>
                  <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                    فعال
                  </span>
                </div>

                <div className="mt-5 rounded-2xl bg-white/5 p-4 ring-1 ring-inset ring-white/10">
                  {user ? (
                    <XpBar xp={user.xp} level={user.level} size="full" inverse />
                  ) : (
                    <div>
                      <div className="flex items-center justify-between gap-3">
                        <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-bold ring-1 ring-inset ring-white/15">
                          سطح ۳
                        </span>
                        <span className="text-xs font-bold tabular-nums">۱۲۰ XP</span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                        <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-indigo-300 via-violet-300 to-fuchsia-300" />
                      </div>
                      <p className="mt-1.5 text-xs text-slate-400">۴۰ XP تا سطح ۴</p>
                    </div>
                  )}
                </div>

                <ul className="mt-4 space-y-2 text-sm">
                  {[
                    { title: "مقیاس‌پذیری", done: true },
                    { title: "تعادل بار", done: true },
                    { title: "کش و حافظهٔ نهان", done: false },
                    { title: "صف پیام", done: false },
                  ].map((lesson) => (
                    <li
                      key={lesson.title}
                      className="flex items-center gap-2.5 rounded-xl bg-white/5 px-3 py-2"
                    >
                      <span
                        className={`grid size-5 shrink-0 place-items-center rounded-full text-[10px] ${
                          lesson.done
                            ? "bg-emerald-400/20 text-emerald-300"
                            : "bg-white/10 text-slate-300"
                        }`}
                      >
                        {lesson.done ? <CheckIcon className="size-3" /> : "•"}
                      </span>
                      <span
                        className={
                          lesson.done ? "text-slate-400 line-through" : "text-slate-200"
                        }
                      >
                        {lesson.title}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-3 flex w-fit items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-2.5 shadow-card">
                <span className="grid size-8 place-items-center rounded-full bg-accent-soft text-accent-ink">
                  <CheckIcon className="size-4" />
                </span>
                <div>
                  <p className="text-[10px] font-medium text-muted">پاداش کوییز</p>
                  <p className="text-sm font-black text-accent-ink">+۱۰ XP</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="features" className="mt-14">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="features" className="text-xl font-bold text-ink sm:text-2xl">
                چرا نارم؟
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
                className="rise-in group rounded-2xl border border-line bg-surface p-6 shadow-card transition motion-safe:hover:-translate-y-0.5 hover:border-line-strong"
              >
                <span className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand-ink">
                  <feature.icon className="size-5" />
                </span>
                <h3 className="mt-4 text-base font-bold text-ink">{feature.title}</h3>
                <p className="mt-2 text-sm leading-7 text-muted">{feature.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="how" className="mt-14 rounded-3xl border border-line bg-surface-2 p-6 sm:p-8">
          <div className="flex items-center gap-2">
            <LayersIcon className="size-5 text-brand" />
            <h2 id="how" className="text-lg font-bold text-ink">
              در سه قدم شروع کن
            </h2>
          </div>

          <ol className="mt-6 grid gap-4 sm:grid-cols-3">
            {steps.map((step, index) => (
              <li
                key={step.title}
                style={{ animationDelay: `${index * 60}ms` }}
                className="rise-in rounded-2xl bg-surface p-5 shadow-card"
              >
                <span className="grid size-8 place-items-center rounded-full bg-brand text-sm font-black text-on-brand">
                  {index + 1}
                </span>
                <h3 className="mt-3 text-sm font-bold text-ink">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-7 text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <footer className="mt-12 flex flex-col items-center gap-2 border-t border-line pt-8 text-center text-xs text-muted">
          <p>نارم · یادگیری بازی‌وار طراحی سیستم</p>
          <p>پارسا عابدی · عرفان میرجعفری</p>
          {!user ? (
            <p className="mt-2 rounded-full bg-surface-2 px-3 py-1 text-[11px]">
              حساب دمو: <span dir="ltr">learner@narm.dev</span> · رمز در README
            </p>
          ) : null}
        </footer>
      </main>
    </div>
  );
}
