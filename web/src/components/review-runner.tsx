"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { CheckIcon, SparklesIcon, TargetIcon, XIcon } from "@/components/icons";
import { ProgressBar } from "@/components/progress-bar";
import { XpAmount } from "@/components/xp-amount";
import { isTextQuestion, type QuestionTypeValue } from "@/domain/question-types";
import { QuestionPrompt, QuestionTypeBadge } from "@/components/question-prompt";

export type ReviewQuestion = {
  id: string;
  type: QuestionTypeValue;
  prompt: string;
  options: { id: string; text: string }[];
};

type ReviewAnswerView = {
  questionId: string;
  prompt: string;
  isCorrect: boolean;
  correctOptionId: string | null;
  correctText: string | null;
  givenOptionId: string | null;
  givenText: string | null;
  explanation: string | null;
};

type ReviewResult = {
  duplicate: boolean;
  score: number;
  maxScore: number;
  xpAwarded: number;
  xp: {
    total: number;
    level: number;
    levelUp: boolean;
    capped: boolean;
  };
  answers: ReviewAnswerView[];
};

type Draft = {
  optionId: string | null;
  textAnswer: string;
};

const emptyDraft: Draft = { optionId: null, textAnswer: "" };

function isAnswered(question: ReviewQuestion, draft: Draft): boolean {
  if (isTextQuestion(question.type)) return draft.textAnswer.trim().length > 0;
  return Boolean(draft.optionId);
}

function fa(value: number): string {
  return value.toLocaleString("fa-IR");
}

