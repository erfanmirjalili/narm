"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ProgressBar } from "@/components/progress-bar";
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
      <section className="rounded-2xl border border-dashed border-line-strong bg-surface p-8 text-center">
        <p className="text-sm font-semibold text-ink">
          بانک سؤال تعیین سطح هنوز آماده نیست.
        </p>
        <p className="mt-2 text-sm text-muted">
          می‌توانی از درس اول شروع کنی؛ تعیین سطح فقط یک پیشنهاد است.
        </p>
        <Link
          href="/courses"
          className="mt-4 inline-block rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand-strong"
        >
          رفتن به دوره‌ها
        </Link>
      </section>
    );
  }

  if (state.status === "COMPLETED" && state.result) {
    const { score, maxScore, recommendedLesson } = state.result;

    return (
      <section aria-live="polite" className="space-y-4">
        <div className="rounded-3xl border border-line bg-surface p-6 shadow-card">
          <p className="text-xs font-semibold tracking-widest text-brand">نتیجهٔ تعیین سطح</p>
          <p className="mt-2 text-2xl font-black text-ink">
            {score} از {maxScore} پاسخ درست
          </p>
          <p className="mt-2 text-sm leading-7 text-muted">
            این نتیجه فقط برای انتخاب نقطهٔ شروع است؛ هیچ درسی قفل نمی‌شود و XP یا سطح تو
            تغییر نمی‌کند.
          </p>

          {recommendedLesson ? (
            <div className="mt-5 rounded-2xl border border-line bg-surface-2 p-5">
              <p className="text-xs font-medium text-muted">درس پیشنهادی برای شروع</p>
              <p className="mt-1 text-lg font-bold text-ink">{recommendedLesson.title}</p>
              <Link
                href={`/courses/${recommendedLesson.courseSlug}/lessons/${recommendedLesson.slug}`}
                className="mt-3 inline-block rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand-strong"
              >
                شروع از این درس
              </Link>
            </div>
          ) : (
            <p className="mt-5 rounded-2xl border border-dashed border-line-strong p-5 text-sm text-muted">
              درس پیشنهادی پیدا نشد؛ از فهرست دوره‌ها شروع کن.
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => post({ action: "restart" })}
              disabled={pending}
              className="rounded-xl border border-line-strong bg-surface px-4 py-2.5 text-sm font-semibold text-ink-soft transition hover:bg-surface-2 disabled:opacity-60"
            >
              {pending ? "در حال آماده‌سازی…" : "شروع دوبارهٔ تعیین سطح"}
            </button>
            <Link
              href="/courses"
              className="text-sm font-medium text-brand-ink transition hover:text-brand"
            >
              دیدن همهٔ دوره‌ها ←
            </Link>
          </div>
        </div>

        {error ? (
          <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger-ink">
            {error}
          </p>
        ) : null}
      </section>
    );
  }

  if (state.status === "NOT_STARTED") {
    return (
      <section className="space-y-4">
        <div className="rounded-3xl border border-line bg-surface p-6 shadow-card">
          <p className="text-xs font-semibold tracking-widest text-brand">تعیین سطح اختیاری</p>
          <h2 className="mt-2 text-xl font-bold text-ink">از کجا شروع کنم؟</h2>
          <p className="mt-2 text-sm leading-7 text-muted">
            {state.totalQuestions} سؤال کوتاه از مفاهیم طراحی سیستم. می‌توانی هر سؤال را رد
            کنی، وسط آزمون خارج شوی و بعداً ادامه بدهی. نتیجه فقط یک درس پیشنهادی است و
            دسترسی به هیچ درسی را محدود نمی‌کند.
          </p>

          <button
            type="button"
            onClick={() => post({ action: "start" })}
            disabled={pending}
            className="mt-5 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand-strong disabled:opacity-60"
          >
            {pending ? "در حال شروع…" : "شروع تعیین سطح"}
          </button>
        </div>

        {error ? (
          <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger-ink">
            {error}
          </p>
        ) : null}
      </section>
    );
  }

  // IN_PROGRESS
  if (!state.currentQuestion) {
    return (
      <section className="space-y-4">
        <div className="rounded-3xl border border-line bg-surface p-6 shadow-card">
          <p className="text-xs font-semibold tracking-widest text-brand">تعیین سطح</p>
          <h2 className="mt-2 text-xl font-bold text-ink">همهٔ سؤال‌ها را دیدی</h2>
          <p className="mt-2 text-sm leading-7 text-muted">
            نتیجه را ببین. یادت باشد که این آزمون فقط برای پیشنهاد نقطهٔ شروع است.
          </p>
          <button
            type="button"
            onClick={() => post({ action: "complete" })}
            disabled={pending}
            className="mt-5 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand-strong disabled:opacity-60"
          >
            {pending ? "در حال محاسبه…" : "دیدن نتیجه"}
          </button>
        </div>

        {error ? (
          <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger-ink">
            {error}
          </p>
        ) : null}
      </section>
    );
  }

  const question = state.currentQuestion;
  const questionNumber = Math.min(state.answeredCount + 1, state.totalQuestions);

  return (
    <section className="space-y-5">
      <div className="rounded-3xl border border-line bg-surface p-6 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold tracking-widest text-brand">تعیین سطح</p>
          <span className="text-xs text-muted">
            سؤال {questionNumber} از {state.totalQuestions}
          </span>
        </div>

        <ProgressBar
          value={percent}
          label="پیشرفت آزمون تعیین سطح"
          size="sm"
          className="mt-3"
        />

        <form
          className="mt-5"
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
          <fieldset className="rounded-2xl border border-line bg-surface-2 p-5">
            <legend className="px-1 text-sm font-semibold leading-7 text-ink">
              {question.prompt}
            </legend>

            <div className="mt-3 space-y-2">
              {question.options.map((option) => (
                <label
                  key={option.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition ${
                    selected === option.id
                      ? "border-brand bg-surface text-ink"
                      : "border-line bg-surface text-ink-soft hover:border-line-strong"
                  }`}
                >
                  <input
                    type="radio"
                    name={`placement-${question.id}`}
                    value={option.id}
                    checked={selected === option.id}
                    onChange={() => setSelected(option.id)}
                    disabled={pending}
                    className="size-4 accent-indigo-600"
                  />
                  <span>{option.text}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={pending}
              className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand-strong disabled:opacity-60"
            >
              {pending ? "در حال ثبت…" : "ثبت پاسخ و ادامه"}
            </button>
            <button
              type="button"
              onClick={() => post({ action: "skip", questionId: question.id })}
              disabled={pending}
              className="rounded-xl border border-line-strong bg-surface px-4 py-2.5 text-sm font-semibold text-ink-soft transition hover:bg-surface-2 disabled:opacity-60"
            >
              رد کردن این سؤال
            </button>
          </div>
        </form>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger-ink">
          {error}
        </p>
      ) : null}
    </section>
  );
}
