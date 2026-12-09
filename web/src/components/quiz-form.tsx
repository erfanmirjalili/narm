"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";

export type QuizQuestion = {
  id: string;
  type: "SINGLE_CHOICE" | "TRUE_FALSE" | "SHORT_TEXT";
  prompt: string;
  options: { id: string; text: string }[];
};

type AttemptAnswerView = {
  questionId: string;
  isCorrect: boolean;
  correctOptionId: string | null;
  correctText: string | null;
  givenOptionId: string | null;
  givenText: string | null;
  explanation: string | null;
};

type AttemptResult = {
  score: number;
  maxScore: number;
  duplicate: boolean;
  answers: AttemptAnswerView[];
  xp: {
    awarded: number;
    raw: number;
    capped: boolean;
    total: number;
    level: number;
    levelUp: boolean;
  };
};

type Draft = {
  optionId: string | null;
  textAnswer: string;
};

const emptyDraft: Draft = { optionId: null, textAnswer: "" };

function isAnswered(question: QuizQuestion, draft: Draft): boolean {
  if (question.type === "SHORT_TEXT") return draft.textAnswer.trim().length > 0;
  return Boolean(draft.optionId);
}

export function QuizForm({
  courseSlug,
  lessonId,
  questions,
  nextLesson,
}: {
  courseSlug: string;
  lessonId: string;
  questions: QuizQuestion[];
  nextLesson: { slug: string; title: string } | null;
}) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [highlightMissing, setHighlightMissing] = useState(false);
  const idempotencyKey = useRef<string | null>(null);

  const resultByQuestion = useMemo(() => {
    const map = new Map<string, AttemptAnswerView>();
    for (const answer of result?.answers ?? []) {
      map.set(answer.questionId, answer);
    }
    return map;
  }, [result]);

  if (questions.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">
        برای این درس هنوز کوییز ساخته نشده است. محتوا را بخوان و بعداً برگرد.
      </section>
    );
  }

  function updateDraft(questionId: string, patch: Partial<Draft>) {
    setDrafts((current) => ({
      ...current,
      [questionId]: { ...(current[questionId] ?? emptyDraft), ...patch },
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const unanswered = questions.filter((question) =>
      !isAnswered(question, drafts[question.id] ?? emptyDraft),
    );
    if (unanswered.length > 0) {
      setHighlightMissing(true);
      setError("هر سؤال را پاسخ بده و بعد ارسال کن.");
      return;
    }
    setHighlightMissing(false);

    if (!idempotencyKey.current) {
      idempotencyKey.current =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `attempt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    }

    setPending(true);
    try {
      const answers = questions.map((question) => {
        const draft = drafts[question.id] ?? emptyDraft;
        return question.type === "SHORT_TEXT"
          ? { questionId: question.id, textAnswer: draft.textAnswer.trim() }
          : { questionId: question.id, optionId: draft.optionId };
      });

      const response = await fetch(`/api/lessons/${lessonId}/attempt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: idempotencyKey.current,
          answers,
        }),
      });

      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }

      const payload = (await response.json().catch(() => null)) as
        | (AttemptResult & { error?: string })
        | { error?: string }
        | null;

      if (!response.ok) {
        setError(payload?.error ?? "ثبت پاسخ انجام نشد. دوباره تلاش کن.");
        return;
      }

      setResult(payload as AttemptResult);
      router.refresh();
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
    idempotencyKey.current = null;
  }

  const answeredCount = questions.filter((question) =>
    isAnswered(question, drafts[question.id] ?? emptyDraft),
  ).length;

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-slate-900">کوییز درس</h2>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-600">
          {answeredCount} از {questions.length} پاسخ داده شده
        </span>
      </div>

      {error ? (
        <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </p>
      ) : null}

      {result ? (
        <section
          aria-live="polite"
          className={`rounded-2xl border p-5 ${
            result.xp.levelUp
              ? "border-emerald-200 bg-emerald-50"
              : "border-indigo-200 bg-indigo-50"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-slate-600">
                نمرهٔ تو: <strong className="text-slate-900">{result.score}</strong> از{" "}
                <strong className="text-slate-900">{result.maxScore}</strong>
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {result.xp.awarded > 0
                  ? `+${result.xp.awarded} XP گرفتی (مجموع: ${result.xp.total} XP)`
                  : "برای این تلاش XP اضافه نشد (تکرار درس یا سقف روزانه)."}
              </p>
            </div>
            <div className="text-end">
              <p className="text-sm font-bold text-slate-900">سطح {result.xp.level}</p>
              {result.xp.levelUp ? (
                <p className="mt-1 rounded-full bg-emerald-600 px-3 py-1 text-xs font-bold text-white">
                  سطح جدید! 🎉
                </p>
              ) : null}
            </div>
          </div>

          {result.xp.capped ? (
            <p className="mt-3 text-xs text-amber-700">
              به سقف XP روزانه رسیدی؛ بخشی از پاداش امروز ذخیره نشد.
            </p>
          ) : null}

          {result.duplicate ? (
            <p className="mt-3 text-xs text-slate-500">
              این ارسال قبلاً ثبت شده بود؛ نتیجهٔ همان تلاش نمایش داده می‌شود.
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
              className={`rounded-2xl border bg-white p-5 ${
                missing ? "border-rose-300" : "border-slate-200"
              }`}
            >
              <fieldset disabled={pending || Boolean(result)}>
                <legend className="w-full text-sm font-semibold leading-7 text-slate-900">
                  <span className="me-2 text-slate-400">{index + 1}.</span>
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
                    className="mt-3 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50"
                  />
                ) : (
                  <div className="mt-3 space-y-2">
                    {question.options.map((option) => (
                      <label
                        key={option.id}
                        className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/40"
                      >
                        <input
                          type="radio"
                          name={question.id}
                          value={option.id}
                          checked={draft.optionId === option.id}
                          onChange={() =>
                            updateDraft(question.id, { optionId: option.id })
                          }
                          className="size-4 accent-indigo-600"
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
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-rose-50 text-rose-800"
                  }`}
                >
                  <p className="font-semibold">
                    {answer.isCorrect ? "درست بود ✓" : "درست نبود ✗"}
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
                    <p className="mt-2 leading-7 text-slate-600">{answer.explanation}</p>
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
            {nextLesson ? (
              <Link
                href={`/courses/${courseSlug}/lessons/${nextLesson.slug}`}
                className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
              >
                درس بعدی: {nextLesson.title}
              </Link>
            ) : (
              <Link
                href={`/courses/${courseSlug}`}
                className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500"
              >
                بازگشت به دوره
              </Link>
            )}
            <button
              type="button"
              onClick={retry}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-white"
            >
              تمرین دوباره (بدون XP)
            </button>
          </>
        ) : (
          <button
            type="submit"
            disabled={pending}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? "در حال ثبت…" : "ارسال پاسخ‌ها"}
          </button>
        )}
      </div>
    </form>
  );
}