export function ReviewRunner({
  questions,
  windowDays,
  dueCount,
}: {
  questions: ReviewQuestion[];
  windowDays: number;
  dueCount: number;
}) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [result, setResult] = useState<ReviewResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [highlightMissing, setHighlightMissing] = useState(false);
  const idempotencyKey = useRef<string | null>(null);

  const resultByQuestion = useMemo(() => {
    const map = new Map<string, ReviewAnswerView>();
    for (const answer of result?.answers ?? []) {
      map.set(answer.questionId, answer);
    }
    return map;
  }, [result]);

  function updateDraft(questionId: string, patch: Partial<Draft>) {
    setDrafts((current) => ({
      ...current,
      [questionId]: { ...(current[questionId] ?? emptyDraft), ...patch },
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const unanswered = questions.filter(
      (question) => !isAnswered(question, drafts[question.id] ?? emptyDraft),
    );
    if (unanswered.length > 0) {
      setHighlightMissing(true);
      setError("برای همهٔ سؤال‌ها یک پاسخ انتخاب کن.");
      return;
    }
    setHighlightMissing(false);

    if (!idempotencyKey.current) {
      idempotencyKey.current =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `review-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    setPending(true);
    try {
      const answers = questions.map((question) => {
        const draft = drafts[question.id] ?? emptyDraft;
        return isTextQuestion(question.type)
          ? { questionId: question.id, textAnswer: draft.textAnswer.trim() }
          : { questionId: question.id, optionId: draft.optionId };
      });

      const response = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: idempotencyKey.current,
          questionIds: questions.map((question) => question.id),
          answers,
        }),
      });

      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }

      const payload = (await response.json().catch(() => null)) as
        | (ReviewResult & { error?: string })
        | { error?: string }
        | null;

      if (!response.ok) {
        setError(payload?.error ?? "ثبت مرور انجام نشد. دوباره تلاش کن.");
        return;
      }

      setResult(payload as ReviewResult);
    } catch {
      setError("ارتباط با سرور برقرار نشد. اتصال را بررسی کن و دوباره تلاش کن.");
    } finally {
      setPending(false);
    }
  }

  function retry() {
    setResult(null);
    setError(null);
    setDrafts({});
    setHighlightMissing(false);
    idempotencyKey.current = null;
    router.refresh();
  }

  const answeredCount = questions.filter((question) =>
    isAnswered(question, drafts[question.id] ?? emptyDraft),
  ).length;
  const answeredPercent = Math.round((answeredCount / questions.length) * 100);
  const scorePercent = result
    ? Math.round((result.score / Math.max(1, result.maxScore)) * 100)
    : 0;

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-surface p-4 shadow-card sm:p-5">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-accent to-brand text-on-brand shadow-sm">
            <SparklesIcon className="size-5" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-ink">مرور اشتباه‌های اخیر</h2>
            <p className="mt-0.5 text-xs leading-6 text-muted">
              {fa(questions.length)} سؤال از اشتباه‌های {fa(windowDays)} روز گذشته.{" "}
              {fa(dueCount)} سؤال امروز موعد مرور فاصله‌دار دارد؛ بقیه برای تمرین آزادند. XP هر
              سؤال فقط یک بار پرداخت می‌شود.
            </p>
          </div>
        </div>
        <div className="min-w-44 flex-1 sm:max-w-52">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="text-muted">پیشرفت مرور</span>
            <span className="rounded-full bg-surface-2 px-2.5 py-0.5 font-bold tabular-nums text-ink-soft ring-1 ring-inset ring-line">
              {fa(answeredCount)} از {fa(questions.length)} پاسخ داده شده
            </span>
          </div>
          <ProgressBar value={answeredPercent} label="پیشرفت پاسخ‌دهی به مرور" size="sm" tone="accent" />
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-2xl bg-danger-soft px-4 py-3 text-sm font-medium text-danger-ink ring-1 ring-inset ring-danger/25"
        >
          {error}
        </p>
      ) : null}

      {result ? (
        <section
          aria-live="polite"
          className={`relative overflow-hidden rounded-[2rem] border p-5 shadow-card sm:p-6 ${
 result.xp.levelUp
 ? "border-accent/45 bg-gradient-to-bl from-accent-soft via-surface to-surface"
 : "border-brand/35 bg-gradient-to-bl from-brand-soft via-surface to-surface"
 }`}
        >
          <div
            aria-hidden="true"
            className="dot-grid pointer-events-none absolute inset-y-0 end-0 w-1/2 opacity-25 [mask-image:linear-gradient(to_left,black,transparent)]"
          />
          <div className="relative flex flex-wrap items-center justify-between gap-5">
            <div className="flex min-w-0 items-center gap-4">
              <div
                className="grid size-20 shrink-0 place-items-center rounded-full p-1.5"
                style={{
                  background: `conic-gradient(var(--success) ${scorePercent * 3.6}deg, color-mix(in srgb, var(--success) 12%, transparent) 0deg)`,
                }}
                role="img"
                aria-label={`${fa(scorePercent)}٪ پاسخ درست`}
              >
                <div className="grid size-full place-items-center rounded-full bg-surface text-center leading-none shadow-[inset_0_0_0_1px_var(--border)]">
                  <span className="text-2xl font-bold text-ink">{fa(result.score)}</span>
                  <span className="mt-1 text-[10px] font-semibold text-muted">
                    از {fa(result.maxScore)}
                  </span>
                </div>
              </div>
              <div className="min-w-0">
                <p className="text-sm text-muted">
                  نتیجهٔ مرور: <strong className="text-base font-bold text-ink">{result.score}</strong>{" "}
                  از <strong className="text-base font-bold text-ink">{result.maxScore}</strong>{" "}
                  درست
                </p>
                <p className="mt-1.5 text-sm leading-7 text-ink-soft">
                  {result.xpAwarded > 0 ? (
                    <>
                      <XpAmount amount={result.xpAwarded} signed /> گرفتی (مجموع:{" "}
                      <XpAmount amount={result.xp.total} />)
                    </>
                  ) : result.xp.capped ? (
                    "به سقف XP روزانه رسیدی؛ پاداش این مرور ذخیره نشد."
                  ) : (
                    "این سؤال‌ها قبلاً XP مرور گرفته‌اند؛ تمرین خوبی بود و XP تازه‌ای ندارد."
                  )}
                </p>
              </div>
            </div>
            <div className="shrink-0 rounded-2xl border border-line bg-surface/85 px-4 py-3 text-center shadow-sm">
              <p className="text-[10px] font-semibold text-muted">سطح تو</p>
              <p className="mt-0.5 text-2xl font-bold leading-none text-ink">{fa(result.xp.level)}</p>
              {result.xp.levelUp ? (
                <p className="mt-2 rounded-full bg-accent px-3 py-1 text-[11px] font-bold text-on-accent">
                  سطح جدید! 🎉
                </p>
              ) : (
                <p className="mt-2 text-[11px] text-muted">با مرور قوی‌تر</p>
              )}
            </div>
          </div>

          {result.duplicate ? (
            <p className="relative mt-3 text-xs text-muted">
              این مرور قبلاً ثبت شده بود؛ نتیجهٔ همان درخواست نمایش داده می‌شود.
            </p>
          ) : null}
        </section>
      ) : null}

      <ol className="space-y-4">
        {questions.map((question, index) => {
          const draft = drafts[question.id] ?? emptyDraft;
          const answer = resultByQuestion.get(question.id);
          const missing = highlightMissing && !isAnswered(question, draft);

          return (
            <li
              key={question.id}
              className={`relative overflow-hidden rounded-3xl border bg-surface p-5 shadow-card transition sm:p-6 ${
 missing
 ? "border-danger/60 ring-2 ring-danger/15"
 : answer
 ? answer.isCorrect
 ? "border-accent/45"
 : "border-danger/40"
 : "border-line hover:border-line-strong"
 }`}
            >
              <span
                aria-hidden="true"
                className={`absolute inset-y-0 start-0 w-1 ${
 missing
 ? "bg-danger"
 : answer
 ? answer.isCorrect
 ? "bg-accent"
 : "bg-danger"
 : "bg-gradient-to-b from-accent to-brand"
 }`}
              />
              <fieldset disabled={pending || Boolean(result)}>
                <legend className="w-full pe-1 text-sm font-bold leading-7 text-ink sm:text-base">
                  <span
                    className={`me-2.5 inline-grid size-7 place-items-center rounded-xl text-xs font-bold ${
 answer
 ? answer.isCorrect
 ? "bg-accent-soft text-accent-ink"
 : "bg-danger-soft text-danger-ink"
 : "bg-accent-soft text-accent-ink"
 }`}
                  >
                    {fa(index + 1)}
                  </span>
                  <QuestionTypeBadge type={question.type} />
                  <span className="ms-2 inline align-middle">
                    <QuestionPrompt prompt={question.prompt} type={question.type} />
                  </span>
                </legend>

                {isTextQuestion(question.type) ? (
                  question.type === "FILL_BLANK" ? (
                    <div className="mt-4 space-y-2">
                      <input
                        type="text"
                        value={draft.textAnswer}
                        onChange={(event) =>
                          updateDraft(question.id, { textAnswer: event.target.value })
                        }
                        placeholder="پاسخ جای خالی را بنویس…"
                        aria-label="پاسخ جای خالی"
                        className="w-full rounded-2xl border border-line bg-surface-2/50 px-4 py-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15 disabled:bg-surface-2 disabled:text-muted"
                      />
                      <p className="text-xs leading-6 text-muted">
                        فقط پاسخ جای خالی را بنویس؛ تفاوت حروف کوچک و بزرگ یا فاصله‌های اضافه مهم نیست.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-4 space-y-2">
                      <textarea
                        value={draft.textAnswer}
                        onChange={(event) =>
                          updateDraft(question.id, { textAnswer: event.target.value })
                        }
                        rows={3}
                        placeholder="با کلمات خودت توضیح بده…"
                        aria-label="توضیح کوتاه"
                        className="min-h-24 w-full resize-y rounded-2xl border border-line bg-surface-2/50 px-4 py-3 text-sm text-ink outline-none transition placeholder:text-muted focus:border-brand focus:bg-surface focus:ring-4 focus:ring-brand/15 disabled:bg-surface-2 disabled:text-muted"
                      />
                      <p className="text-xs leading-6 text-muted">
                        مفاهیم کلیدی را در پاسخ بیاور؛ نمره‌دهی قطعی و بر اساس مفاهیم پاسخ است.
                      </p>
                    </div>
                  )
                ) : (
                  <div className="mt-4 grid gap-2.5">
                    {question.options.map((option) => (
                      <label
                        key={option.id}
                        className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm text-ink-soft transition has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:checked]:font-bold has-[:checked]:text-brand-ink ${
 answer
 ? option.id === answer.correctOptionId
 ? "border-accent/60 bg-accent-soft font-bold text-accent-ink"
 : option.id === answer.givenOptionId
 ? "border-danger/60 bg-danger-soft text-danger-ink"
 : "border-line bg-surface opacity-65"
 : "border-line bg-surface-2/40 hover:border-brand/40 hover:bg-brand-soft/40"
 }`}
                      >
                        <input
                          type="radio"
                          name={question.id}
                          value={option.id}
                          checked={draft.optionId === option.id}
                          onChange={() =>
                            updateDraft(question.id, { optionId: option.id })
                          }
                          className="size-4 shrink-0 accent-brand"
                        />
                        <span className="flex-1">{option.text}</span>
                        {answer && option.id === answer.correctOptionId ? (
                          <CheckIcon className="size-4 shrink-0" />
                        ) : null}
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>

              {answer ? (
                <div
                  className={`mt-5 rounded-2xl border px-4 py-4 text-sm ${
 answer.isCorrect
 ? "border-accent/40 bg-accent-soft text-accent-ink"
 : "border-danger/40 bg-danger-soft text-danger-ink"
 }`}
                >
                  <p className="flex items-center gap-1.5 font-bold">
                    {answer.isCorrect ? (
                      <>
                        <span className="grid size-6 place-items-center rounded-full bg-accent text-on-accent">
                          <CheckIcon className="size-3.5" />
                        </span>
                        درست بود
                      </>
                    ) : (
                      <>
                        <span className="grid size-6 place-items-center rounded-full bg-danger text-on-danger">
                          <XIcon className="size-3.5" />
                        </span>
                        درست نبود ✗
                      </>
                    )}
                  </p>
                  {!answer.isCorrect ? (
                    <p className="mt-2 leading-7">
                      پاسخ درست:{" "}
                      <strong className="rounded-lg bg-surface/70 px-2 py-0.5 text-ink">
                        {answer.correctText ??
                          question.options.find(
                            (option) => option.id === answer.correctOptionId,
                          )?.text ??
                          "—"}
                      </strong>
                    </p>
                  ) : null}
                  {answer.explanation ? (
                    <p className="mt-2 leading-7 text-ink-soft">{answer.explanation}</p>
                  ) : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center gap-3">
        {result ? (
          <>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-2xl bg-brand px-5 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong"
            >
              بازگشت به پیشرفت من
              <span aria-hidden="true">←</span>
            </Link>
            <button
              type="button"
              onClick={retry}
              className="rounded-2xl border border-line bg-surface px-5 py-3 text-sm font-semibold text-ink-soft transition hover:border-line-strong hover:bg-surface-2 hover:text-ink"
            >
              مرور دوباره
            </button>
          </>
        ) : (
          <button
            type="submit"
            disabled={pending}
            className="inline-flex items-center gap-2 rounded-2xl bg-brand px-6 py-3 text-sm font-bold text-on-brand shadow-sm transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
          >
            <TargetIcon className="size-4" />
            {pending ? "در حال ثبت…" : "ارسال پاسخ‌های مرور"}
          </button>
        )}
      </div>
    </form>
  );
}
