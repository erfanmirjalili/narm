import Link from "next/link";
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
    <main className="mx-auto grid min-h-screen w-full max-w-5xl items-center gap-10 px-4 py-10 lg:grid-cols-2">
      <section className="order-2 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:order-1">
        <Link href="/" className="inline-block text-2xl font-black text-slate-900">
          نارم
        </Link>
        <h1 className="mt-6 text-2xl font-bold text-slate-900">{title}</h1>
        <p className="mt-2 text-sm leading-7 text-slate-500">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </section>

      <aside className="order-1 hidden rounded-3xl bg-slate-950 p-8 text-slate-100 lg:order-2 lg:block">
        <div className="flex h-full flex-col justify-between gap-8">
          <div>
            <p className="text-xs font-semibold tracking-widest text-indigo-300">
              پروژهٔ ۵ · تحلیل و طراحی سیستم
            </p>
            <h2 className="mt-4 text-3xl font-bold leading-snug">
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
              <li key={item} className="flex items-center gap-2">
                <span className="inline-block size-2 rounded-full bg-emerald-400" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </main>
  );
}
