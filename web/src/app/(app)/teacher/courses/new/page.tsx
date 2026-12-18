import type { Metadata } from "next";
import Link from "next/link";
import { requireRole } from "@/server/auth/guards";
import { createCourseAction } from "@/server/actions/authoring";
import { BookIcon, SparklesIcon } from "@/components/icons";
import { PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "دورهٔ جدید" };

type NewCoursePageProps = {
  searchParams: Promise<{ error?: string }>;
};

const inputClass =
  "mt-1.5 w-full rounded-2xl border border-line bg-surface-2/50 px-4 py-3 text-sm font-normal text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15";

export default async function NewCoursePage({ searchParams }: NewCoursePageProps) {
  await requireRole("TEACHER", "/teacher/courses/new");
  const { error } = await searchParams;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <nav aria-label="مسیر صفحه" className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <Link href="/teacher/courses" className="transition hover:text-brand-ink">
          دوره‌های من
        </Link>
        <span className="text-line-strong">/</span>
        <span className="text-ink-soft">دورهٔ جدید</span>
      </nav>

      <PageHeader
        eyebrow="پنل معلم"
        icon={BookIcon}
        title="دورهٔ جدید"
        description="دوره به‌صورت پیش‌نویس ساخته می‌شود. بعد از افزودن درس و سؤال می‌توانی آن را برای بازبینی بفرستی؛ تا تأیید ادمین برای یادگیرنده دیده نمی‌شود."
      />

      {error ? (
        <p
          role="alert"
          className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium text-danger-ink"
        >
          {error}
        </p>
      ) : null}

      <form
        action={createCourseAction}
        className="relative space-y-5 overflow-hidden rounded-[2rem] border border-line bg-surface p-6 shadow-card sm:p-7"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-brand/10 blur-3xl"
        />
        <div className="relative flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-inset ring-brand/25">
            <SparklesIcon className="size-4" />
          </span>
          <div>
            <h2 className="text-base font-black text-ink">مشخصات اولیه</h2>
            <p className="mt-0.5 text-xs text-muted">
              عنوان و شناسهٔ کوتاه بعداً هم قابل ویرایش‌اند.
            </p>
          </div>
        </div>

        <label className="relative block text-sm font-bold text-ink">
          عنوان دوره
          <input
            name="title"
            required
            minLength={3}
            maxLength={120}
            className={inputClass}
          />
        </label>

        <label className="relative block text-sm font-bold text-ink">
          شناسهٔ کوتاه (slug)
          <input
            name="slug"
            required
            minLength={3}
            maxLength={64}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            dir="ltr"
            placeholder="my-new-course"
            className={`${inputClass} font-mono`}
          />
          <span className="mt-1.5 block text-[11px] font-normal text-muted">
            فقط حروف کوچک انگلیسی، رقم و خط تیره.
          </span>
        </label>

        <label className="relative block text-sm font-bold text-ink">
          توضیح
          <textarea
            name="description"
            rows={4}
            maxLength={500}
            className={`${inputClass} resize-y leading-7`}
          />
        </label>

        <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
          <p className="text-xs leading-6 text-muted">
            پس از ساخت، به صفحهٔ ویرایش دوره می‌روی.
          </p>
          <button
            type="submit"
            className="rounded-2xl bg-brand px-6 py-3 text-sm font-black text-on-brand shadow-[0_16px_34px_-18px_color-mix(in_srgb,var(--primary)_90%,transparent)] transition hover:bg-brand-strong"
          >
            ساخت پیش‌نویس
          </button>
        </div>
      </form>
    </div>
  );
}
