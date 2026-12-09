import Link from "next/link";
import { XpBar } from "@/components/xp-bar";
import { getCurrentUser } from "@/server/auth/guards";

const features = [
  {
    title: "درس‌های کوتاه",
    text: "هر درس یک مفهوم طراحی سیستم: مقیاس‌پذیری، تعادل بار، کش و صف. بدون پرگویی.",
  },
  {
    title: "XP و سطح",
    text: "بعد از هر کوییز، نمره و پاداش را می‌بینی. پیشرفت در دیتابیس ذخیره می‌شود.",
  },
  {
    title: "بازخورد واقعی",
    text: "پاسخ درست، توضیح مفهوم و مسیر ادامه. نمره‌دهی سمت سرور و بدون تقلب.",
  },
];

export default async function Home() {
  const user = await getCurrentUser();

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 py-12">
      <header className="relative overflow-hidden rounded-3xl bg-slate-950 p-8 text-slate-50 shadow-xl sm:p-12">
        <div className="absolute -left-24 -top-24 size-72 rounded-full bg-indigo-500/30 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 size-72 rounded-full bg-emerald-400/20 blur-3xl" />

        <div className="relative flex flex-col gap-6">
          <span className="w-fit rounded-full border border-white/15 bg-white/10 px-4 py-1 text-sm text-slate-200">
            یادگیری بازی‌وار طراحی سیستم · پاییز ۱۴۰۵
          </span>

          <div className="flex flex-col gap-4">
            <h1 className="text-3xl font-bold leading-tight sm:text-5xl">
              نارم
              <span className="mt-2 block text-lg font-medium text-slate-300 sm:text-2xl">
                طراحی سیستم را مثل یک بازی یاد بگیر
              </span>
            </h1>
            <p className="max-w-2xl text-base leading-8 text-slate-300 sm:text-lg">
              درس کوتاه بخوان، کوییز بده، XP و سطح بگیر و مسیرت را ببین. در
              اسپرینت‌های بعد مربی هوشمند، کوئست روزانه و یک همراه کوچک هم اضافه
              می‌شود.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {user ? (
              <>
                <Link
                  href="/courses"
                  className="rounded-xl bg-emerald-400 px-6 py-3 text-sm font-bold text-emerald-950 transition hover:bg-emerald-300"
                >
                  ادامهٔ یادگیری
                </Link>
                <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-2">
                  <XpBar xp={user.xp} level={user.level} />
                </div>
              </>
            ) : (
              <>
                <Link
                  href="/register"
                  className="rounded-xl bg-emerald-400 px-6 py-3 text-sm font-bold text-emerald-950 transition hover:bg-emerald-300"
                >
                  شروع کن
                </Link>
                <Link
                  href="/login"
                  className="rounded-xl border border-white/20 px-6 py-3 text-sm font-semibold text-slate-100 transition hover:bg-white/10"
                >
                  وارد شو
                </Link>
              </>
            )}
          </div>

          <p className="text-xs text-slate-400">
            حساب آزمایشی برای دمو: learner@narm.dev · رمز در README
          </p>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        {features.map((feature) => (
          <article
            key={feature.title}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-lg font-bold text-slate-900">{feature.title}</h2>
            <p className="mt-2 text-sm leading-7 text-slate-500">{feature.text}</p>
          </article>
        ))}
      </section>

      <footer className="flex flex-col items-center gap-2 pb-6 text-center text-xs text-slate-400">
        <p>پروژهٔ ۵ · تحلیل و طراحی سیستم‌ها · دانشگاه شیراز</p>
        <p>پارسا عابدی · عرفان میرجعفری</p>
      </footer>
    </main>
  );
}
