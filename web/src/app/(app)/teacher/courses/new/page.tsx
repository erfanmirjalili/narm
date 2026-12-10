import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/server/auth/guards";
import { createCourseAction } from "@/server/actions/authoring";

export const metadata: Metadata = { title: "دورهٔ جدید" };

type NewCoursePageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function NewCoursePage({ searchParams }: NewCoursePageProps) {
  await requireRole("TEACHER", "/teacher/courses/new");
  const { error } = await searchParams;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <nav className="text-sm text-muted">
        <Link href="/teacher/courses" className="transition hover:text-brand-ink">
          دوره‌های من
        </Link>
        <span className="mx-2 text-line-strong">/</span>
        <span className="text-ink-soft">دورهٔ جدید</span>
      </nav>

      <header>
        <h1 className="text-2xl font-bold text-ink">دورهٔ جدید</h1>
        <p className="mt-2 text-sm leading-7 text-muted">
          دوره به‌صورت پیش‌نویس ساخته می‌شود. بعد از افزودن درس و سؤال می‌توانی آن را
          برای بازبینی بفرستی؛ تا تأیید ادمین برای یادگیرنده دیده نمی‌شود.
        </p>
      </header>

      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger-ink">
          {error}
        </p>
      ) : null}

      <form
        action={createCourseAction}
        className="space-y-4 rounded-2xl border border-line bg-surface p-6 shadow-card"
      >
        <label className="block text-sm font-semibold text-ink">
          عنوان دوره
          <input
            name="title"
            required
            minLength={3}
            maxLength={120}
            className="mt-1.5 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-normal text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </label>

        <label className="block text-sm font-semibold text-ink">
          شناسهٔ کوتاه (slug)
          <input
            name="slug"
            required
            minLength={3}
            maxLength={64}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            dir="ltr"
            placeholder="my-new-course"
            className="mt-1.5 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-normal text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
          <span className="mt-1 block text-[11px] font-normal text-muted">
            فقط حروف کوچک انگلیسی، رقم و خط تیره.
          </span>
        </label>

        <label className="block text-sm font-semibold text-ink">
          توضیح
          <textarea
            name="description"
            rows={3}
            maxLength={500}
            className="mt-1.5 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm font-normal text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </label>

        <button
          type="submit"
          className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand transition hover:bg-brand-strong"
        >
          ساخت پیش‌نویس
        </button>
      </form>
    </div>
  );
}
