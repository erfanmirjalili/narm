"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { CheckIcon } from "@/components/icons";
import { XpAmount } from "@/components/xp-amount";

export type ReviewQuestion = {
  id: string;
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_TEXT";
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
  if (question.type === "SHORT_TEXT") return draft.textAnswer.trim().length > 0;
  return Boolean(draft.optionId);
}

export function ReviewRunner({
  questions,
  windowDays,
}: {
  questions: ReviewQuestion[];
  windowDays: number;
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
        return question.type === "SHORT_TEXT"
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

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-ink">مرور اشتباه‌های اخیر</h2>
          <p className="mt-1 text-xs leading-6 text-muted">
            {questions.length} سؤال از اشتباه‌های {windowDays} روز گذشته. XP هر سؤال
            فقط یک بار پرداخت می‌شود؛ تکرار مرور برای تمرین است.
          </p>
        </div>
        <span className="rounded-full border border-line bg-surface px-3 py-1 text-xs text-muted">
          {answeredCount} از {questions.length} پاسخ داده شده
        </span>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger-ink">
          {error}
        </p>
      ) : null}

      {result ? (
        <section
          aria-live="polite"
          className={`rounded-2xl border p-5 ${
            result.xp.levelUp
              ? "border-accent/40 bg-accent-soft"
              : "border-brand/30 bg-brand-soft"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-muted">
                نتیجهٔ مرور: <strong className="text-ink">{result.score}</strong> از{" "}
                <strong className="text-ink">{result.maxScore}</strong> درست
              </p>
              <p className="mt-1 text-sm text-ink-soft">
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
            <div className="text-end">
              <p className="text-sm font-bold text-ink">سطح {result.xp.level}</p>
              {result.xp.levelUp ? (
                <p className="mt-1 rounded-full bg-accent px-3 py-1 text-xs font-bold text-on-accent">
                  سطح جدید! 🎉
                </p>
              ) : null}
            </div>
          </div>

          {result.duplicate ? (
            <p className="mt-3 text-xs text-muted">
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
              className={`rounded-2xl border bg-surface p-5 shadow-card transition ${
                missing ? "border-danger/60" : "border-line"
              }`}
            >
              <fieldset disabled={pending || Boolean(result)}>
                <legend className="w-full text-sm font-semibold leading-7 text-ink">
                  <span className="me-2.5 inline-grid size-6 place-items-center rounded-lg bg-surface-2 text-xs font-bold text-ink-soft">
                    {index + 1}
                  </span>
                  {question.prompt}
                </legend>

                {question.type === "SHORT_TEXT" ? (
                  <input
                    type="text"
                    value={draft.textAnswer}
                    onChange={(event) =>
                      updateDraft(question.id, { textAnswer: event.target.value })
                    }
                    placeholder="پاسخ کوتاه…"
                    aria-label="پاسخ کوتاه"
                    className="mt-3 w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink outline-none transition placeholder:text-muted focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:bg-surface-2 disabled:text-muted"
                  />
                ) : (
                  <div className="mt-3 space-y-2">
                    {question.options.map((option) => (
                      <label
                        key={option.id}
                        className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink-soft transition hover:border-brand/40 hover:bg-brand-soft/40 has-[:checked]:border-brand has-[:checked]:bg-brand-soft has-[:checked]:font-medium has-[:checked]:text-brand-ink"
                      >
                        <input
                          type="radio"
                          name={question.id}
                          value={option.id}
                          checked={draft.optionId === option.id}
                          onChange={() =>
                            updateDraft(question.id, { optionId: option.id })
                          }
                          className="size-4 accent-brand"
                        />
                        {option.text}
                      </label>
                    ))}
                  </div>
                )}
              </fieldset>

              {answer ? (
                <div
                  className={`mt-4 rounded-xl px-4 py-3 text-sm ${
                    answer.isCorrect
                      ? "bg-accent-soft text-accent-ink"
                      : "bg-danger-soft text-danger-ink"
                  }`}
                >
                  <p className="flex items-center gap-1.5 font-semibold">
                    {answer.isCorrect ? (
                      <>
                        <CheckIcon className="size-4" />
                        درست بود
                      </>
                    ) : (
                      "درست نبود ✗"
                    )}
                  </p>
                  {!answer.isCorrect ? (
                    <p className="mt-1">
                      پاسخ درست:{" "}
                      <strong>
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
              className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand-strong"
            >
              بازگشت به پیشرفت من
            </Link>
            <button
              type="button"
              onClick={retry}
              className="rounded-xl border border-line px-4 py-2 text-sm font-medium text-ink-soft transition hover:bg-surface-2 hover:text-ink"
            >
              مرور دوباره
            </button>
          </>
        ) : (
          <button
            type="submit"
            disabled={pending}
            className="rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-on-brand shadow-sm transition hover:bg-brand-strong disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? "در حال ثبت…" : "ارسال پاسخ‌های مرور"}
          </button>
        )}
      </div>
    </form>
  );
}
