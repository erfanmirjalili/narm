const phaseZeroItems = [
  "ساختار پروژه و مخزن Git",
  "Next.js + TypeScript + Tailwind",
  "اتصال Prisma به PostgreSQL",
  "مدل‌های پایه و migration",
  "محتوای نمونهٔ System Design",
  "CI و README",
];

const upcoming = [
  { title: "اسپرینت ۱", text: "ورود، دوره‌ها، کوییز و XP" },
  { title: "اسپرینت ۲", text: "هستهٔ AI، استریک و Badge" },
  { title: "اسپرینت ۳", text: "Tutor، کوئست و لیدربورد" },
  { title: "اسپرینت ۴", text: "ادمین، Study Pet و دمو" },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-10 px-6 py-14">
      <header className="relative overflow-hidden rounded-3xl bg-slate-950 p-8 text-slate-50 shadow-xl sm:p-12">
        <div className="absolute -left-24 -top-24 size-72 rounded-full bg-indigo-500/30 blur-3xl" />
        <div className="absolute -bottom-24 -right-24 size-72 rounded-full bg-emerald-400/20 blur-3xl" />

        <div className="relative flex flex-col gap-6">
          <span className="w-fit rounded-full border border-white/15 bg-white/10 px-4 py-1 text-sm text-slate-200">
            درس تحلیل و طراحی سیستم‌ها · پاییز ۱۴۰۵
          </span>

          <div className="flex flex-col gap-4">
            <h1 className="text-3xl font-bold leading-tight sm:text-5xl">
              نارم
              <span className="mt-2 block text-lg font-medium text-slate-300 sm:text-2xl">
                یادگیری طراحی سیستم، مثل یک بازی
              </span>
            </h1>
            <p className="max-w-2xl text-base leading-8 text-slate-300 sm:text-lg">
              درس‌های کوتاه، کوییز، XP و استریک، کوئست روزانه و یک پت که با
              یادگیری تو رشد می‌کند. این صفحه فعلاً اسکلت فاز ۰ است.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/api/health"
              className="rounded-xl bg-emerald-400 px-5 py-2.5 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-300"
            >
              بررسی وضعیت سرور
            </a>
            <span className="rounded-xl border border-white/15 px-5 py-2.5 text-sm text-slate-300">
              نسخهٔ ۰.۱.۰
            </span>
          </div>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2">
        <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">فاز ۰ — چه چیزی آماده شد؟</h2>
          <ul className="mt-4 space-y-2 text-sm leading-7 text-slate-600">
            {phaseZeroItems.map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-1 inline-block size-2 rounded-full bg-emerald-500" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </article>

        <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-slate-900">مسیر پیش رو</h2>
          <div className="mt-4 grid gap-3">
            {upcoming.map((item) => (
              <div
                key={item.title}
                className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3"
              >
                <p className="text-sm font-semibold text-slate-800">{item.title}</p>
                <p className="mt-1 text-sm text-slate-500">{item.text}</p>
              </div>
            ))}
          </div>
        </article>
      </section>

      <footer className="pb-6 text-center text-xs text-slate-400">
        پروژهٔ ۵ · تیم دونفره · Shiraz University
      </footer>
    </main>
  );
}
