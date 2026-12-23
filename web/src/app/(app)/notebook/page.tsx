import type { Metadata } from "next";
import Link from "next/link";
import { BookIcon, CheckIcon, SparklesIcon } from "@/components/icons";
import { PageHeader, SectionHeader } from "@/components/ui";
import { formatFaNumber } from "@/domain/format";
import { APP_TIME_ZONE } from "@/domain/local-day";
import {
  PERSONAL_RULE_MAX,
  PERSONAL_RULE_MIN,
} from "@/domain/learning/notebook";
import { isSupportedTimeZone } from "@/domain/settings/options";
import { savePersonalRuleAction } from "@/server/actions/notebook";
import { requireUser } from "@/server/auth/guards";
import { getNotebook } from "@/server/services/notebook";

export const metadata: Metadata = {
  title: "دفتر اشتباه‌ها",
};

type NotebookPageProps = {
  searchParams: Promise<{ ok?: string; error?: string }>;
};

export default async function NotebookPage({ searchParams }: NotebookPageProps) {
  const user = await requireUser("/notebook");
  const { ok, error } = await searchParams;
  const notebook = await getNotebook(user.id);
  const timeZone = isSupportedTimeZone(user.timeZone)
    ? user.timeZone
    : APP_TIME_ZONE;
  const dateFormat = new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeZone,
  });

  return (
    <div className="space-y-6" data-testid="notebook-page">
      <PageHeader
        eyebrow="یادگیری"
        icon={BookIcon}
        title="دفتر اشتباه‌ها"
        description="اشتباه‌ها از پاسخ‌های ثبت‌شدهٔ خودت ساخته می‌شوند و وقتی بعداً همان سؤال را درست جواب بدهی، «جبران‌شده» می‌شوند. برای هر سؤال می‌توانی یک قانون کوتاه به زبان خودت بنویسی؛ این دفتر فقط مشورتی است و نمره، XP یا دسترسی را تغییر نمی‌دهد."
        actions={
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink-soft shadow-sm transition hover:border-brand/40 hover:bg-brand-soft hover:text-brand-ink"
          >
            بازگشت به پیشرفت من
            <span aria-hidden="true">←</span>
          </Link>
        }
      />

      {ok === "saved" ? (
        <p
          role="status"
          className="flex items-center gap-2 rounded-2xl bg-accent-soft px-4 py-3 text-sm font-semibold text-accent-ink ring-1 ring-inset ring-accent/25"
        >
          <CheckIcon className="size-4 shrink-0" />
          قانون شخصی ذخیره شد.
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger-ink ring-1 ring-inset ring-danger/25"
        >
          {error}
        </p>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-3xl border border-line bg-surface p-5 shadow-card">
          <p className="text-xs font-semibold text-muted">کل اشتباه‌ها</p>
          <p className="mt-2 text-2xl font-bold text-ink">
            {formatFaNumber(notebook.summary.total)}
          </p>
        </div>
        <div className="rounded-3xl border border-warn/25 bg-surface p-5 shadow-card">
          <p className="text-xs font-semibold text-muted">باز</p>
          <p className="mt-2 text-2xl font-bold text-warn-ink">
            {formatFaNumber(notebook.summary.open)}
          </p>
        </div>
        <div className="rounded-3xl border border-accent/25 bg-surface p-5 shadow-card">
          <p className="text-xs font-semibold text-muted">جبران‌شده</p>
          <p className="mt-2 text-2xl font-bold text-accent-ink">
            {formatFaNumber(notebook.summary.recovered)}
          </p>
        </div>
        <div className="rounded-3xl border border-line bg-surface p-5 shadow-card">
          <p className="text-xs font-semibold text-muted">با قانون شخصی</p>
          <p className="mt-2 text-2xl font-bold text-brand-ink">
            {formatFaNumber(notebook.summary.withRule)}
          </p>
        </div>
      </section>

      <section aria-labelledby="ledger-title" className="space-y-3">
        <SectionHeader
          id="ledger-title"
          title="دفتر اشتباه‌ها"
          meta={notebook.description}
        />

        {notebook.entries.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-line-strong bg-surface p-8 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-surface-2 text-muted">
              <SparklesIcon className="size-5" />
            </span>
            <p className="mt-3 text-sm font-bold text-ink">
              هنوز اشتباهی ثبت نشده است.
            </p>
            <p className="mt-1.5 text-sm leading-7 text-muted">
              بعد از اولین کوییز، اشتباه‌ها همین‌جا جمع می‌شوند تا بتوانی برایشان
              قانون شخصی بنویسی.
            </p>
            <Link
              href="/courses"
              className="mt-4 inline-flex min-h-11 items-center rounded-2xl bg-brand px-5 py-2.5 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
            >
              رفتن به دوره‌ها
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {notebook.entries.map((entry) => {
              const recovered = entry.status === "recovered";
              const lessonHref =
                entry.courseSlug && entry.lessonSlug
                  ? `/courses/${entry.courseSlug}/lessons/${entry.lessonSlug}`
                  : null;
              return (
                <li
                  key={entry.questionId}
                  data-testid="notebook-entry"
                  data-status={entry.status}
                  className="relative overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-card"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] font-semibold text-muted">
                        {entry.courseTitle ?? "دوره"} ·{" "}
                        {entry.lessonTitle ?? "درس"}
                      </p>
                      <p className="mt-1 text-sm font-bold leading-7 text-ink">
                        {entry.prompt ?? "متن این سؤال در دسترس نیست."}
                      </p>
                      {lessonHref ? (
                        <Link
                          href={lessonHref}
                          className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-brand-ink transition hover:text-brand"
                        >
                          مرور درس
                          <span aria-hidden="true">←</span>
                        </Link>
                      ) : null}
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${
                        recovered
                          ? "bg-accent-soft text-accent-ink ring-accent/25"
                          : "bg-warn-soft text-warn-ink ring-warn/25"
                      }`}
                    >
                      {recovered ? "جبران‌شده" : "باز"}
                    </span>
                  </div>

                  <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
                    <span>
                      تلاش‌ها: {formatFaNumber(entry.attempts)} · غلط‌ها:{" "}
                      {formatFaNumber(entry.wrongCount)}
                    </span>
                    <span>
                      آخرین غلط: {dateFormat.format(entry.lastWrongAt)}
                    </span>
                    {entry.lastCorrectAt ? (
                      <span>
                        آخرین پاسخ درست:{" "}
                        {dateFormat.format(entry.lastCorrectAt)}
                      </span>
                    ) : null}
                  </p>

                  <form
                    action={savePersonalRuleAction}
                    className="mt-4 rounded-2xl border border-line bg-surface-2/45 p-3.5"
                  >
                    <input
                      type="hidden"
                      name="questionId"
                      value={entry.questionId}
                    />
                    <label className="block text-xs font-bold text-ink-soft">
                      قانون شخصی من برای این سؤال
                      <span className="ms-1 font-normal text-muted">
                        (اختیاری · {PERSONAL_RULE_MIN} تا {PERSONAL_RULE_MAX} حرف)
                      </span>
                    </label>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        name="text"
                        required
                        minLength={PERSONAL_RULE_MIN}
                        maxLength={PERSONAL_RULE_MAX}
                        defaultValue={entry.ruleText ?? ""}
                        placeholder="مثلاً: قبل از انتخاب، یک دلیل مخالف پیدا کن."
                        aria-label="متن قانون شخصی"
                        className="min-w-56 flex-1 rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink shadow-sm outline-none transition placeholder:text-muted focus:border-brand focus:ring-4 focus:ring-brand/15"
                      />
                      <button
                        type="submit"
                        className="inline-flex min-h-11 items-center rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
                      >
                        {entry.ruleText ? "به‌روزرسانی قانون" : "ذخیرهٔ قانون"}
                      </button>
                    </div>
                    {entry.ruleText ? (
                      <p className="mt-2 text-[11px] leading-6 text-muted">
                        قانون فعلی: {entry.ruleText}
                      </p>
                    ) : null}
                  </form>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
