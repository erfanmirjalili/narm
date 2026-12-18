"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ProgressBar } from "@/components/progress-bar";
import {
  BoltIcon,
  CheckIcon,
  SparklesIcon,
  TargetIcon,
} from "@/components/icons";

export type PlacementViewData = {
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED";
  answeredCount: number;
  totalQuestions: number;
  currentQuestion: {
    id: string;
    type: "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_TEXT";
    prompt: string;
    options: { id: string; text: string }[];
  } | null;
  result: {
    score: number;
    maxScore: number;
    completedAt: string | null;
    recommendedLesson: {
      slug: string;
      title: string;
      courseSlug: string;
    } | null;
  } | null;
};

type ActionPayload =
  | { action: "start" }
  | { action: "answer"; questionId: string; optionId: string }
  | { action: "skip"; questionId: string }
  | { action: "complete" }
  | { action: "restart" };

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

function ErrorNote({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="rounded-2xl border border-danger/30 bg-danger-soft px-4 py-3 text-sm font-medium text-danger-ink"
    >
      {message}
    </p>
  );
}

export function PlacementRunner({ initial }: { initial: PlacementViewData }) {
  const router = useRouter();
  const [state, setState] = useState<PlacementViewData>(initial);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function post(body: ActionPayload) {
    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/placement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }

      const payload = (await response.json().catch(() => null)) as
        | (PlacementViewData & { error?: string })
        | { error?: string }
        | null;

      if (!response.ok) {
        setError(payload?.error ?? "درخواست تعیین سطح انجام نشد.");
        return;
      }

      setState(payload as PlacementViewData);
      setSelected(null);
    } catch {
      setError("ارتباط با سرور برقرار نشد. دوباره تلاش کن.");
    } finally {
      setPending(false);
    }
  }

  const percent =
    state.totalQuestions > 0
      ? (state.answeredCount / state.totalQuestions) * 100
      : 0;

  if (state.totalQuestions === 0) {
    return (
      <section className="relative overflow-hidden rounded-[2rem] border border-dashed border-line-strong bg-surface p-8 text-center shadow-card sm:p-10">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand-ink">
          <TargetIcon className="size-6" />
        </span>
        <p className="mt-4 text-sm font-bold text-ink">
          بانک سؤال تعیین سطح هنوز آماده نیست.
        </p>
        <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted">
          می‌توانی از درس اول شروع کنی؛ تعیین سطح فقط یک پیشنهاد است.
        </p>
        <Link
          href="/courses"
          className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-brand px-5 py-2.5 text-sm font-black text-on-brand shadow-sm transition hover:bg-brand-strong"
        >
          رفتن به دوره‌ها
          <span aria-hidden="true">←</span>
        </Link>
      </section>
    );
  }

  if (state.status === "COMPLETED" && state.result) {
    const { score, maxScore, recommendedLesson } = state.result;
    const percentScore =
      maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;

    return (
      <section aria-live="polite" className="space-y-4">
        <div className="relative overflow-hidden rounded-[2rem] bg-inverse-bg p-6 text-inverse-text shadow-2xl ring-1 ring-inverse-border sm:p-8">
          <div
            aria-hidden="true"
            className="arcade-grid pointer-events-none absolute inset-0 opacity-40"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-20 -top-24 size-64 rounded-full bg-inverse-glow-primary blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -start-16 size-56 rounded-full bg-inverse-glow-success blur-3xl"
          />

          <div className="relative flex flex-wrap items-center justify-between gap-6">
            <div className="min-w-0 max-w-xl">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-inverse-success-soft px-3 py-1 text-[11px] font-bold text-inverse-success ring-1 ring-inset ring-inverse-border">
                <SparklesIcon className="size-3.5" />
                نتیجهٔ تعیین سطح
              </p>
              <h2 className="mt-4 text-2xl font-black leading-snug sm:text-3xl">
                {score} از {maxScore} پاسخ درست
              </h2>
              <p className="mt-3 text-sm leading-7 text-inverse-text-soft">
                این نتیجه فقط برای انتخاب نقطهٔ شروع است؛ هیچ درسی قفل نمی‌شود و
                XP یا سطح تو تغییر نمی‌کند.
              </p>
            </div>

            <div
              role="img"
              aria-label={`${fa(percentScore)}٪ پاسخ درست`}
              className="grid size-24 shrink-0 place-items-center rounded-full p-2"
              style={{
                background: `conic-gradient(var(--success) ${percentScore * 3.6}deg, color-mix(in srgb, var(--success) 16%, transparent) 0deg)`,
              }}
            >
              <div className="grid size-full place-items-center rounded-full bg-inverse-bg text-center leading-none shadow-[inset_0_0_0_1px_var(--inverse-border)]">
                <span className="text-2xl font-black">{fa(percentScore)}٪</span>
              </div>
            </div>
          </div>

          {recommendedLesson ? (
            <div className="relative mt-6 rounded-3xl bg-inverse-surface p-5 ring-1 ring-inset ring-inverse-border backdrop-blur">
              <p className="flex items-center gap-2 text-xs font-semibold text-inverse-muted">
                <TargetIcon className="size-3.5 text-inverse-brand" />
                درس پیشنهادی برای شروع
              </p>
              <p className="mt-2 text-lg font-black text-inverse-text">
                {recommendedLesson.title}
              </p>
              <Link
                href={`/courses/${recommendedLesson.courseSlug}/lessons/${recommendedLesson.slug}`}
                className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-accent px-5 py-2.5 text-sm font-black text-on-accent shadow-sm transition hover:brightness-105"
              >
                <BoltIcon className="size-4" />
                شروع از این درس
              </Link>
            </div>
          ) : (
            <p className="relative mt-6 rounded-2xl border border-dashed border-inverse-border bg-inverse-surface p-5 text-sm text-inverse-muted">
              درس پیشنهادی پیدا نشد؛ از فهرست دوره‌ها شروع کن.
            </p>
          )}

          <div className="relative mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => post({ action: "restart" })}
              disabled={pending}
              className="rounded-2xl border border-inverse-border bg-inverse-surface-strong px-4 py-2.5 text-sm font-semibold text-inverse-text-soft transition hover:bg-inverse-surface hover:text-inverse-text disabled:opacity-60"
            >
              {pending ? "در حال آماده‌سازی…" : "شروع دوبارهٔ تعیین سطح"}
            </button>
            <Link
              href="/courses"
              className="text-sm font-bold text-inverse-brand transition hover:text-inverse-brand-strong"
            >
              دیدن همهٔ دوره‌ها ←
            </Link>
          </div>
        </div>

        {error ? <ErrorNote message={error} /> : null}
      </section>
    );
  }

  if (state.status === "NOT_STARTED") {
    return (
      <section className="space-y-4">
        <div className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-6 shadow-card sm:p-8">
          <div
            aria-hidden="true"
            className="dot-grid pointer-events-none absolute inset-y-0 end-0 w-1/2 opacity-30 [mask-image:linear-gradient(to_left,black,transparent)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-brand/15 blur-3xl"
          />
          <div className="relative">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-brand/25 bg-brand-soft px-3 py-1 text-[11px] font-bold text-brand-ink">
              <TargetIcon className="size-3.5" />
              تعیین سطح اختیاری
            </p>
            <h2 className="mt-3 text-xl font-black text-ink sm:text-2xl">
              از کجا شروع کنم؟
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">
              {state.totalQuestions} سؤال کوتاه از مفاهیم طراحی سیستم. می‌توانی هر
              سؤال را رد کنی، وسط آزمون خارج شوی و بعداً ادامه بدهی. نتیجه فقط یک
              درس پیشنهادی است و دسترسی به هیچ درسی را محدود نمی‌کند.
            </p>

            <button
              type="button"
              onClick={() => post({ action: "start" })}
              disabled={pending}
              className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-brand px-6 py-3 text-sm font-black text-on-brand shadow-[0_16px_34px_-18px_color-mix(in_srgb,var(--primary)_90%,transparent)] transition hover:bg-brand-strong disabled:opacity-60"
            >
              <CheckIcon className="size-4" />
              {pending ? "در حال شروع…" : "شروع تعیین سطح"}
            </button>
          </div>
        </div>

        {error ? <ErrorNote message={error} /> : null}
      </section>
    );
  }

  // IN_PROGRESS
  if (!state.currentQuestion) {
    return (
      <section className="space-y-4">
        <div className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-6 shadow-card sm:p-8">
          <div
            aria-hidden="true"
            className="dot-grid pointer-events-none absolute inset-y-0 end-0 w-1/2 opacity-30 [mask-image:linear-gradient(to_left,black,transparent)]"
          />
          <div className="relative">
            <p className="inline-flex items-center gap-1.5 rounded-full border border-brand/25 bg-brand-soft px-3 py-1 text-[11px] font-bold text-brand-ink">
              <TargetIcon className="size-3.5" />
              تعیین سطح
            </p>
            <h2 className="mt-3 text-xl font-black text-ink sm:text-2xl">
              همهٔ سؤال‌ها را دیدی
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-7 text-muted">
              نتیجه را ببین. یادت باشد که این آزمون فقط برای پیشنهاد نقطهٔ شروع
              است.
            </p>
            <button
              type="button"
              onClick={() => post({ action: "complete" })}
              disabled={pending}
              className="mt-5 rounded-2xl bg-brand px-6 py-3 text-sm font-black text-on-brand shadow-sm transition hover:bg-brand-strong disabled:opacity-60"
            >
              {pending ? "در حال محاسبه…" : "دیدن نتیجه"}
            </button>
          </div>
        </div>

        {error ? <ErrorNote message={error} /> : null}
      </section>
    );
  }

  const question = state.currentQuestion;
  const questionNumber = Math.min(state.answeredCount + 1, state.totalQuestions);

  return (
    <section className="space-y-5">
      <div className="relative overflow-hidden rounded-[2rem] border border-line bg-surface p-6 shadow-card sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-l from-brand via-brand-strong to-accent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -end-16 -top-20 size-56 rounded-full bg-brand/10 blur-3xl"
        />

        <div className="relative flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold tracking-widest text-brand-ink">
            <span className="size-1.5 rounded-full bg-brand" />
            تعیین سطح
          </p>
          <span className="rounded-full border border-line bg-surface-2 px-3 py-1 text-xs font-bold text-ink-soft">
            سؤال {questionNumber} از {state.totalQuestions}
          </span>
        </div>

        <ProgressBar
          value={percent}
          label="پیشرفت آزمون تعیین سطح"
          size="sm"
          className="relative mt-4"
        />

        <form
          className="relative mt-6"
          onSubmit={(event) => {
            event.preventDefault();
            if (!selected) {
              setError("برای ادامه یک گزینه انتخاب کن یا سؤال را رد کن.");
              return;
            }
            void post({
              action: "answer",
              questionId: question.id,
              optionId: selected,
            });
          }}
        >
          <fieldset className="rounded-3xl border border-line bg-surface-2/60 p-5 sm:p-6">
            <legend className="px-1 text-sm font-bold leading-7 text-ink sm:text-base">
              {question.prompt}
            </legend>

            <div className="mt-4 grid gap-2.5">
              {question.options.map((option) => {
                const active = selected === option.id;
                return (
                  <label
                    key={option.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3.5 text-sm transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/20 ${
                      active
                        ? "border-brand bg-brand-soft font-bold text-brand-ink ring-1 ring-brand/35"
                        : "border-line bg-surface text-ink-soft hover:border-brand/40 hover:bg-brand-soft/40"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`placement-${question.id}`}
                      value={option.id}
                      checked={active}
                      onChange={() => setSelected(option.id)}
                      disabled={pending}
                      className="size-5 shrink-0 accent-brand"
                    />
                    <span className="flex-1 leading-7">{option.text}</span>
                    {active ? (
                      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-on-brand">
                        <CheckIcon className="size-3.5" />
                      </span>
                    ) : null}
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={pending}
              className="rounded-2xl bg-brand px-5 py-3 text-sm font-black text-on-brand shadow-sm transition hover:bg-brand-strong disabled:opacity-60"
            >
              {pending ? "در حال ثبت…" : "ثبت پاسخ و ادامه"}
            </button>
            <button
              type="button"
              onClick={() => post({ action: "skip", questionId: question.id })}
              disabled={pending}
              className="rounded-2xl border border-line-strong bg-surface px-4 py-3 text-sm font-semibold text-ink-soft transition hover:bg-surface-2 hover:text-ink disabled:opacity-60"
            >
              رد کردن این سؤال
            </button>
          </div>
        </form>
      </div>

      {error ? <ErrorNote message={error} /> : null}
    </section>
  );
}
